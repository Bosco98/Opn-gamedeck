import type { ControllerProfile, RenderContext } from "./profile";
import { localStickDelta, syntheticRotation } from "../ui/landscape";
import { installTouchGuards } from "./touch-guards";

export type MotionEvents = {
  move: { x: number; y: number };
  motion: { x: number; y: number; spin: number; swing: number };
  buttonDown: { button: "a" | "b" | "y" };
  buttonUp: { button: "a" | "b" | "y" };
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
.oc-motion .oc-center{margin:.25em;font-size:.84em}
</style><div class="oc-motion">
<div class="oc-stick" aria-label="Aim"><i></i></div>
<div class="oc-middle"><b>MOTION</b><small role="status">Aim with the stick</small>
<button class="oc-enable">Enable motion</button><br><button class="oc-center">Center</button><button data-key="y">Events</button><small>Small wrist turns only. Hold your phone securely.</small></div>
<div><button class="oc-strike" data-key="a">A</button><button data-key="b">B</button></div></div>`;
  const find = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const status = find("[role=status]"),
    stick = find(".oc-stick"),
    dot = find(".oc-stick i"),
    enable = find<HTMLButtonElement>(".oc-enable");
  const unsubscribe = ctx.onMessage?.((type, payload) => {
    if (type !== "motion:labels" || !payload || typeof payload !== "object") return;
    const labels = payload as Record<string, unknown>;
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
  });
  const guard = new AbortController();
  installTouchGuards(stick, guard.signal);
  let sensors: AbortController | undefined,
    timer = 0,
    pulse = 0,
    generation = 0,
    stickId = -1;
  let base: { x: number; y: number } | undefined,
    angle = 0,
    x = 0,
    y = 0,
    spin = 0,
    peak = 0,
    last = -Infinity,
    armed = true,
    lastHit = -Infinity;
  function show(dx: number, dy: number) {
    dot.style.left = 50 + dx * 35 + "%";
    dot.style.top = 50 + dy * 35 + "%";
  }
  function stop(message = "Aim with the stick") {
    generation++;
    sensors?.abort();
    sensors = undefined;
    clearTimeout(timer);
    clearTimeout(pulse);
    pulse = 0;
    base = undefined;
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
  function send() {
    const now = performance.now();
    if (!base || stickId !== -1 || now - last < 32) return;
    last = now;
    show(x, y);
    ctx.emit("motion", { x, y, spin, swing: pulse ? 0 : peak });
    if (!pulse) peak = 0;
  }
  function aim(e: DeviceOrientationEvent) {
    if (e.beta == null || e.gamma == null || !Number.isFinite(e.beta + e.gamma)) return;
    const rad = Math.PI / 180;
    const rot = orientation();
    const v = rotateAxes(Math.sin(e.gamma * rad) * Math.cos(e.beta * rad), Math.sin(e.beta * rad), rot);
    if (!base || angle !== rot) {
      clearTimeout(timer);
      base = v;
      angle = rot;
      x = y = 0;
      peak = 0;
      status.textContent = "Motion on · Tilt to aim";
    }
    const smooth = (old: number, value: number) =>
      old * 0.52 + 0.48 * unit(Math.abs(value) < 0.023 ? 0 : value * 2.6);
    x = smooth(x, v.x - base.x);
    y = smooth(y, v.y - base.y);
    send();
  }
  function swing(e: DeviceMotionEvent) {
    const g = gesture(e.rotationRate);
    spin = g.spin;
    if (g.swing < 0.1) armed = true;
    if (armed && g.swing > 0.25 && performance.now() - lastHit > 260 && stickId === -1 && base) {
      peak = g.swing;
      armed = false;
      lastHit = performance.now();
      // Sample the first part of the stroke, not just its threshold crossing.
      pulse = window.setTimeout(() => {
        pulse = 0;
        last = -Infinity;
        send();
        peak = 0;
      }, 56);
    }
    if (peak) peak = Math.max(peak, g.swing);
    send();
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
  find(".oc-center").onclick = () => {
    base = undefined;
    peak = 0;
    show(0, 0);
    ctx.emit("move", { x: 0, y: 0 });
  };
  function drag(e: PointerEvent) {
    if (stickId !== e.pointerId) return;
    const { dx, dy } = localStickDelta(e, stick);
    const u = unit(dx * 1.3),
      v = unit(dy * 1.3);
    show(u, v);
    ctx.emit("move", { x: u, y: v });
  }
  stick.onpointerdown = (e) => {
    if (stickId !== -1) return;
    stickId = e.pointerId;
    stick.setPointerCapture(stickId);
    drag(e);
  };
  stick.onpointermove = drag;
  stick.onlostpointercapture = (e) => {
    if (stickId === e.pointerId) {
      stickId = -1;
      show(0, 0);
      ctx.emit("move", { x: 0, y: 0 });
    }
  };
  const releases: (() => void)[] = [];
  for (const el of root.querySelectorAll<HTMLButtonElement>("[data-key]")) {
    const button = el.dataset.key as "a" | "b" | "y";
    let id = -1;
    el.onpointerdown = (e) => {
      if (id !== -1) return;
      id = e.pointerId;
      el.setPointerCapture(id);
      el.classList.add("held");
      ctx.emit("buttonDown", { button });
    };
    const release = () => {
      if (id !== -1) {
        id = -1;
        el.classList.remove("held");
        ctx.emit("buttonUp", { button });
      }
    };
    el.onlostpointercapture = (e) => {
      if (id === e.pointerId) release();
    };
    releases.push(release);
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
    unsubscribe?.();
    reset();
    guard.abort();
    lifecycle.abort();
    root.replaceChildren();
  };
}
