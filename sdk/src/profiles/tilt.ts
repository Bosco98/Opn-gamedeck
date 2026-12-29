import type { ControllerProfile, RenderContext } from "./profile";
import { installTouchGuards } from "./touch-guards";
import { syntheticRotation } from "../ui/landscape";

/**
 * Tilt profile — gyro steering (hold the phone like a steering wheel) +
 * left/right triggers + A/B buttons. Built for racing games.
 *
 * Steering comes from `deviceorientation` or a touch slider. On browsers that gate motion
 * sensors behind a permission prompt (iOS Safari), the UI shows an
 * "enable tilt" overlay first — the permission request must run inside
 * a user gesture.
 *
 * Games depend on this event contract only; the UI may change between
 * versions.
 */

export type TiltButton = "a" | "b";

export type TiltEvents = {
  /** Steering from device tilt. value ∈ [-1, 1]; negative = left. Fires on change. */
  tilt: { value: number };
  buttonDown: { button: TiltButton };
  buttonUp: { button: TiltButton };
  /** Triggers. value 1 on press, 0 on release. */
  trigger: { side: "left" | "right"; value: number };
  /** Direct gear select from the manual-gearbox strip (1-based). */
  gear: { gear: number };
};

/**
 * Host messages the tilt UI reacts to (send with `player.send(type, data)`):
 *
 *   "tilt:layout" { gears: number }  — gears > 0 swaps the A/B buttons for a
 *                                       1..N gear strip; 0 restores A/B.
 *   "tilt:gear"   { gear: number }   — sync the highlighted gear (the host
 *                                       is authoritative, e.g. on race start).
 */
export const tiltProfile: ControllerProfile<TiltEvents> = {
  id: "tilt",
  version: 2,
  render: renderTilt,
};

/* ------------------------------------------------------------------ */
/* UI implementation                                                   */
/* ------------------------------------------------------------------ */

const STYLE_ID = "opencontrol-tilt-style";

