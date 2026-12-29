import { Peer } from "peerjs";
import type { DataConnection, MediaConnection } from "peerjs";
import QRCode from "qrcode";
import {
  castPeerId,
  parseCastMessage,
  type CastMessage,
  type WatchMessage,
} from "../broadcast/protocol";
import "./watch.css";

/**
 * The spectator page — watch-only by design.
 *
 * It announces itself on a data connection and waits for the deck to call it
 * back with the stream (see CastHost). Everything that isn't a live picture is
 * a transient state we retry out of: a deck that isn't casting yet, a deck that
 * stopped, a room that's full. Someone leaves this tab open on a second screen,
 * so it has to heal itself without a reload.
 */

const RETRY_MS = 5_000;
const CONNECT_TIMEOUT_MS = 12_000;
const ROOM_KEY = "opn:watch-room";

type Status = "connecting" | "waiting" | "live" | "full" | "ended";

/** Declared above `main()` — it runs on load, and a `const` below would be in TDZ. */
const STATUS_TEXT: Record<Status, { title: string; detail: string }> = {
  connecting: { title: "Connecting…", detail: "Finding the deck" },
  waiting: {
    title: "Waiting for the deck",
    detail: "Nobody has started casting yet — this page will pick it up automatically",
  },
  live: { title: "", detail: "" },
  full: {
    title: "Too many watchers",
    detail: "This deck is already streaming to as many people as it can handle",
  },
  ended: {
    title: "The deck stopped casting",
    detail: "Hang around — this page reconnects on its own if they start again",
  },
};

main();

function main(): void {
  const room = (new URLSearchParams(location.search).get("room") ?? "").trim().toUpperCase();
  if (room) startWatching(room);
  else renderRoomPrompt();
}

/* ------------------------------------------------------------------ */
/* Room prompt (only when the link had no ?room=)                      */
/* ------------------------------------------------------------------ */

function renderRoomPrompt(): void {
  const screen = document.createElement("div");
  screen.className = "prompt";
  screen.innerHTML = `
    <div class="brand">OpenDeck</div>
    <h1>Watch a game</h1>
    <p>Enter the room code shown on the big screen.</p>
    <input class="code" aria-label="Room code" maxlength="4" placeholder="ABCD" autocomplete="off" autocapitalize="characters" />
    <button>Watch</button>
  `;
  document.body.appendChild(screen);

  const input = screen.querySelector<HTMLInputElement>(".code")!;
  const button = screen.querySelector<HTMLButtonElement>("button")!;
  input.value = localStorage.getItem(ROOM_KEY) ?? "";

  const submit = () => {
    const room = input.value.trim().toUpperCase();
    if (room.length < 4) return;
    localStorage.setItem(ROOM_KEY, room);
    // Put the room in the URL so a refresh — or a shared tab — just works.
    location.search = `?room=${room}`;
  };

  button.addEventListener("click", submit);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") submit();
  });
}

/* ------------------------------------------------------------------ */
/* Watching                                                            */
/* ------------------------------------------------------------------ */

function startWatching(room: string): void {
  localStorage.setItem(ROOM_KEY, room);
  const ui = renderStage(room);

  let peer: Peer | null = null;
  let conn: DataConnection | null = null;
  let call: MediaConnection | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let connectTimer: ReturnType<typeof setTimeout> | null = null;
  let dataSaver = false;
  let disposed = false;

  const teardown = () => {
    if (connectTimer) clearTimeout(connectTimer);
    connectTimer = null;
    call?.close();
    call = null;
    conn?.close();
    conn = null;
    peer?.destroy();
    peer = null;
    ui.setStream(null);
  };

  const retry = (status: Status, detail?: string) => {
    if (disposed) return;
    teardown();
    ui.setStatus(status, detail);
    if (retryTimer) clearTimeout(retryTimer);
    retryTimer = setTimeout(connect, RETRY_MS);
  };

  const send = (message: WatchMessage) => {
    try {
      if (conn?.open) conn.send(JSON.stringify(message));
    } catch {
      /* the close handler will retry us */
    }
  };

  function connect(): void {
    if (disposed) return;
    teardown();
    ui.setStatus("connecting");

    const self = new Peer();
    peer = self;

    // PeerJS surfaces an unreachable host as an error, but a half-open
    // connection can also just hang — bound both with one timer.
    connectTimer = setTimeout(() => {
      if (peer === self) retry("waiting");
    }, CONNECT_TIMEOUT_MS);

    self.on("open", () => {
      if (peer !== self) return;
      const dataConn = self.connect(castPeerId(room), { reliable: true });
      conn = dataConn;

      dataConn.on("open", () => {
        if (conn !== dataConn) return;
        if (connectTimer) clearTimeout(connectTimer);
        connectTimer = null;
        send({ t: "watch" });
        if (dataSaver) send({ t: "downscale", on: true });
      });

      dataConn.on("data", (raw) => {
        const message = parseCastMessage<CastMessage>(raw);
        if (!message) return;
        if (message.t === "state") {
          ui.setStatus("live");
          ui.setMeta(message.viewers, message.rung, message.phase, message.game);
        } else if (message.t === "idle") {
          retry("waiting");
        } else if (message.t === "full") {
          retry("full");
        } else if (message.t === "ended") {
          retry("ended");
        }
      });

      dataConn.on("close", () => {
        if (conn === dataConn) retry("waiting");
      });
    });

    // The deck answers our announcement by calling us with the stream.
    self.on("call", (incoming) => {
      if (peer !== self) return;
      call?.close();
      call = incoming;
      incoming.answer(); // receive-only
      incoming.on("stream", (stream) => {
        if (call !== incoming) return;
        ui.setStream(stream);
        ui.setStatus("live");
      });
      incoming.on("close", () => {
        if (call === incoming) ui.setStream(null);
      });
    });

    self.on("error", (err: Error & { type?: string }) => {
      if (peer !== self) return;
      // "peer-unavailable" is the normal state before anyone hits Cast.
      retry(err.type === "peer-unavailable" ? "waiting" : "connecting");
    });

    self.on("disconnected", () => {
      if (peer === self) retry("waiting");
    });
  }

  ui.onDataSaver((on) => {
    dataSaver = on;
    send({ t: "downscale", on });
  });

  window.addEventListener("pagehide", () => {
    disposed = true;
    teardown();
  });

  connect();
}

