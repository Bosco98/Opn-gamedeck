import { cartridgeButtons } from "../cartridge-buttons";
import { gameMenu } from "./game-menu";
import { unlockAudio, sounds } from "../audio";
import {
  OpenControl,
  getProfile,
  installLandscapeLock,
  type ControllerSession,
} from "@bosco98/opencontrol-sdk";
import {
  INPUT_HOME,
  MSG_CROWN,
  MSG_PROFILE,
  MSG_TOAST,
  type CrownPayload,
  type ProfilePayload,
  type ToastPayload,
} from "../oc-messages";
import "./controller.css";

/**
 * The universal controller — the one page a phone ever opens. It joins the
 * deck's session with the menu profile, then re-renders whatever profile the
 * console asks for (`oc:profile`), so players survive game switches without
 * ever re-scanning.
 */

const MENU_PROFILE = "menu";
const HOME_HOLD_MS = 1000;
const NAME_KEY = "opn:name";
const SCALE_KEY = "opn:ctrl-scale";
const SCALE_MIN = 0.7;
const SCALE_MAX = 1.5;

main();

function main(): void {
  applyStoredScale();
  const root = document.createElement("div");
  root.id = "root";
  document.body.appendChild(root);

  const join = renderJoinScreen(root);
  const roomFromUrl = new URLSearchParams(location.search).get("room");
  if (roomFromUrl) {
    join.codeInput.value = roomFromUrl.toUpperCase();
    void join.submit();
  }
}

/* ------------------------------------------------------------------ */
/* Join screen                                                         */
/* ------------------------------------------------------------------ */

function renderJoinScreen(root: HTMLElement) {
  const screen = document.createElement("div");
  screen.className = "screen room-entry";
  screen.innerHTML = `
    <div class="brand">OpenDeck</div>
    <h1>Join a game</h1>
    <p>Enter the room code from the big screen.</p>
    <input class="name" aria-label="Your name" maxlength="14" placeholder="Your name" autocomplete="off" />
    <input class="code" aria-label="Room code" maxlength="4" placeholder="ABCD" autocomplete="off" autocapitalize="characters" />
    <button>Join</button>
    <div class="error" role="alert"></div>
  `;
  document.body.appendChild(screen);

  const nameInput = screen.querySelector<HTMLInputElement>(".name")!;
  const codeInput = screen.querySelector<HTMLInputElement>(".code")!;
  const button = screen.querySelector<HTMLButtonElement>("button")!;
  const error = screen.querySelector<HTMLElement>(".error")!;
  nameInput.value = localStorage.getItem(NAME_KEY) ?? "";

  const submit = async () => {
    const room = codeInput.value.trim();
    if (room.length < 4) {
      error.textContent = "Enter the 4-letter room code";
      return;
    }
    const name = nameInput.value.trim() || undefined;
    if (name) localStorage.setItem(NAME_KEY, name);

    button.disabled = true;
    unlockAudio();
    sounds.move();
    button.textContent = "Connecting…";
    error.textContent = "";
    try {
      // No `mount`: this page owns rendering so it can swap profiles at runtime.
      const session = await OpenControl.join({ room, controller: MENU_PROFILE, name });
      screen.classList.add("hidden");
      startController(root, session, () => {
        screen.classList.remove("hidden");
        button.disabled = false;
        button.textContent = "Join";
      });
      keepAwake();
    } catch (err) {
      error.textContent = joinErrorText(err);
      console.error(err);
    }
    button.disabled = false;
    button.textContent = "Join";
  };

  button.addEventListener("click", () => void submit());
  codeInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") void submit();
  });

  return { codeInput, submit };
}

function joinErrorText(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  if (name === "RoomNotFoundError") return "No deck found for that code";
  if (name === "JoinRejectedError") return "The deck is full";
  return "Could not connect — try again";
}

/* ------------------------------------------------------------------ */
/* Connected controller                                                */
/* ------------------------------------------------------------------ */

