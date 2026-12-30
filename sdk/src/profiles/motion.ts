import { LateralSlide } from "./lateral";
import { ShortFlick, type StrokeKind } from "./strokes";
import { handMotion, pointFrom, rollAngle } from "./pointing";
import type { ControllerProfile, RenderContext } from "./profile";
import { localStickDelta, syntheticRotation } from "../ui/landscape";
import { installTouchGuards } from "./touch-guards";

export type MotionEvents = {
  practice: { skip: boolean };
  calibration: { step: number };
  move: { x: number; y: number };
  motion: {
    x: number;
    y: number;
    spin: number;
    swing: number;
    sweep?: number;
    locked?: boolean;
    flickMode?: boolean;
    pedal?: number;
    pose?: {
      yaw: number;
      pitch: number;
      roll: number;
      forward: number;
      up: number;
      side: number;
      seq: number;
      landscape: boolean;
    };
  };
  buttonDown: { button: "a" | "b" | "y" };
  buttonUp: { cancelled?: boolean; button: "a" | "b" | "y" };
};

type Sensor = { requestPermission?: () => Promise<string> };
const unit = (n: number) => Math.max(-1, Math.min(1, n));
export function rotateAxes(x: number, y: number, angle: number) {
  switch ((angle + 720) % 360) {
    case 90:
      return { x: y, y: -x };
    case 180:
      return { x: -x, y: -y };
    case 270:
      return { x: -y, y: x };
    default:
      return { x, y };
  }
}
function orientation() {
  return (screen.orientation?.angle ?? window.orientation ?? 0) + syntheticRotation();
}

// Normalize degrees per second on the device. Send only a peak, never raw samples.
export function gesture(rate: DeviceMotionEventRotationRate | null) {
  const [a, b, g] = [rate?.alpha, rate?.beta, rate?.gamma].map((n) =>
    Number.isFinite(n) ? Number(n) : 0,
  );
  return { spin: unit(a / 180), swing: unit(Math.max(0, Math.hypot(a, b, g) - 55) / 235) };
}

// Keep sensitivity independent of grip pitch. The old gravity projection
// lost vertical travel when the player held the screen close to upright.
function tilt(beta: number, gamma: number, rotation: number) {
  const rad = Math.PI / 180;
  const b = beta * rad,
    g = gamma * rad;
  const { x, y } = rotateAxes(Math.sin(g) * Math.cos(b), Math.sin(b), rotation);
  return { x: Math.asin(unit(x)) / rad, y: Math.atan2(y, Math.cos(g) * Math.cos(b)) / rad };
}
function response(degrees: number, range: number) {
  const dead = Math.min(1.1, range * 0.048);
  const travel = unit(Math.max(0, Math.abs(degrees) - dead) / (range - dead));
  return Math.sign(degrees) * travel * (0.62 + 0.38 * travel);
}
export const motionProfile: ControllerProfile<MotionEvents> = { id: "motion", version: 1, render };