/* ------------------------------------------------------------------ */
/* Stage                                                               */
/* ------------------------------------------------------------------ */

function renderStage(room: string) {
  const stage = document.createElement("div");
  stage.className = "stage";
  stage.innerHTML = `
    <video class="screen" autoplay playsinline muted></video>

    <div class="status">
      <div class="brand">OpenDeck</div>
      <div class="status-title"></div>
      <div class="status-detail"></div>
    </div>

    <div class="bar">
      <div class="bar-left">
        <span class="live-dot"></span>
        <span class="room">ROOM <b>${room}</b></span>
        <span class="meta"></span>
      </div>
      <div class="bar-right">
        <button class="unmute">🔇 Unmute</button>
        <label class="saver"><input type="checkbox" /> Data saver</label>
        <button class="play-toggle">🎮 Play</button>
      </div>
    </div>

    <div class="play-card hidden">
      <div class="play-title">Grab a controller</div>
      <p>Open this on your phone — you'll join the deck as a player.</p>
      <canvas class="play-qr"></canvas>
      <a class="play-link" target="_blank" rel="noopener"></a>
      <p class="play-note">You'll still be watching here, but expect the picture to lag your inputs a little.</p>
    </div>
  `;
  document.body.appendChild(stage);

  const video = stage.querySelector<HTMLVideoElement>(".screen")!;
  const status = stage.querySelector<HTMLElement>(".status")!;
  const statusTitle = stage.querySelector<HTMLElement>(".status-title")!;
  const statusDetail = stage.querySelector<HTMLElement>(".status-detail")!;
  const meta = stage.querySelector<HTMLElement>(".meta")!;
  const unmute = stage.querySelector<HTMLButtonElement>(".unmute")!;
  const saver = stage.querySelector<HTMLInputElement>(".saver input")!;
  const playToggle = stage.querySelector<HTMLButtonElement>(".play-toggle")!;
  const playCard = stage.querySelector<HTMLElement>(".play-card")!;
  const playLink = stage.querySelector<HTMLAnchorElement>(".play-link")!;
  const playQr = stage.querySelector<HTMLCanvasElement>(".play-qr")!;

  // Watch-only page, but the controller is one link away — that link is the
  // whole remote-play story, and it already works today.
  const controllerUrl = new URL("controller.html", location.href);
  controllerUrl.searchParams.set("room", room);
  playLink.href = controllerUrl.toString();
  playLink.textContent = controllerUrl.toString();
  void QRCode.toCanvas(playQr, controllerUrl.toString(), { width: 180, margin: 0 });

  playToggle.addEventListener("click", () => playCard.classList.toggle("hidden"));

  // Autoplay only survives while muted, so we start muted and let them opt in.
  unmute.addEventListener("click", () => {
    video.muted = !video.muted;
    unmute.textContent = video.muted ? "🔇 Unmute" : "🔊 Mute";
    void video.play().catch(() => {});
  });

  return {
    setStatus(next: Status, detail?: string) {
      stage.classList.toggle("is-live", next === "live");
      status.classList.toggle("hidden", next === "live");
      statusTitle.textContent = STATUS_TEXT[next].title;
      statusDetail.textContent = detail ?? STATUS_TEXT[next].detail;
    },
    setStream(stream: MediaStream | null) {
      video.srcObject = stream;
      if (stream) void video.play().catch(() => {});
    },
    setMeta(viewers: number, rung: string, phase: string, game: string | null) {
      const where = game ? `Playing ${game}` : phase === "library" ? "Browsing games" : "In the lobby";
      const watchers = viewers === 1 ? "1 watching" : `${viewers} watching`;
      meta.textContent = `${where} · ${watchers} · ${rungLabel(rung)}`;
    },
    onDataSaver(listener: (on: boolean) => void) {
      saver.addEventListener("change", () => listener(saver.checked));
    },
  };
}

function rungLabel(rung: string): string {
  return rung === "low" ? "360p" : rung === "medium" ? "540p" : "720p";
}
