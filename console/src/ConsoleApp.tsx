import { useCallback, useEffect, useRef, useState } from "react";
import { connectToBridgedGame } from "@bosco98/opencontrol-sdk";
import { CartridgeHost } from "./cartridge-host";
import { CastHost, type CastState } from "./broadcast/cast-host";
import type { RungSetting } from "./broadcast/protocol";
import { DeckSession, type RosterPlayer } from "./deck-session";
import { INPUT_HOME } from "./oc-messages";
import { loadRegistry, type GameEntry } from "./registry";
import { sounds, unlockAudio } from "./audio";
import { GameStage } from "./screens/GameStage";
import { Library } from "./screens/Library";
import { Lobby } from "./screens/Lobby";
import type { MenuDirection } from "@bosco98/opencontrol-sdk";

type Phase = "boot" | "lobby" | "library" | "ingame";

const MAX_PLAYERS = 8;
const CURTAIN_MAX_MS = 3000;
const TOAST_MS = 3500;

/**
 * Orchestrates the deck: phase state machine, menu input dispatch (crown
 * phone + keyboard fallback), and the launch/eject lifecycle of cartridges.
 * All session/roster mechanics live in DeckSession; relaying lives in
 * CartridgeHost; screens only present.
 */
export function ConsoleApp() {
  const [phase, setPhase] = useState<Phase>("boot");
  const [starting, setStarting] = useState(false);
  const [deck, setDeck] = useState<DeckSession | null>(null);
  const [games, setGames] = useState<GameEntry[]>([]);
  const [roster, setRoster] = useState<RosterPlayer[]>([]);
  const [cursor, setCursor] = useState(0);
  const [activeGame, setActiveGame] = useState<GameEntry | null>(null);
  const [curtain, setCurtain] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [cast, setCast] = useState<CastState | null>(null);

  // Mirrors for values read inside long-lived input handlers.
  const phaseRef = useRef(phase);
  const cursorRef = useRef(cursor);
  const gamesRef = useRef(games);
  const rosterRef = useRef(roster);
  const activeGameRef = useRef(activeGame);
  const deckRef = useRef(deck);
  const cartridgeRef = useRef<CartridgeHost | null>(null);
  const castRef = useRef<CastHost | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const goTo = (next: Phase) => {
    if (next === "library" || next === "lobby") {
      deckRef.current?.setMenu(next, gamesRef.current[cursorRef.current]);
    }
    phaseRef.current = next;
    setPhase(next);
  };
  const moveCursorTo = (index: number) => {
    if (phaseRef.current === "library") deckRef.current?.setMenu("library", gamesRef.current[index]);
    cursorRef.current = index;
    setCursor(index);
  };

  const showToast = (text: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(text);
    toastTimerRef.current = setTimeout(() => setToast(null), TOAST_MS);
  };

  /* ---------------- power on ---------------- */

  // Show the catalog before opening the network session.
  const catalog = useRef<Promise<GameEntry[]> | null>(null);
  function getGames() {
    return catalog.current ??= loadRegistry().then(entries => {
      if (!entries.length) throw new Error("No games available");
      gamesRef.current = entries;
      setGames(entries);
      return entries;
    }).catch(error => {
      catalog.current = null;
      throw error;
    });
  }

  useEffect(() => { void getGames().catch(console.error); }, []);

  const powerOn = async () => {
    setStarting(true);
    unlockAudio();
    void document.documentElement.requestFullscreen?.().catch(() => {});
    try {
      await getGames();
      const session = await DeckSession.create();
      deckRef.current = session;
      setDeck(session);

      // Casting is opt-in and starts from its own button — getDisplayMedia
      // needs a live user gesture, and this one expired awaiting the session.
      const castHost = new CastHost(session.code, () => ({
        phase: phaseRef.current,
        game: activeGameRef.current?.title ?? null,
      }));
      castHost.onChange(() => setCast(castHost.state));
      castRef.current = castHost;
      setCast(castHost.state);

      let lastCount = 0;
      session.onRosterChange(() => {
        const next = session.roster;
        if (next.length > lastCount) sounds.join();
        else if (next.length < lastCount) sounds.leave();
        lastCount = next.length;
        rosterRef.current = next;
        setRoster(next);
      });
      session.onCrownInput(handleMenuInput);

      sounds.boot();
      goTo("lobby");
    } catch (err) {
      console.error(err);
      showToast("Check your connection and try again.");
    } finally {
      setStarting(false);
    }
  };

  /* ---------------- casting ---------------- */

  // Casting deliberately outlives cartridge swaps and ejects — the only things
  // that end it are the host stopping it or Chrome's own "Stop sharing" bar.
  const startCast = () => void castRef.current?.start();
  const stopCast = () => castRef.current?.stop();
  const setCastRung = (setting: RungSetting) => castRef.current?.setRung(setting);

  // Keep the watch page's "Playing Tilt Grand Prix" line honest.
  useEffect(() => {
    castRef.current?.notifyContext();
  }, [phase, activeGame]);

  useEffect(() => () => castRef.current?.stop(), []);

  /* ---------------- menu input (crown phone; keyboard mirrors it) ---------------- */

  function handleMenuInput(event: string, data: unknown): void {
    switch (phaseRef.current) {
      case "lobby":
        if (event === "confirm") {
          sounds.confirm();
          goTo("library");
        }
        break;
      case "library":
        if (event === "navigate") navigate((data as { dir: MenuDirection }).dir);
        else if (event === "confirm") launch(gamesRef.current[cursorRef.current]);
        else if (event === "back") {
          sounds.back();
          goTo("lobby");
        }
        break;
      case "ingame":
        if (event === INPUT_HOME) eject();
        break;
      case "boot":
        break;
    }
  }

  function navigate(dir: MenuDirection): void {
    if (dir !== "left" && dir !== "right") return;
    const count = gamesRef.current.length;
    if (count === 0) return;
    sounds.move(dir === "left" ? -1 : 1);
    moveCursorTo((cursorRef.current + (dir === "left" ? -1 : 1) + count) % count);
  }

  // Keyboard fallback so the deck is drivable without a phone during dev.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const key = event.key;
      if (key === "Enter" && event.repeat) {
        event.preventDefault();
        return;
      }
      if (key === "Enter" && event.target instanceof Element && event.target.closest("button, a")) return;
      if ((key === "ArrowLeft" || key === "ArrowRight") &&
          (phaseRef.current === "library" || phaseRef.current === "boot")) {
        event.preventDefault();
        navigate(key === "ArrowLeft" ? "left" : "right");
        document.querySelector<HTMLButtonElement>(".primary")?.focus({ preventScroll: true });
        return;
      }
      if (phaseRef.current === "boot") {
        if (key === "Enter" && !event.repeat) document.querySelector<HTMLButtonElement>(".primary")?.click();
        return;
      }
      if (key === "Enter") handleMenuInput("confirm", {});
      else if (key === "Backspace") handleMenuInput("back", {});
      else if (key === "Escape" && phaseRef.current === "ingame") {
        // Phones in play own the eject decision; Esc only works without them.
        const anyConnected = rosterRef.current.some((p) => p.status === "connected");
        if (!anyConnected) eject();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* ---------------- cartridge lifecycle ---------------- */

  function launch(game: GameEntry | undefined): void {
    if (!game || phaseRef.current === "ingame") return;
    sounds.launch();
    activeGameRef.current = game;
    setActiveGame(game);
    setCurtain(true);
    goTo("ingame");
  }

  // GameStage hands us the iframe element; the bridge handshake starts here.
  // Stable identity + per-element guard: React re-invokes callback refs when
  // their identity changes, and a second invocation for the same iframe must
  // not start a second bridge/relay.
  const bridgedIframeRef = useRef<HTMLIFrameElement | null>(null);
  const handleIframe = useCallback((iframe: HTMLIFrameElement | null) => {
    const game = activeGameRef.current;
    const session = deckRef.current;
    if (!iframe || !game || !session) return;
    if (bridgedIframeRef.current === iframe) return;
    bridgedIframeRef.current = iframe;
    // The same game can open again before the previous bridge settles.
    const current = () => bridgedIframeRef.current === iframe;

    void (async () => {
      try {
        const bridge = await connectToBridgedGame(iframe, { origin: game.origin });
        if (!current()) {
          bridge.close();
          return;
        }
        const cartridge = new CartridgeHost(session.session, bridge, game.profile, {
          onGameClosed: () => eject("The game ended"),
          onFirstWelcome: () => setCurtain(false),
          onPlayerRejected: (player, reason) =>
            session.toast(player, reason === "full" ? "Game is full" : "Couldn't join this game"),
        });
        cartridgeRef.current = cartridge;
        cartridge.start();
        session.setProfile(game.profile);
        // Keyboard events stay inside the frame. Keep the deck's eject shortcut
        // available to solo players without giving an external game access.
        if (game.origin === window.location.origin) {
          iframe.contentDocument?.addEventListener("keydown", (event) => {
            if (current() && event.key === "Escape" &&
                !session.session.players.some(player => player.status === "connected")) eject();
          });
          iframe.focus();
        }
        if (!session.session.players.some(player => player.status === "connected")) setCurtain(false);
        else setTimeout(() => { if (current()) setCurtain(false); }, CURTAIN_MAX_MS);
      } catch (err) {
        if (!current()) return;
        console.error(err);
        eject("Couldn't start the game");
      }
    })();
  }, []);

  function eject(message?: string): void {
    cartridgeRef.current?.stop();
    cartridgeRef.current = null;
    bridgedIframeRef.current = null;
    activeGameRef.current = null;
    setActiveGame(null);
    setCurtain(false);
    sounds.back();
    goTo("library");
    if (message) showToast(message);
  }

  /* ---------------- render ---------------- */

  return (
    <div className={`shell phase-${phase}`}>
      {phase !== "ingame" && games[cursor] && (
        <img className="art" key={games[cursor].id} src={games[cursor].cover} alt="" />
      )}
      {(phase === "boot" || phase === "library") && (
        <Library
          games={games}
          cursor={cursor}
          starting={starting}
          onSelect={(index) => {
            if (index !== cursorRef.current) sounds.move(Math.sign(index - cursorRef.current));
            moveCursorTo(index);
          }}
          onConfirm={() => phase === "boot" ? void powerOn() : launch(games[cursor])}
          onBack={phase === "library" ? () => handleMenuInput("back", {}) : undefined}
        />
      )}

      {phase !== "boot" && phase !== "ingame" && deck && (
        <div className="topbar">
          <div className="wordmark">
            Open<span>Deck</span>
          </div>
          <div className="room">
            ROOM <b>{deck.code}</b>
          </div>
        </div>
      )}

      {phase === "lobby" && deck && (
        <Lobby
          onBrowse={() => handleMenuInput("confirm", {})}
          joinUrl={deck.joinUrl}
          roster={roster}
          maxPlayers={MAX_PLAYERS}
          cast={cast}
          watchUrl={castRef.current?.watchUrl ?? ""}
          castSupported={CastHost.supported()}
          onStartCast={startCast}
          onStopCast={stopCast}
          onRung={setCastRung}
        />
      )}
      {phase === "ingame" && activeGame && (
        <GameStage game={activeGame} curtain={curtain} hasPhones={roster.some(p => p.status === "connected")} onIframe={handleIframe} />
      )}

      {/* Stays up in-game too, where the topbar is hidden: everyone in the
          room deserves to know the screen is going out to strangers. */}
      {cast?.status === "live" && (
        <div className="live-badge" title={`${cast.viewers} watching`}>
          <span className="live-dot" />
          LIVE
          {cast.viewers > 0 && <b>{cast.viewers}</b>}
        </div>
      )}

      {toast && <div className="shell-toast">{toast}</div>}
    </div>
  );
}