function startController(
  root: HTMLElement,
  session: ControllerSession,
  onClosed: (reason: string) => void,
): void {
  // One landscape lock for the page's whole life; profiles render into
  // profileMount, the console's own chrome lives in a sibling overlay that
  // profile swaps can never clobber.
  const lock = installLandscapeLock(root);
  const profileMount = document.createElement("div");
  profileMount.className = "profile-mount";
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  lock.surface.classList.add("remote");
  lock.surface.append(profileMount, overlay);

  const chrome = renderChrome(overlay, session);
  const menus = gameMenu(overlay, session);
  const banner = document.createElement("div");
  banner.className = "banner hidden";
  banner.textContent = "Reconnecting…";
  document.body.appendChild(banner);

  let crowned = false;
  let leader: number | undefined;
  let display: ProfilePayload = { profile: MENU_PROFILE };
  let currentProfile: string | null = null;
  let cleanupProfile: (() => void) | null = null;

  // Show the action on the thumb button itself. Keep external cartridges
  // on their unmodified SDK layout.
  const actions: Record<string, Record<string, string>> = {
    fighter: { a: "Punch", b: "Kick", x: "Guard", y: "Skill" },
    platformer: { a: "Jump", b: "Dash", x: "Shield", y: "Strike" },
    aurelia: { a: "Jump / Glide", b: "Sprint", x: "Turn left", y: "Turn right" },
    rolling: { a: "Gas", b: "Brake", x: "Shift down", y: "Shift up" },
    ...cartridgeButtons,
    gforce: { a: "Gas", b: "Boost", x: "Brake", y: "Spin" },
    racing: { a: "Start / Gears", b: "Drift" },
  };

  function updateView() {
    const surface = lock.surface;
    const menu = currentProfile === MENU_PROFILE;
    const lobby = display.view === "lobby";
    menus.profile(menu ? undefined : display.gameId, crowned);
    surface.dataset.game = display.gameId ?? "";
    surface.dataset.view = menu ? display.view ?? "library" : "ingame";
    surface.dataset.lead = String(crowned);
    const labels = actions[display.gameId ?? ""];
    profileMount.querySelectorAll<HTMLButtonElement>(".ocx-btn, .oct-btn").forEach(button => {
      const key = button.dataset.btn!;
      const action = labels?.[key];
      button.disabled = !!labels && !action;
      if (action) {
        button.dataset.action = action;
        button.setAttribute("aria-label", key.toUpperCase() + " · " + action);
      } else {
        delete button.dataset.action;
        button.removeAttribute("aria-label");
      }
    });
    const classic = profileMount.querySelector(".ocx-center");
    if (display.gameId !== "gforce") classic?.querySelector(".slide-keys")?.remove();
    else if (classic && !classic.querySelector(".slide-keys")) {
      const buttons=document.createElement("div");
      buttons.className="slide-keys";
      for (const side of ["left","right"]) {
        const key=document.createElement("button");
        key.textContent=side==="left"?"‹ Slide":"Slide ›";
        key.setAttribute("aria-label","Slide "+side);
        key.onpointerdown=(e)=>{
          e.preventDefault();
          key.setPointerCapture(e.pointerId);
          session.sendInput("slide",{side,down:true});
        };
        key.onlostpointercapture=()=>session.sendInput("slide",{side,down:false});
        buttons.append(key);
      }
      classic.append(buttons);
    }
    const center = profileMount.querySelector(".oct-center");
    if (center && display.gameId === "racing" && !center.querySelector(".paddles")) {
      const paddles = document.createElement("div");
      paddles.className = "paddles";
      for (const direction of [-1, 1]) {
        const key = document.createElement("button");
        key.textContent = direction > 0 ? "+" : "−";
        key.setAttribute("aria-label", direction > 0 ? "Shift up" : "Shift down");
        key.addEventListener("pointerdown", () => session.sendInput("shift", { direction }));
        paddles.append(key);
      }
      center.querySelector(".oct-gauge")?.after(paddles);
    } else if (display.gameId !== "racing") {
      center?.querySelector(".paddles")?.remove();
    }
    chrome.update(crowned, leader, menu, lobby, display);
    const confirm = profileMount.querySelector<HTMLButtonElement>('[data-btn="confirm"]');
    if (confirm) confirm.textContent = lobby ? "Browse games" : "Play";
  }

  const renderProfile = (id: string) => {
    if (id === currentProfile) return;
    cleanupProfile?.();
    cleanupProfile = null;
    currentProfile = id;
    lock.allowPortrait(id === "motion");
    try {
      cleanupProfile =
        getProfile(id).render?.(profileMount, {
          emit: (event, data) => session.sendInput(String(event), data),
          playerIndex: session.playerIndex,
          room: session.room,
          onMessage: (listener) =>
            session.on("message", ({ type, data }) => listener(type, data)),
        }) ?? null;
    } catch (err) {
      console.error(err);
      chrome.toast(`Unknown controller "${id}"`);
    }
    if (id === MENU_PROFILE) {
      for (const dir of ["left", "right"]) {
        const arrow = profileMount.querySelector<HTMLButtonElement>(`[data-dir="${dir}"]`)!;
        arrow.setAttribute("aria-label", dir === "left" ? "Previous game" : "Next game");
        arrow.textContent = dir === "left" ? "‹" : "›";
      }
      profileMount.querySelector('[data-btn="back"]')!.textContent = "Back";
    }
  };

  session.on("message", ({ type, data }) => {
    if (type === "game:menu") menus.receive(data);
    else if (type === MSG_PROFILE) {
      display = data as ProfilePayload;
      renderProfile(display.profile);
      updateView();
    } else if (type === MSG_CROWN) {
      crowned = (data as CrownPayload).crown;
      leader = (data as CrownPayload).leader;
      updateView();
    } else if (type === MSG_TOAST) {
      chrome.toast((data as ToastPayload).text);
    }
  });

  session.on("disconnect", () => banner.classList.remove("hidden"));
  session.on("reconnect", () => banner.classList.add("hidden"));
  session.on("close", ({ reason }) => {
    chrome.dispose();
    banner.remove();
    cleanupProfile?.();
    lock.surface.textContent = "";
    lock.cleanup();
    onClosed(reason);
  });

  renderProfile(MENU_PROFILE);
  updateView();
}

