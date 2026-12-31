// Translate Classic inputs to the host's control names. The host applies
// these through its own input handler, without replacing its update loop.
const arrows = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
const wasd = ["KeyA", "KeyD", "KeyW", "KeyS"];
const menu = [...arrows, "Enter", "Escape", null, null, "Enter", "Escape"];
const layouts = {
  aurelia: [[...wasd, "Space", "ShiftLeft", "KeyQ", "KeyE", "Escape", "Tab"]],
  fjordrush: [
    [...wasd, "Space", null, null, null, "Escape"],
    [...arrows, "Enter", null, null, null, "Escape"],
  ],
  rolling: [[...arrows.slice(0, 2), null, null, "KeyZ", "KeyX", "KeyA", "KeyS", "Escape", "KeyC"]],
  gforce: [
    [...arrows.slice(0, 2), "KeyW", "KeyS", "Space", "ShiftLeft", "ArrowDown", "KeyG", "KeyP", "KeyV"],
  ],
  splotch: Array.from({ length: 4 }, () => [
    ...wasd,
    "MouseLeft",
    "MouseRight",
    "Space",
    "KeyC",
    "Escape",
  ]),
};
const elements = ["Digit4", "Digit2", "Digit1", "Digit3"];

export function controls(title, emit) {
  if (!Object.hasOwn(layouts, title)) throw new Error("Unknown title");
  const seats = layouts[title].map(() => ({ held: new Map(), mix: false }));
  let inMenu = true;
  function set(i, source, action) {
    const held = seats[i].held;
    const previous = held.get(source);
    if (previous === action) return;
    held.delete(source);
    if (previous && ![...held.values()].includes(previous)) emit(i, previous, false);
    if (action) {
      const first = ![...held.values()].includes(action);
      held.set(source, action);
      if (first) emit(i, action, true);
    }
  }
  function release(i) {
    const seat = seats[i];
    if (!seat) return;
    for (const source of [...seat.held.keys()]) set(i, source, null);
    seat.mix = false;
  }
  function reset() {
    seats.forEach((_, i) => release(i));
  }
  function onInput(i, event, data = {}) {
    if (!Number.isInteger(i) || !seats[i]) return;
    const seat = seats[i],
      map = inMenu ? menu : layouts[title][i];
    if (event === "slide" && title === "gforce" && !inMenu && ["left", "right"].includes(data.side)) {
      set(i, data.side, data.down ? (data.side === "left" ? "KeyQ" : "KeyE") : null);
    } else if (event === "move") {
      const { x, y } = data;
      [x < -0.35, x > 0.35, y < -0.35, y > 0.35].forEach((down, j) => set(i, j, down ? map[j] : null));
    } else if (event === "buttonDown" || event === "buttonUp") {
      const j = ["a", "b", "x", "y"].indexOf(data.button);
      if (j < 0) return;
      const down = event === "buttonDown";
      if (down && seat.held.has(j + 4)) return;
      set(i, j + 4, down ? (seat.mix ? elements[j] : map[j + 4]) : null);
      if (down) seat.mix = false;
    } else if (event === "start" || event === "select") {
      if (event === "select" && !inMenu && title === "splotch") {
        seat.mix = !seat.mix;
        return;
      }
      set(i, event, map[event === "start" ? 8 : 9]);
      set(i, event, null);
    }
  }
  return {
    profile: "classic",
    maxPlayers: seats.length,
    onInput,
    onLeave: release,
    reset,
    setMenu(value) {
      if (value !== inMenu) {
        reset();
        inMenu = value;
      }
    },
  };
}