const CSS = `
.oct-tilt {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: radial-gradient(120% 120% at 50% 0%, #23262e 0%, #101216 60%, #0a0b0e 100%);
  color: #e8eaf0;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: none;
  overscroll-behavior: none;
  display: flex;
  flex-direction: column;
}
.oct-top {
  display: flex;
  justify-content: center;
  gap: 8px;
  padding: calc(8px + env(safe-area-inset-top)) 12px 4px;
}
.oct-chip {
  background: rgba(255,255,255,.08);
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 999px;
  padding: 4px 14px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: .14em;
}
.oct-chip-warn { border-color: rgba(255,90,95,.5); color: #ff8a8e; }
.oct-main {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 max(5vw, env(safe-area-inset-left)) calc(16px + env(safe-area-inset-bottom));
  gap: 16px;
}
.oct-center {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.oct-gauge {
  position: relative;
  width: min(100%, 340px);
  height: clamp(44px, 10vmin, 64px);
  border-radius: 999px;
  background: rgba(255,255,255,.05);
  border: 1px solid rgba(255,255,255,.1);
  touch-action: none;
}
.oct-gauge::before {
  content: "";
  position: absolute;
  left: 50%;
  top: 18%;
  bottom: 18%;
  width: 2px;
  transform: translateX(-50%);
  background: rgba(255,255,255,.18);
  border-radius: 2px;
}
.oct-needle {
  position: absolute;
  left: 50%;
  top: 50%;
  width: clamp(30px, 7vmin, 44px);
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, rgba(255,255,255,.4), rgba(255,255,255,.14) 60%);
  border: 1px solid rgba(255,255,255,.3);
  transform: translate(-50%, -50%);
  will-change: transform;
  pointer-events: none;
  box-shadow: 0 4px 12px rgba(0,0,0,.45);
}
.oct-hint {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .14em;
  color: rgba(255,255,255,.45);
  text-align: center;
}
.oct-side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  align-items: center;
  flex: none;
}
.oct-buttons { display: flex; gap: 14px; }
.oct-btn {
  width: clamp(48px, 11vmin, 72px);
  aspect-ratio: 1;
  border-radius: 50%;
  border: none;
  padding: 0;
  font-family: inherit;
  font-size: clamp(14px, 3vmin, 22px);
  font-weight: 800;
  color: rgba(0,0,0,.55);
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
  box-shadow: 0 4px 0 rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.35);
}
.oct-btn.oct-active {
  transform: translateY(3px);
  box-shadow: 0 1px 0 rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.35);
  filter: brightness(1.15);
}
.oct-btn-a { background: #c792ea; }
.oct-btn-b { background: #4dd0e1; }
.oct-trigger {
  width: clamp(84px, 19vmin, 150px);
  height: clamp(110px, 26vmin, 200px);
  border: none;
  border-radius: 22px;
  padding: 0;
  font-family: inherit;
  font-size: clamp(13px, 2.8vmin, 20px);
  font-weight: 800;
  letter-spacing: .1em;
  color: rgba(0,0,0,.6);
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
  box-shadow: 0 5px 0 rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.3);
}
.oct-trigger.oct-active {
  transform: translateY(4px);
  box-shadow: 0 1px 0 rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.3);
  filter: brightness(1.12);
}
.oct-trigger-left { background: #ff5a5f; }
.oct-trigger-right { background: #46d369; }
.oct-gears {
  display: flex;
  gap: clamp(8px, 2vmin, 14px);
  justify-content: center;
}
.oct-gears[hidden] { display: none; }
.oct-gear {
  width: clamp(50px, 12vmin, 78px);
  aspect-ratio: 1;
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,.16);
  padding: 0;
  font-family: inherit;
  font-size: clamp(18px, 4.4vmin, 30px);
  font-weight: 800;
  color: rgba(255,255,255,.55);
  background: rgba(255,255,255,.07);
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
  box-shadow: 0 4px 0 rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.12);
}
.oct-gear.oct-gear-on {
  background: #ffd042;
  border-color: #ffd042;
  color: rgba(0,0,0,.7);
  box-shadow: 0 4px 0 rgba(0,0,0,.4), 0 0 18px rgba(255,208,66,.45), inset 0 1px 0 rgba(255,255,255,.35);
}
.oct-gear:active { transform: translateY(3px); }
/**
 * Sits over the steering gauge only — never over the triggers or buttons.
 * A player who can't grant motion access (or is on a laptop) must still be
 * able to press A, so the game's own menus stay reachable.
 */
.oct-overlay {
  position: absolute;
  inset: -8px 0;
  background: rgba(10,11,14,.94);
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 18px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 9px;
  z-index: 10;
  padding: 14px;
  text-align: center;
}
.oct-overlay[hidden] { display: none; }
.oct-overlay-title {
  font-size: 16px;
  font-weight: 800;
  color: #f4f6fa;
}
.oct-enable {
  border: none;
  border-radius: 999px;
  padding: 12px 24px;
  font-family: inherit;
  font-size: 14px;
  font-weight: 800;
  letter-spacing: .08em;
  color: rgba(0,0,0,.65);
  background: #46d369;
  -webkit-tap-highlight-color: transparent;
  box-shadow: 0 5px 0 rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.3);
}
.oct-enable:disabled { opacity: .65; }
.oct-overlay-note {
  font-size: 13px;
  line-height: 1.35;
  color: rgba(255,255,255,.78);
  max-width: 340px;
}
.oct-overlay-note.oct-overlay-warn { color: #ffb454; }
.oct-skip {
  border: 1px solid rgba(255,255,255,.25);
  border-radius: 999px;
  padding: 8px 18px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: .08em;
  color: rgba(255,255,255,.7);
  background: transparent;
  -webkit-tap-highlight-color: transparent;
}
`;

function ensureStyles(): void {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.appendChild(style);
}

function hapticTap(duration = 10): void {
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(duration);
  }
}

/** Tilt angle (deg) at which steering saturates at ±1. */
const MAX_TILT_DEG = 28;
const TILT_DEADZONE = 0.06;
const TILT_EPSILON = 0.02;
/** No sensor reading after this long → assume tilt is unavailable. */
const SENSOR_TIMEOUT_MS = 2500;

interface PermissionCapableOrientationEvent {
  requestPermission?: () => Promise<"granted" | "denied">;
}