/** The console's own controller chrome: crown badge, Home hold, toasts. */
function renderChrome(overlay: HTMLElement, session: ControllerSession) {
  overlay.innerHTML = `
    <div class="identity"><strong>OpenDeck</strong><span class="room-id"></span></div>
    <div class="role"></div>
    <div class="remote-copy" aria-live="polite"><strong></strong><span></span></div>
  `;
  overlay.querySelector(".room-id")!.textContent = session.room;
  const role = overlay.querySelector<HTMLElement>(".role")!;
  const title = overlay.querySelector<HTMLElement>(".remote-copy strong")!;
  const detail = overlay.querySelector<HTMLElement>(".remote-copy span")!;
  const lifetime = new AbortController();

  const homeBtn = document.createElement("button");
  homeBtn.className = "home-btn hidden";
  homeBtn.setAttribute("aria-label", "Hold for one second to return to the library");
  homeBtn.innerHTML = `<span class="ring"></span><svg width="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 10L12 3l9 7v11h-7v-7h-4v7H3Z"/></svg>`;
  homeBtn.style.setProperty("--held", "0");

  const settingsBtn = document.createElement("button");
  settingsBtn.className = "settings-btn";
  settingsBtn.setAttribute("aria-label", "Open control size settings");
  settingsBtn.setAttribute("aria-expanded", "false");
  settingsBtn.innerHTML = `<svg width="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 6h4m4 0h10M1 14h10m4 0h4"/><circle cx="7" cy="6" r="2"/><circle cx="13" cy="14" r="2"/></svg> Size`;
  overlay.append(settingsBtn, homeBtn);

  wireSettings(overlay, settingsBtn, lifetime.signal);
  const cancelHold = wireHomeHold(homeBtn, () => session.sendInput(INPUT_HOME, {}));

  let toastTimer: ReturnType<typeof setTimeout> | null = null;
  return {
    dispose() {
      lifetime.abort();
      cancelHold();
      if (toastTimer) clearTimeout(toastTimer);
    },
    update(lead: boolean, leader: number | undefined, menu: boolean, lobby: boolean, display: ProfilePayload) {
      role.textContent = `P${session.playerIndex + 1}${lead ? " · Lead" : ""}`;
      homeBtn.classList.toggle("hidden", !lead || menu);
      if (!lead || menu) cancelHold();
      title.textContent = lobby ? "Lobby" : display.title ?? "Game library";
      detail.textContent = !menu ? (lead ? "Menu to pause or leave" : "") :
        !lead ? (leader ? `P${leader} controls the menu` : "Waiting for the lead player") :
        lobby ? "You control the menu" : "Choose a game";
    },
    toast(text: string) {
      overlay.querySelector(".toast")?.remove();
      if (toastTimer) clearTimeout(toastTimer);
      const el = document.createElement("div");
      el.className = "toast";
      el.textContent = text;
      overlay.appendChild(el);
      toastTimer = setTimeout(() => el.remove(), 3500);
    },
  };
}