function render(root: HTMLElement, ctx: RenderContext<MotionEvents>) {
  const lifecycle = new AbortController(),
    { signal } = lifecycle;
  root.innerHTML = `<style>
.oc-motion{position:absolute;inset:0;display:grid;grid-template-columns:1fr 1fr 1fr;align-items:center;justify-items:center;touch-action:none;background:radial-gradient(ellipse at bottom,#174151,#081722);color:#fffaec;font:600 clamp(12px,3.6vmin,24px)/1.25 system-ui;text-align:center;user-select:none}
.oc-motion button,.oc-stick{border:1px solid #fff5;color:inherit;background:#ffffff0e;font:inherit;touch-action:none;box-shadow:0 4px 0 #0005;border-radius:14px;padding:.55em .7em}
.oc-stick{position:relative;width: min(27vw,55vh);aspect-ratio:1;border-radius:50%;display:grid;place-items:center;box-sizing:border-box;overflow:hidden}
.oc-stick i{position:absolute;left:50%;top:50%;height:27%;aspect-ratio:1;background:#9fecd9;border-radius:50%;transform:translate(-50%,-50%);box-shadow:0 0 2em #9fecd950}
.oc-motion small{display:block;opacity:.84;margin:.6em 0;font-size:.84em}
.oc-motion .oc-strike{background:#ff754c;color:#101d24;width:min(25vw,42vh);aspect-ratio:1;border-radius:50%;font-size:1.08em;padding:.15em;display:block;margin:auto auto .24em}
.oc-motion [data-key=b]{width:75%;min-height:12vmin}.oc-motion .held{filter:brightness(1.5);transform:translateY(3px)}
.oc-motion .oc-middle{max-width:32vw}
.oc-motion .oc-tools{display:flex;justify-content:center;gap:.4em;margin-top:.45em;font-size:.86em}
.oc-motion .oc-tools button{padding:.52em}
.oc-motion .oc-tools[hidden]{display:none}
.oc-motion .oc-stick.fired{border-color:#ffda69;box-shadow:0 0 1.25em #ffda6988}
.oc-motion .oc-help{max-width:30vw}

@media (orientation:portrait){
  .oc-motion{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr) auto;padding:calc(58px + env(safe-area-inset-top)) 0 calc(14px + env(safe-area-inset-bottom));gap:1.5vh;font-size:clamp(13px,3.9vw,17px)}
  .oc-motion .oc-middle{grid-row:1;max-width:94vw}
  .oc-motion .oc-middle b{font-size:1.2em}
  .oc-motion .oc-help{max-width:85vw;min-height:2.5em;margin:.6em auto 0}
  .oc-motion .oc-stick{width:min(47vw,24vh);grid-row:2}
  .oc-motion .oc-actions{display:flex;flex-direction:column;align-items:center;gap:1.3vh;width:90vw}
  .oc-motion .oc-strike{width:100%;aspect-ratio:auto;height:clamp(65px,13vh,120px);border-radius:24px;margin:0;font-size:1.4em}
  .oc-motion [data-key=b]{width:100%;min-height:6vh}
  .oc-motion .oc-middle br{display:none}
  .oc-motion .oc-tools button{padding:.7em 1em}
}
.oc-motion.slide .oc-stick{width:min(29vw,52vh);aspect-ratio:3/1;border-radius:100px}
.oc-motion.slide .oc-stick i{height:65%}
@media (orientation:portrait){.oc-motion.slide .oc-stick{width:82vw;aspect-ratio:4/1}}
.oc-motion.feedback{box-shadow:inset 0 0 42px #9fecd9}
.oc-motion .oc-stick:before,.oc-motion .oc-stick:after{content:"";height:1px;width:100%;background:#fff3;position:absolute}
.oc-motion .oc-stick:after{transform:rotate(90deg)}
.oc-motion.calibrating .oc-actions [data-key],.oc-motion.calibrating .oc-middle :is(.oc-tools,.oc-center,[data-key],.oc-help),.oc-motion .oc-set[hidden],.oc-motion .oc-flick[hidden]{display:none}
.oc-motion .oc-set{background:#a1f4de;color:#091c24}
.oc-motion .oc-center{margin:.25em;font-size:.84em}
</style><div class="oc-motion">
<div class="oc-stick" aria-label="Aim"><i></i></div>
<div class="oc-middle"><b>MOTION</b><small role="status">Aim with the stick</small>
<button class="oc-enable">Enable motion</button><br><button class="oc-center">Center</button><button data-key="y">Events</button><div class="oc-tools" hidden><button class="oc-range" aria-label="Aim sensitivity">Steady</button><button class="oc-drill" hidden>Practice</button><button class="oc-flick" aria-pressed="false">Flick off</button></div><small class="oc-help">Hold securely. Use small wrist turns.</small></div>
<div class="oc-actions"><button class="oc-set oc-strike" hidden>Set center</button><button class="oc-strike" data-key="a">A</button><button data-key="b">B</button></div></div>`;
  const find = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const status = find("[role=status]"),
    stick = find(".oc-stick"),
    dot = find(".oc-stick i"),
    enable = find<HTMLButtonElement>(".oc-enable");
  const tools = find(".oc-tools"),
    range = find(".oc-range"),
    flick = find(".oc-flick");
  const panel = find(".oc-motion"),
    setPoint = find<HTMLButtonElement>(".oc-set");
  let step = 0,
    width = 24,
    height = 16,
    roll = 0,
    steering = false,
    pitch = true,
    gain = 1,
    releaseShot = false,
    trigger = false;
  let verticalSign = 1;
  let rawX = 0,
    rawY = 0,
    latest: DeviceOrientationEvent | undefined;
  let sensitivity = 0,
    flickOn = false,
    holdAim = false,
    playing = true;
  const slide = new LateralSlide();
  let lateral = false,
    slideSign = 0,
    practice = 0,
    thumbOnly = false,
    screenReady = false;
  function instruction() {
    if (practicing) return "Guided practice";
    if (lateral) return thumbOnly ? "Slide your thumb to move" : "Slide phone left or right";
    if (tracked && playing && !steering) return "Motion active";
    return steering ? "Roll to steer" : pointer ? "Point to aim" : "Tilt to aim";
  }
  const drill = find<HTMLButtonElement>(".oc-drill");
  let practicing = false,
    tracked = false,
    seq = 0,
    measured = -Infinity;
  let acceleration = { forward: 0, up: 0, side: 0 };
  drill.onclick = () => ctx.emit("practice", { skip: practicing });
  let rocking = false;
  let strokeAxis: StrokeKind | undefined;
  let stroke: ShortFlick | undefined;
  const action = find("[data-key=a]");
  let normalAction = "",
    normalHint = "";
  function strokeUI() {
    if (!normalAction) return;
    panel.classList.toggle("slide", lateral && !!base && !step);
    const enabled = strokeAxis && base && flickOn && playing;
    find("[data-key=b]").hidden = !!enabled && strokeAxis === "paddle";
    if (!enabled || !strokeAxis) {
      action.textContent = normalAction;
      find(".oc-help").textContent = normalHint;
      return;
    }
    const cues = {
      vertical: ["Flick ↕", "Hold A to lock. Flick up or down. Release to cancel."],
      horizontal: ["Flick ↔", "Hold A to lock. Flick sideways. Release to cancel."],
      underarm: [
        stroke?.dipped ? "Lift to roll ↑" : "Dip ↓",
        lateral
          ? "Slide to line up. Hold A, dip and flick up. Twist for hook."
          : "Hold A. Dip, then flick up. Turn your wrist for hook.",
      ],
      paddle: ["Sweep ↔", "Hold A at the bounce. Sweep toward a corner. Brush up for topspin."],
    };
    const [cue, help] = cues[strokeAxis];
    action.textContent = stroke ? cue : "A · Hold to lock";
    find(".oc-help").textContent =
      lateral && strokeAxis === "paddle"
        ? "Move sideways. Hold A to plant the paddle, then flick left or right."
        : help;
  }
  const spans = [1.15, 1, 0.8];
  range.onclick = () => {
    sensitivity = (sensitivity + 1) % spans.length;
    range.textContent = ["Steady", "Normal", "Sensitive"][sensitivity];
  };
  flick.onclick = () => {
    flickOn = !flickOn;
    cancelStroke();
    flick.textContent = flickOn ? "Flick on" : "Flick off";
    flick.setAttribute("aria-pressed", String(flickOn));
    strokeUI();
    if (base) send();
  };
  let feedbackTimer = 0;
  function feedback(tap = false) {
    if (tap && typeof navigator.vibrate === "function") navigator.vibrate(14);

    panel.classList.add("feedback");
    clearTimeout(feedbackTimer);
    feedbackTimer = window.setTimeout(() => panel.classList.remove("feedback"), 145);
  }
  function guide(next: number) {
    step = next;
    if (step === 5) {
      practice = 0;
      slideSign = 0;
      thumbOnly = false;
    }
    cancelStroke();
    panel.classList.toggle("calibrating", !!step);
    setPoint.hidden = !step;
    ctx.emit("calibration", { step });
    if (step === 5 || step === 6) {
      status.textContent = step === 5 ? "Slide the phone right →" : "Bring your hand back to center";
      setPoint.textContent = step === 5 ? "Use thumb instead" : "Finish setup";
      show(step === 5 ? 0 : 1, 0);
    } else if (step) {
      const target = ["", "center", "left edge", "top edge", "center"][step];
      setPoint.textContent = step === 4 ? "Finish setup" : "Set " + target;
      status.textContent = "Point at the " + target;
      show(0, 0);
    } else {
      status.textContent = instruction();
    }
  }
  setPoint.onclick = () => {
    if (!latest || !step) return;
    if (step === 5 || step === 6) {
      thumbOnly = step === 5;
      calibrate(latest);
      guide(0);
      send();
      return;
    }
    if (step === 1) {
      verticalSign = 1;
      calibrate(latest);
    } else if (step === 2) {
      if (rawX > -3 || rawX < -75) {
        status.textContent = "Point farther left and try again";
        return;
      }
      width = -rawX;
    } else if (step === 3) {
      if (!pointer && rawY >= 2) {
        verticalSign = -1;
        rawY = -rawY;
      }
      if (rawY > -2 || rawY < -70) {
        status.textContent = "Point higher and try again";
        return;
      }
      height = -rawY;
    } else {
      calibrate(latest);
      screenReady = true;
      guide(0);
      send();
      return;
    }
    guide(step + 1);
  };
  const unsubscribe = ctx.onMessage?.((type, payload) => {
    if (
      type === "motion:coach" &&
      practicing &&
      payload &&
      typeof payload === "object" &&
      "cue" in payload
    ) {
      if (typeof payload.cue === "string") {
        normalHint = payload.cue.slice(0, 100);
        find(".oc-help").textContent = normalHint;
      }
      return;
    }
    if (type === "motion:impact") {
      feedback();
      return;
    }
    if (type !== "motion:labels" || !payload || typeof payload !== "object") return;
    const labels = payload as Record<string, unknown>;
    tracked = labels.pose === true;
    practicing = labels.practicing === true;
    drill.hidden = !labels.practice && !practicing;
    drill.textContent = practicing ? "Skip" : "Practice";
    measured = -Infinity;
    const wasPlaying = playing;
    const priorAxis = strokeAxis;
    const wasLateral = lateral;
    lateral = labels.lateral === true;
    if (lateral !== wasLateral || (lateral && !wasPlaying)) x = y = 0;
    playing = labels.playing !== false;
    strokeAxis =
      labels.stroke === "vertical" ||
      labels.stroke === "horizontal" ||
      labels.stroke === "paddle" ||
      labels.stroke === "underarm"
        ? labels.stroke
        : undefined;
    if (strokeAxis && playing && (!wasPlaying || priorAxis !== strokeAxis)) {
      flickOn = true;
      flick.textContent = "Flick on";
      flick.setAttribute("aria-pressed", "true");
    }
    steering = labels.steering === true;
    rocking = playing && labels.pedal === true;
    pitch = labels.pitch !== false;
    if (!pitch) y = 0;
    gain =
      typeof labels.gain === "number" && Number.isFinite(labels.gain)
        ? Math.min(2, Math.max(0.5, labels.gain))
        : 1;
    releaseShot = labels.release === true;
    trigger = labels.shot === true;
    flick.hidden = labels.flick === false || !playing;
    if (flick.hidden) {
      flickOn = false;
      flick.textContent = "Flick off";
      flick.setAttribute("aria-pressed", "false");
    }
    if (base && !step) status.textContent = instruction();
    holdAim = labels.holdAim === true;
    cancelStroke();
    if (typeof labels.hint === "string") find(".oc-help").textContent = labels.hint.slice(0, 85);
    for (const [key, selector] of Object.entries({
      title: ".oc-middle b",
      a: "[data-key=a]",
      b: "[data-key=b]",
    })) {
      const value = labels[key];
      if (typeof value !== "string") continue;
      const el = find(selector);
      el.textContent = (key === "title" ? "" : key.toUpperCase() + " · ") + value.slice(0, 20);
      el.style.visibility = value ? "visible" : "hidden";
    }
    if (base) {
      if (
        lateral &&
        (!wasLateral || (playing && !wasPlaying)) &&
        !slideSign &&
        !thumbOnly &&
        step !== 5 &&
        step !== 6
      )
        guide(5);
      if (!lateral && step >= 5) guide(0);
      if (!lateral && playing && !screenReady && !step) guide(1);
    }
    normalAction = action.textContent || "A";
    normalHint = find(".oc-help").textContent || "";
    strokeUI();
    if ((lateral || tracked) && playing && base && !step) send();
  });
  const guard = new AbortController();
  installTouchGuards(stick, guard.signal);
  let sensors: AbortController | undefined,
    timer = 0,
    pulse = 0,
    generation = 0,
    stickId = -1;
  let pointer: ReturnType<typeof pointFrom>;
  let base: { x: number; y: number } | undefined,
    angle = 0,
    x = 0,
    y = 0,
    spin = 0,
    peak = 0,
    last = -Infinity,
    armed = true,
    lastHit = -Infinity;
  let aimTime = 0,
    spinTime = 0,
    flash = 0,
    actionHeld = false,
    blockedUntil = 0;
  let priorX = 0,
    priorY = 0,
    trailing = 0;
  function clearTrailing() {
    clearTimeout(trailing);
    trailing = 0;
  }
  function cancelStroke() {
    slide.reset();
    stroke = undefined;
    strokeUI();
    clearTrailing();
    clearTimeout(pulse);
    pulse = 0;
    peak = 0;
    armed = true;
    clearTimeout(flash);
    stick.classList.remove("fired");
    blockedUntil = performance.now() + 180;
  }
  function show(dx: number, dy: number) {
    dot.style.left = 50 + dx * 35 + "%";
    dot.style.top = 50 + dy * 35 + "%";
  }
  function stop(message = "Aim with the stick") {
    generation++;
    sensors?.abort();
    sensors = undefined;
    clearTimeout(timer);
    cancelStroke();
    if (step) guide(0);
    latest = undefined;
    tools.hidden = true;
    base = undefined;
    slideSign = 0;
    thumbOnly = screenReady = false;
    strokeUI();
    x = y = spin = peak = 0;
    armed = true;
    last = -Infinity;
    lastHit = -Infinity;
    enable.disabled = false;
    enable.textContent = "Enable motion";
    status.textContent = message;
    show(0, 0);
    ctx.emit("move", { x: 0, y: 0 });
  }
  function send(force = false, sweep = 0) {
    const now = performance.now();
    if (step || !base || stickId !== -1) return;
    if (!force && now - last < 16) {
      if (!trailing)
        trailing = window.setTimeout(
          () => {
            trailing = 0;
            send();
          },
          Math.ceil(16 - now + last),
        );
      return;
    }
    clearTrailing();
    last = now;
    show(x, rocking ? unit(rawY / 9) : y);
    const pose =
      tracked && playing && latest
        ? {
            yaw: rawX,
            pitch: rawY,
            roll: rollAngle(latest.beta!, latest.gamma!, angle) - roll,
            ...(now - measured < 70 ? acceleration : { forward: 0, up: 0, side: 0 }),
            seq: ++seq,
            landscape: Math.abs(angle % 180) === 90,
          }
        : undefined;
    ctx.emit("motion", {
      ...(pose ? { pose } : {}),
      x,
      y,
      spin: now - spinTime < 90 ? spin : 0,
      swing: force ? peak : 0,
      ...(sweep ? { sweep } : {}),
      ...(strokeAxis && flickOn && playing ? { flickMode: true } : {}),
      ...(stroke ? { locked: true } : {}),
      ...(rocking ? { pedal: unit(rawY / 9) } : {}),
    });
  }
  function calibrate(e: DeviceOrientationEvent) {
    angle = orientation();
    base = tilt(e.beta!, e.gamma!, angle);
    pointer = Number.isFinite(e.alpha) ? pointFrom(e.alpha!, e.beta!, e.gamma!, angle) : undefined;
    roll = rollAngle(e.beta!, e.gamma!, angle);
    x = y = spin = rawX = rawY = priorX = priorY = 0;
    aimTime = performance.now();
    last = -Infinity;
    show(0, 0);
  }
  function center() {
    if (lateral && base && !step) {
      x = 0;
      cancelStroke();
      send();
      return;
    }
    if (!sensors || !latest) {
      ctx.emit("move", { x: 0, y: 0 });
      return;
    }
    guide(lateral ? 5 : 1);
  }
  function aim(e: DeviceOrientationEvent) {
    if (e.beta == null || e.gamma == null || !Number.isFinite(e.beta + e.gamma)) return;
    const rot = orientation(),
      now = performance.now();
    latest = e;
    if (!base || angle !== rot) {
      clearTimeout(timer);
      calibrate(e);
      tools.hidden = false;
      screenReady = false;
      slideSign = 0;
      thumbOnly = false;
      guide(lateral ? 5 : 1);
      return;
    }
    const v = tilt(e.beta, e.gamma, rot);
    const projected =
      pointer && Number.isFinite(e.alpha) ? pointer(e.alpha!, e.beta, e.gamma) : undefined;
    if (pointer && !projected) return;
    rawX = projected?.x ?? v.x - base.x;
    rawY = projected?.y ?? verticalSign * (((v.y - base.y + 540) % 360) - 180);
    if (step) return;
    if (stroke) {
      const wasDipped = stroke.dipped;
      const hit = stroke.sample(now, rawX, rawY, rollAngle(e.beta, e.gamma, rot));
      if (stroke.dipped !== wasDipped) strokeUI();
      if (hit) {
        stroke = undefined;
        lastHit = now;
        peak = hit.power;
        spin = strokeAxis === "horizontal" ? hit.direction * 0.28 : hit.spin;
        spinTime = now;
        send(true, strokeAxis === "paddle" ? hit.direction : 0);
        peak = 0;
        feedback(true);
        action.textContent = "Released";
      }
      return;
    }
    // Keep calibrated angular tracking for the swing only. Turning or
    // pointing the phone never sets the lateral position.
    if (lateral) {
      if (tracked) send();
      return;
    }
    const dx = steering ? rollAngle(e.beta, e.gamma, rot) - roll : rawX;
    const dy = pitch ? rawY : 0;
    // Freeze the sight during the throwing motion. The release packet
    // carries the last aim before the wrist started to accelerate.
    if (holdAim && (pulse || now - lastHit < (strokeAxis ? 210 : 95))) return;
    priorX = x;
    priorY = y;
    const blend = 1 - Math.exp(-Math.max(0, now - aimTime) / 44);
    aimTime = now;
    x +=
      (response(dx, Math.max(steering ? 20 : 6, (steering ? 30 : width) * gain * spans[sensitivity])) -
        x) *
      blend;
    y += (response(dy, Math.max(4, height * gain * spans[sensitivity])) - y) * blend;
    send();
  }
  function swing(e: DeviceMotionEvent) {
    const now = performance.now();
    if (tracked && playing && base && latest && !step) {
      acceleration = handMotion(
        latest.beta!,
        latest.gamma!,
        angle,
        e.acceleration,
        e.accelerationIncludingGravity,
        slideSign,
      );
      measured = now;
      send();
    }
    if (lateral) {
      if (
        !base ||
        (step !== 5 && (step || !playing || thumbOnly)) ||
        actionHeld ||
        stroke ||
        stickId !== -1 ||
        now < blockedUntil ||
        (!step && now - lastHit < 300)
      ) {
        slide.reset();
        return;
      }
      const a = e.acceleration;
      const rotation = e.rotationRate;
      const rate = Math.hypot(rotation?.alpha || 0, rotation?.beta || 0, rotation?.gamma || 0);
      // Select the screen-right axis. The practice slide measures the
      // browser's sign convention. Never integrate gravity-inclusive data.
      const axis = angle % 180 === 0 ? a?.x : a?.y;
      if (axis == null || !Number.isFinite(axis)) {
        slide.reset();
        return;
      }
      const travel = slide.sample(e.timeStamp, axis, rate);
      if (!travel) return;
      if (step === 5) {
        practice += travel;
        show(Math.min(1, Math.abs(practice) / 0.035), 0);
        if (Math.abs(practice) >= 0.035) {
          slideSign = Math.sign(practice);
          guide(6);
        }
      } else {
        x = unit(x + (slideSign * travel) / (0.18 * spans[sensitivity]));
        send();
      }
      return;
    }
    const g = gesture(e.rotationRate);
    spin = g.spin;
    spinTime = now;
    if (g.swing < 0.1 && !pulse) armed = true;
    if (
      !step &&
      playing &&
      flickOn &&
      !strokeAxis &&
      !actionHeld &&
      now > blockedUntil &&
      armed &&
      g.swing > 0.48 &&
      now - lastHit > 260 &&
      stickId === -1 &&
      base
    ) {
      // Some browsers deliver orientation just before the rate sample.
      if (holdAim && now - aimTime < 24) {
        x = priorX;
        y = priorY;
      }
      peak = g.swing;
      armed = false;
      lastHit = now;
      pulse = window.setTimeout(() => {
        pulse = 0;
        send(true);
        peak = 0;
        feedback(true);
        stick.classList.add("fired");
        flash = window.setTimeout(() => stick.classList.remove("fired"), 140);
      }, 40);
    }
    if (pulse) peak = Math.max(peak, g.swing);
    // A pure twist may produce no change in the gravity vector.
    if (!stroke && now - aimTime > 32 && !pulse) send();
  }
  enable.onclick = async () => {
    if (sensors) {
      stop();
      return;
    }
    if (!window.isSecureContext) {
      stop("Motion needs HTTPS · Use touch");
      return;
    }
    const token = ++generation;
    enable.disabled = true;
    try {
      // Both requests must start synchronously in the same iOS user gesture.
      const request = (s: Sensor | undefined) => s?.requestPermission?.() ?? Promise.resolve("granted");
      const permissions = await Promise.all([
        request(window.DeviceOrientationEvent as Sensor),
        request(window.DeviceMotionEvent as Sensor),
      ]);
      if (signal.aborted || token !== generation) return;
      if (permissions.some((p) => p !== "granted")) {
        stop("Permission denied · Use touch");
        return;
      }
      sensors = new AbortController();
      enable.disabled = false;
      enable.textContent = "Use touch";
      status.textContent = "Hold still to center";
      window.addEventListener("deviceorientation", aim, { signal: sensors.signal });
      window.addEventListener("devicemotion", swing, { signal: sensors.signal });
      timer = window.setTimeout(() => stop("No motion data · Use touch"), 3000);
    } catch {
      if (!signal.aborted && generation === token) stop("Motion unavailable · Use touch");
    }
  };
  find(".oc-center").onclick = center;
  function drag(e: PointerEvent) {
    if (stickId !== e.pointerId) return;
    const { dx, dy } = localStickDelta(e, stick);
    const u = unit(dx * 1.3),
      v = unit(dy * 1.3);
    if (lateral && base && playing) {
      x = u;
      y = 0;
      show(x, 0);
      ctx.emit("motion", { x, y, spin: 0, swing: 0, flickMode: flickOn });
      return;
    }
    show(u, v);
    ctx.emit("move", { x: u, y: v });
  }
  stick.onpointerdown = (e) => {
    if (step || stickId !== -1) return;
    cancelStroke();
    stickId = e.pointerId;
    stick.setPointerCapture(stickId);
    drag(e);
  };
  stick.onpointermove = drag;
  stick.onlostpointercapture = (e) => {
    if (stickId === e.pointerId) {
      stickId = -1;
      if (lateral && base && playing) {
        send();
        return;
      }
      show(0, 0);
      ctx.emit("move", { x: 0, y: 0 });
    }
  };
  const releases: (() => void)[] = [];
  for (const el of root.querySelectorAll<HTMLButtonElement>("[data-key]")) {
    const button = el.dataset.key as "a" | "b" | "y";
    let id = -1,
      shotStarted = false,
      gesturePress = false;
    el.onpointerdown = (e) => {
      if (id !== -1) return;
      if (button === "a") {
        actionHeld = true;
        cancelStroke();
      }
      shotStarted = playing;
      id = e.pointerId;
      el.setPointerCapture(id);
      el.classList.add("held");
      if (button === "a" && playing && base && !step && strokeAxis && flickOn && stickId === -1) {
        gesturePress = true;
        stroke = new ShortFlick(strokeAxis);
        stroke.sample(
          performance.now(),
          rawX,
          rawY,
          latest ? rollAngle(latest.beta!, latest.gamma!, angle) : roll,
        );
        strokeUI();
        last = -Infinity;
        send();
        return;
      }
      if (playing && trigger && button === "a" && !releaseShot) feedback(true);
      ctx.emit("buttonDown", { button });
    };
    const release = (cancelled = false) => {
      if (id !== -1) {
        if (button === "a") {
          actionHeld = false;
          cancelStroke();
        }
        id = -1;
        el.classList.remove("held");
        if (gesturePress) {
          gesturePress = false;
          last = -Infinity;
          send();
          return;
        }
        if (!cancelled && playing && trigger && button === "a" && releaseShot && shotStarted)
          feedback(true);
        ctx.emit("buttonUp", cancelled ? { button, cancelled: true } : { button });
      }
    };
    el.onpointerup = (e) => {
      if (id === e.pointerId) release();
    };
    el.onpointercancel = el.onlostpointercapture = (e) => {
      if (id === e.pointerId) release(true);
    };
    releases.push(() => release(true));
  }
  const reset = () => {
    stickId = -1;
    releases.forEach((fn) => fn());
    stop();
  };
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) reset();
    },
    { signal },
  );
  return () => {
    clearTimeout(feedbackTimer);
    unsubscribe?.();
    reset();
    guard.abort();
    lifecycle.abort();
    root.replaceChildren();
  };
}