/**
 * Steering angle in degrees from a deviceorientation reading, corrected
 * for how the screen is currently rotated. beta/gamma are reported in
 * the device's portrait frame, so the axis that means "steering wheel
 * roll" changes with screen orientation.
 *
 * The landscape lock's synthetic rotation counts too: with the OS pinned to
 * portrait but the UI CSS-rotated, the phone is physically held landscape,
 * so steering must use the landscape axis even though the OS reports 0°.
 */
function readSteeringAngle(event: DeviceOrientationEvent): number | null {
  const { beta, gamma } = event;
  if (beta === null || gamma === null) return null;
  const rotation =
    (screen.orientation?.angle ??
      (typeof window.orientation === "number" ? window.orientation : 0)) +
    syntheticRotation();
  switch ((rotation + 360) % 360) {
    case 90: return beta;    // landscape, rotated counter-clockwise
    case 270: return -beta;  // landscape, rotated clockwise
    case 180: return -gamma; // portrait upside down
    default: return gamma;   // portrait
  }
}

function motionSettingsHelp(): string {
  if (/iPad|iPhone|iPod/.test(navigator.userAgent)) {
    return "On iPhone or iPad: open Settings → Apps → Safari → Motion & Orientation Access, turn it on, return here, then tap Try again.";
  }
  if (/Android/.test(navigator.userAgent)) {
    return "In Chrome: tap the site controls beside the address bar → Permissions → Motion sensors → Allow, then tap Try again.";
  }
  return "Allow motion sensors for this site in your browser settings, return here, then tap Try again.";
}