/** Hold-to-confirm so a mid-game thumb can't accidentally exit for everyone. */
function wireHomeHold(button: HTMLElement, onHome: () => void) {
  let pointer: number | null = null;
  let raf = 0;
  let start = 0;

  const tick = () => {
    const held = Math.min((performance.now() - start) / HOME_HOLD_MS, 1);
    button.style.setProperty("--held", String(held));
    if (held >= 1) {
      release();
      if (navigator.vibrate) navigator.vibrate(30);
      sounds.back();
      onHome();
      return;
    }
    raf = requestAnimationFrame(tick);
  };

  const release = () => {
    pointer = null;
    cancelAnimationFrame(raf);
    button.style.setProperty("--held", "0");
  };

  button.addEventListener("pointerdown", (event) => {
    if (pointer !== null) return;
    unlockAudio();
    pointer = event.pointerId;
    button.setPointerCapture(event.pointerId);
    start = performance.now();
    raf = requestAnimationFrame(tick);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    button.addEventListener(type, (event) => {
      if (event.pointerId === pointer) release();
    });
  }
  return release;
}

/* ------------------------------------------------------------------ */
/* Controller size                                                     */
/* ------------------------------------------------------------------ */

function clampScale(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, value));
}

function storedScale(): number {
  return clampScale(parseFloat(localStorage.getItem(SCALE_KEY) ?? "1"));
}

/** Push the scale into a CSS var that the SDK profiles multiply their sizes by. */
function applyScale(scale: number): void {
  document.documentElement.style.setProperty("--oc-scale", String(scale));
}

function applyStoredScale(): void {
  applyScale(storedScale());
}

/** Settings button + slider panel to resize the on-screen controls. */
function wireSettings(overlay: HTMLElement, button: HTMLElement, signal: AbortSignal): void {
  const panel = document.createElement("div");
  panel.className = "settings-panel hidden";
  panel.id = "control-size-settings";
  panel.innerHTML = `
    <label class="settings-label" for="control-size-slider">
      Control size <span class="settings-value"></span>
    </label>
    <p class="settings-help">Adjust the buttons and pedals to fit your hands.</p>
    <input class="settings-slider" type="range"
      id="control-size-slider" min="${SCALE_MIN}" max="${SCALE_MAX}" step="0.05" />
    <div class="settings-range" aria-hidden="true"><span>Smaller</span><span>Larger</span></div>
  `;
  overlay.appendChild(panel);
  button.setAttribute("aria-controls", panel.id);

  const slider = panel.querySelector<HTMLInputElement>(".settings-slider")!;
  const value = panel.querySelector<HTMLElement>(".settings-value")!;

  const sync = (scale: number) => {
    value.textContent = `${Math.round(scale * 100)}%`;
  };
  slider.value = String(storedScale());
  sync(storedScale());

  slider.addEventListener("input", () => {
    const scale = clampScale(parseFloat(slider.value));
    applyScale(scale);
    localStorage.setItem(SCALE_KEY, String(scale));
    sync(scale);
    if (navigator.vibrate) navigator.vibrate(4);
  });

  button.addEventListener("pointerdown", (event) => {
    event.stopPropagation(); // don't let the document dismiss handler see this tap
    unlockAudio();
    sounds.move();
    panel.classList.toggle("hidden");
    button.setAttribute("aria-expanded", String(!panel.classList.contains("hidden")));
  });
  // Tapping anywhere else — including the controls in the sibling profile
  // mount — dismisses the panel so it never sits over the game.
  document.addEventListener("pointerdown", (event) => {
    if (panel.classList.contains("hidden")) return;
    if (panel.contains(event.target as Node)) return;
    panel.classList.add("hidden");
    button.setAttribute("aria-expanded", "false");
  }, { signal });
}

/** Keep the phone screen on while playing (best effort). */
async function keepAwake(): Promise<void> {
  try {
    if (navigator.wakeLock) await navigator.wakeLock.request("screen");
  } catch {
    /* not critical */
  }
}
