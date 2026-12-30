// The browser maps PlayStation, Xbox and most USB controllers to these positions.
type MenuAction = "left" | "right" | "confirm" | "back" | "home" | "help";
const neutral = { x: 0, y: 0, buttons: [] as number[] };

function sample(pad: Gamepad) {
  const buttons = Array.from(pad.buttons, (b) => (b.pressed ? b.value || 1 : b.value));
  const axis = (index: number, minus: number, plus: number) => {
    const dpad = Number(!!buttons[plus]) - Number(!!buttons[minus]);
    const value = pad.axes[index] || 0;
    return dpad || (Math.abs(value) < 0.19 ? 0 : Math.round(value * 100) / 100);
  };
  return { x: axis(0, 14, 15), y: axis(1, 12, 13), buttons };
}

export function monitorPads(menu: (action: MenuAction) => void, stage: () => HTMLIFrameElement | null) {
  const previous = new Map<number, typeof neutral>();
  let frame = 0;
  function poll() {
    frame = requestAnimationFrame(poll);
    let pads;
    try {
      pads = navigator.getGamepads?.();
    } catch {
      return;
    }
    if (!pads) return;
    const iframe = stage();
    const active = new Set<number>();
    for (const pad of pads) {
      if (!pad?.connected || document.hidden) continue;
      active.add(pad.index);
      const last = previous.get(pad.index) ?? neutral;
      const now = sample(pad);
      previous.set(pad.index, now);
      const pressed = (i: number) => now.buttons[i] > 0.5 && !(last.buttons[i] > 0.5);
      if (iframe) {
        if (pressed(8)) menu("home");
        else if (
          iframe === stage() &&
          iframe.dataset.ready === "true" &&
          (last.x !== now.x ||
            last.y !== now.y ||
            now.buttons.some((v, i) => v !== (last.buttons[i] || 0)))
        ) {
          iframe.contentWindow?.dispatchEvent(
            new CustomEvent("deck-pad", { detail: { index: pad.index, now, last } }),
          );
        }
      } else if (!stage()) {
        if (now.x < -0.52 && last.x >= -0.52) menu("left");
        else if (now.x > 0.52 && last.x <= 0.52) menu("right");
        else if (pressed(0) || pressed(9)) menu("confirm");
        else if (pressed(1)) menu("back");
        else if (pressed(3)) menu("help");
      }
    }
    for (const index of previous.keys()) {
      if (active.has(index)) continue;
      if (iframe?.dataset.ready === "true")
        iframe.contentWindow?.dispatchEvent(
          new CustomEvent("deck-pad", {
            detail: { index, now: neutral, last: previous.get(index), left: true },
          }),
        );
      previous.delete(index);
    }
  }
  poll();
  return () => cancelAnimationFrame(frame);
}