function renderTilt(container: HTMLElement, ctx: RenderContext<TiltEvents>): () => void {
  ensureStyles();
  container.classList.add("oct-tilt");
  const room = ctx.room.replace(/[^A-Z0-9-]/gi, "");

  container.innerHTML = `
    <div class="oct-top">
      <span class="oct-chip">P${ctx.playerIndex + 1}</span>
      <span class="oct-chip">${room}</span>
      <span class="oct-chip" data-oc="status">TILT OFF</span>
    </div>
    <div class="oct-main">
      <button class="oct-trigger oct-trigger-left" data-trigger="left">BRAKE</button>
      <div class="oct-center">
        <div class="oct-gauge" data-oc="gauge">
          <div class="oct-needle"></div>
        </div>
        <div class="oct-gears" data-oc="gears" hidden></div>
        <div class="oct-hint">TILT TO STEER · TAP GAUGE TO RECENTER</div>
        <button class="oct-touch-mode" hidden>Switch to tilt</button>
        <div class="oct-overlay" data-oc="overlay" role="dialog" aria-labelledby="oct-motion-title">
          <div class="oct-overlay-title" id="oct-motion-title" data-oc="motion-title">Turn on tilt steering?</div>
          <div class="oct-overlay-note" data-oc="motion-help" aria-live="polite">Hold your phone sideways. Allow motion access to steer by tilting, or use touch controls.</div>
          <button class="oct-enable" data-oc="enable">Enable tilt</button>
          <button class="oct-skip" data-oc="skip">Use touch steering</button>
        </div>
      </div>
      <div class="oct-side">
        <div class="oct-buttons">
          <button class="oct-btn oct-btn-b" data-btn="b">B</button>
          <button class="oct-btn oct-btn-a" data-btn="a">A</button>
        </div>
        <button class="oct-trigger oct-trigger-right" data-trigger="right">GAS</button>
      </div>
    </div>
  `;

  const abort = new AbortController();
  const { signal } = abort;

  // Without these, a second finger can start a browser pinch/scroll gesture,
  // which pointercancels every active touch — multi-touch would go dead.
  installTouchGuards(container, signal);

  /* --- Tilt steering --- */
  const gauge = container.querySelector<HTMLElement>('[data-oc="gauge"]')!;
  const needle = container.querySelector<HTMLElement>(".oct-needle")!;
  const status = container.querySelector<HTMLElement>('[data-oc="status"]')!;
  const hint = container.querySelector<HTMLElement>(".oct-hint")!;
  const overlay = container.querySelector<HTMLElement>('[data-oc="overlay"]')!;
  const motionTitle = container.querySelector<HTMLElement>('[data-oc="motion-title"]')!;
  const motionHelp = container.querySelector<HTMLElement>('[data-oc="motion-help"]')!;
  const enable = container.querySelector<HTMLButtonElement>('[data-oc="enable"]')!;

  let neutral: number | null = null; // first reading calibrates "straight ahead"
  let lastRaw = 0;
  let current = 0;
  let gotReading = false;
  let sensorListening = false;
  let sensorTimer: ReturnType<typeof setTimeout> | undefined;

  const emitTilt = (value: number) => {
    if (Math.abs(value - current) < TILT_EPSILON && !(value === 0 && current !== 0)) return;
    current = value;
    ctx.emit("tilt", { value });
  };

  const showSteering = (value: number) => {
    const range = gauge.clientWidth / 2 - needle.offsetWidth / 2 - 4;
    needle.style.transform = `translate(-50%, -50%) translateX(${value * range}px)`;
    emitTilt(value);
  };

  const onOrientation = (event: DeviceOrientationEvent) => {
    const raw = readSteeringAngle(event);
    if (raw === null) return;
    if (!gotReading) {
      gotReading = true;
      clearTimeout(sensorTimer);
      status.textContent = "TILT ON";
      status.classList.remove("oct-chip-warn");
      overlay.hidden = true;
    }
    lastRaw = raw;
    if (neutral === null) neutral = raw;

    let value = (raw - neutral) / MAX_TILT_DEG;
    value = Math.max(-1, Math.min(1, value));
    if (Math.abs(value) < TILT_DEADZONE) value = 0;
    value = Math.round(value * 100) / 100;

    showSteering(value);
  };

  const startSensor = () => {
    if (!sensorListening) {
      sensorListening = true;
      addEventListener("deviceorientation", onOrientation, { signal });
    }
    clearTimeout(sensorTimer);
    sensorTimer = setTimeout(() => {
      if (gotReading) return;
      status.textContent = "TILT N/A";
      status.classList.add("oct-chip-warn");
      hint.textContent = "TILT OFF — TAP THE GAUGE TO TRY AGAIN";
      motionTitle.textContent = "Tilt isn't responding";
      motionHelp.textContent = motionSettingsHelp();
      motionHelp.classList.add("oct-overlay-warn");
      enable.textContent = "TRY AGAIN";
      enable.disabled = false;
      overlay.hidden = false;
    }, SENSOR_TIMEOUT_MS);
  };

  gauge.addEventListener("pointerdown", () => {
    if (!gotReading) return;
    neutral = lastRaw;
    hapticTap(8);
  }, { signal });

  /* --- Motion permission flow --- */
  // iOS exposes DeviceOrientationEvent.requestPermission as a static method that
  // must run with DeviceOrientationEvent as its `this`. Bind it — calling a
  // detached reference throws an illegal-invocation TypeError on WebKit.
  const rawRequestPermission =
    typeof DeviceOrientationEvent !== "undefined"
      ? (DeviceOrientationEvent as unknown as PermissionCapableOrientationEvent).requestPermission
      : undefined;
  const requestPermission =
    typeof rawRequestPermission === "function"
      ? rawRequestPermission.bind(DeviceOrientationEvent)
      : undefined;

  // The overlay sits over steering only, so Brake, Gas, A, and B remain usable
  // while the player decides whether to enable the motion sensor.
  const skip = container.querySelector<HTMLElement>('[data-oc="skip"]')!;
  const switchToTilt = container.querySelector<HTMLButtonElement>(".oct-touch-mode")!;
  let steeringPointer: number | null = null;

  const releaseSteering = () => {
    steeringPointer = null;
    showSteering(0);
  };
  const steer = (event: PointerEvent) => {
    const box = gauge.getBoundingClientRect();
    const offset = syntheticRotation() === 90
      ? event.clientY - box.top - box.height / 2
      : event.clientX - box.left - box.width / 2;
    const range = Math.max(1, gauge.clientWidth / 2 - needle.offsetWidth / 2 - 4);
    showSteering(Math.max(-1, Math.min(1, offset / range)));
  };
  gauge.addEventListener("pointerdown", (event) => {
    if (switchToTilt.hidden || steeringPointer !== null) return;
    steeringPointer = event.pointerId;
    gauge.setPointerCapture(event.pointerId);
    steer(event);
  }, { signal });
  gauge.addEventListener("pointermove", (event) => {
    if (event.pointerId === steeringPointer) steer(event);
  }, { signal });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    gauge.addEventListener(type, (event) => {
      if (event.pointerId === steeringPointer) releaseSteering();
    }, { signal });
  }
  skip.addEventListener("click", () => {
    clearTimeout(sensorTimer);
    removeEventListener("deviceorientation", onOrientation);
    sensorListening = false;
    overlay.hidden = true;
    enable.disabled = false;
    enable.textContent = "Enable tilt";
    switchToTilt.hidden = false;
    status.textContent = "TOUCH";
    status.classList.remove("oct-chip-warn");
    hint.textContent = "Drag to steer. Release to centre.";
  }, { signal });
  switchToTilt.addEventListener("click", () => {
    releaseSteering();
    switchToTilt.hidden = true;
    overlay.hidden = false;
    status.textContent = "TILT OFF";
    hint.textContent = "Tap the gauge to centre the steering.";
  }, { signal });
  for (const type of ["touchstart", "touchend"] as const) {
    for (const button of [skip, switchToTilt]) {
      button.addEventListener(type, (event) => event.stopPropagation(), { signal });
    }
  }

  // iOS only allows requestPermission() from a click/touchend-time gesture.
  // Keep this button's touch events away from the container guards so the
  // synthetic click is not suppressed.
  for (const type of ["touchstart", "touchend"] as const) {
    enable.addEventListener(type, (event) => event.stopPropagation(), { signal });
  }
  enable.addEventListener("click", async () => {
    enable.disabled = true;
    enable.textContent = "CHECKING…";
    motionHelp.classList.remove("oct-overlay-warn");
    try {
      const state = typeof requestPermission === "function"
        ? await requestPermission()
        : "granted";
      if (signal.aborted || !switchToTilt.hidden) return;
      if (state !== "granted") throw new Error("permission denied");
      overlay.hidden = true;
      startSensor();
    } catch {
      motionTitle.textContent = "Tilt needs permission";
      motionHelp.textContent = motionSettingsHelp();
      motionHelp.classList.add("oct-overlay-warn");
      enable.textContent = "TRY AGAIN";
      enable.disabled = false;
    }
  }, { signal });

  /* --- A/B buttons --- */
  for (const el of container.querySelectorAll<HTMLElement>("[data-btn]")) {
    const button = el.dataset.btn as TiltButton;
    let pointer: number | null = null;

    el.addEventListener("pointerdown", (event) => {
      if (pointer !== null) return;
      pointer = event.pointerId;
      el.setPointerCapture(event.pointerId);
      el.classList.add("oct-active");
      hapticTap();
      ctx.emit("buttonDown", { button });
    }, { signal });
    for (const type of ["pointerup", "pointercancel"] as const) {
      el.addEventListener(type, (event) => {
        if (event.pointerId !== pointer) return;
        pointer = null;
        el.classList.remove("oct-active");
        ctx.emit("buttonUp", { button });
      }, { signal });
    }
  }

  /* --- Manual gearbox strip (host-toggled via "tilt:layout") --- */
  const gearsEl = container.querySelector<HTMLElement>('[data-oc="gears"]')!;
  const buttonsEl = container.querySelector<HTMLElement>(".oct-buttons")!;
  let currentGear = 1;

  const highlightGear = (gear: number) => {
    currentGear = gear;
    for (const el of gearsEl.querySelectorAll<HTMLElement>(".oct-gear")) {
      el.classList.toggle("oct-gear-on", Number(el.dataset.gear) === gear);
    }
  };

  const setGearLayout = (gears: number) => {
    if (gears <= 0) {
      gearsEl.hidden = true;
      gearsEl.innerHTML = "";
      buttonsEl.style.visibility = "";
      hint.hidden = false;
      return;
    }
    gearsEl.innerHTML = Array.from(
      { length: gears },
      (_, i) => `<button class="oct-gear" data-gear="${i + 1}">${i + 1}</button>`,
    ).join("");
    // visibility (not display) so the GAS trigger doesn't jump around.
    buttonsEl.style.visibility = "hidden";
    hint.hidden = true;
    gearsEl.hidden = false;
    highlightGear(currentGear);

    for (const el of gearsEl.querySelectorAll<HTMLElement>(".oct-gear")) {
      el.addEventListener("pointerdown", () => {
        const gear = Number(el.dataset.gear);
        if (gear === currentGear) return;
        highlightGear(gear);
        hapticTap(14);
        ctx.emit("gear", { gear });
      }, { signal });
    }
  };

  const offMessage = ctx.onMessage?.((type, data) => {
    if (type === "tilt:layout") {
      const gears = Number((data as { gears?: number })?.gears ?? 0);
      currentGear = 1;
      setGearLayout(gears);
    } else if (type === "tilt:gear") {
      const gear = Number((data as { gear?: number })?.gear ?? 1);
      if (!gearsEl.hidden) highlightGear(gear);
      else currentGear = gear;
    }
  });

  /* --- Triggers --- */
  for (const el of container.querySelectorAll<HTMLElement>("[data-trigger]")) {
    const side = el.dataset.trigger as "left" | "right";
    let pointer: number | null = null;

    el.addEventListener("pointerdown", (event) => {
      if (pointer !== null) return;
      pointer = event.pointerId;
      el.setPointerCapture(event.pointerId);
      el.classList.add("oct-active");
      hapticTap();
      ctx.emit("trigger", { side, value: 1 });
    }, { signal });
    for (const type of ["pointerup", "pointercancel"] as const) {
      el.addEventListener(type, (event) => {
        if (event.pointerId !== pointer) return;
        pointer = null;
        el.classList.remove("oct-active");
        ctx.emit("trigger", { side, value: 0 });
      }, { signal });
    }
  }

  /* --- Keyboard fallback (desktop / no motion sensor) --- */
  // Steering is stepped rather than analog: a key is either held or not.
  let keySteer = 0;
  const heldKeys = new Set<string>();
  const applyKeySteer = () => {
    const value = (heldKeys.has("right") ? 1 : 0) - (heldKeys.has("left") ? 1 : 0);
    if (value === keySteer) return;
    keySteer = value;
    ctx.emit("tilt", { value });
    const range = gauge.clientWidth / 2 - needle.offsetWidth / 2 - 4;
    needle.style.transform = `translate(-50%, -50%) translateX(${value * range}px)`;
  };

  const keyAction = (key: string): string | null => {
    switch (key) {
      case "ArrowLeft": case "a": case "A": return "left";
      case "ArrowRight": case "d": case "D": return "right";
      case "ArrowUp": case "w": case "W": return "gas";
      case "ArrowDown": case "s": case "S": return "brake";
      case " ": case "Enter": return "a";
      case "b": case "B": case "Shift": return "b";
      case "1": case "2": case "3": case "4": return `gear${key}`;
      default: return null;
    }
  };

  addEventListener("keydown", (event) => {
    const action = keyAction(event.key);
    if (!action || event.repeat) return;
    event.preventDefault();
    // Any key press means this is a keyboard, so stop demanding motion access.
    if (!overlay.hidden) overlay.hidden = true;
    if (action.startsWith("gear")) {
      ctx.emit("gear", { gear: Number(action.slice(4)) });
      highlightGear(Number(action.slice(4)));
      return;
    }
    heldKeys.add(action);
    if (action === "left" || action === "right") applyKeySteer();
    else if (action === "gas") ctx.emit("trigger", { side: "right", value: 1 });
    else if (action === "brake") ctx.emit("trigger", { side: "left", value: 1 });
    else ctx.emit("buttonDown", { button: action as TiltButton });
  }, { signal });

  addEventListener("keyup", (event) => {
    const action = keyAction(event.key);
    if (!action || !heldKeys.delete(action)) return;
    event.preventDefault();
    if (action === "left" || action === "right") applyKeySteer();
    else if (action === "gas") ctx.emit("trigger", { side: "right", value: 0 });
    else if (action === "brake") ctx.emit("trigger", { side: "left", value: 0 });
    else ctx.emit("buttonUp", { button: action as TiltButton });
  }, { signal });

  return () => {
    abort.abort();
    offMessage?.();
    clearTimeout(sensorTimer);
    container.innerHTML = "";
    container.classList.remove("oct-tilt");
  };
}
