// Local devices use the same input vocabulary as the phone. No room or
// network connection is needed for a local player.
export function localControls(game, { onInput, onJoin, onLeave }, playing) {
  const race = game === "racing",
    fight = game === "fighter";
  const pads = new Map();
  const phones = new Set();
  const send = (slot, event, data = {}) => onInput(slot, event, data);
  function button(slot, button, down) {
    send(slot, down ? "buttonDown" : "buttonUp", { button });
  }
  function release(slot) {
    send(slot, "move", { x: 0, y: 0 });
    for (const buttonName of "abxy") button(slot, buttonName, false);
    if (race) {
      send(slot, "tilt", { value: 0 });
      for (const side of ["left", "right"])
        send(slot, "trigger", { side, value: 0 });
    }
  }
  window.addEventListener(
    "deck-pad",
    ({ detail: { index, now, last, left } }) => {
      // These games poll native pads, including the second split-screen seat.
      if (game === "rolling" || game === "gforce" || game === "splotch") return;
      let slot = pads.get(index);
      if (left) {
        if (slot === undefined) return;
        pads.delete(index);
        release(slot);
        onLeave?.(slot);
        return;
      }
      const down = (i) => now.buttons[i] > 0.5;
      const changed = (i) => down(i) !== last.buttons[i] > 0.5;
      const hit = (i) => down(i) && changed(i);
      if (slot === undefined) {
        if (
          !now.x &&
          !now.y &&
          !now.buttons.some((v, i) => v > 0.2 && v !== last.buttons[i])
        )
          return;
        slot = [0, 1].find(
          (i) => !phones.has(i) && ![...pads.values()].includes(i),
        );
        if (slot === undefined) return;
        pads.set(index, slot);
        onJoin?.(slot, "Pad " + (slot + 1));
      }
      if (race) {
        if (now.x !== last.x) {
          send(slot, "tilt", { value: now.x });
          if (!playing() && Math.abs(now.x) > 0.55 && Math.abs(last.x) <= 0.55)
            send(slot, "mode", { direction: Math.sign(now.x) });
        }
        for (const [i, side] of [
          [6, "left"],
          [7, "right"],
        ]) {
          if (now.buttons[i] !== last.buttons[i])
            send(slot, "trigger", { side, value: now.buttons[i] || 0 });
        }
        if (hit(4) || hit(5))
          send(slot, "shift", { direction: hit(5) ? 1 : -1 });
      } else if (now.x !== last.x || now.y !== last.y)
        send(slot, "move", { x: now.x, y: now.y });
      for (const [i, name] of [..."abxy"].entries()) {
        if (changed(i)) button(slot, name, down(i));
      }
      if (hit(9)) {
        if (game === "platformer" && playing()) send(slot, "pause");
        else if (fight && playing()) send(slot, "guide");
        else if (race && !playing()) button(slot, "a", true);
        else send(slot, "start");
      }
    },
  );
  // Mouse mode is opt-in so pointer movement never steers a keyboard player.
  let mouse = false;
  const held = new Set();
  function pointerButton(i, down) {
    if (race && i !== 1) {
      const gas = held.has(0),
        brake = held.has(2);
      send(0, "trigger", { side: "right", value: Number(gas) });
      send(0, "trigger", { side: "left", value: Number(brake && !gas) });
      button(0, "b", gas && brake);
    } else button(0, race ? "a" : ["a", "x", "b"][i], down);
  }
  function stopMouse() {
    for (const i of held) {
      held.delete(i);
      pointerButton(i, false);
    }
    if (mouse)
      send(0, race ? "tilt" : "move", race ? { value: 0 } : { x: 0, y: 0 });
  }
  window.addEventListener("deck-mouse", ({ detail }) => {
    stopMouse();
    mouse = detail;
  });
  window.addEventListener("blur", stopMouse);
  document.addEventListener("mouseleave", stopMouse);
  document.addEventListener("mousemove", (e) => {
    if (!mouse || !playing()) return;
    const axis = (v) =>
      Math.abs(v) < 0.16 ? 0 : Math.max(-1, Math.min(1, v * 1.5));
    const x = axis((e.clientX / innerWidth) * 2 - 1);
    if (race) send(0, "tilt", { value: x });
    else
      send(0, "move", {
        x,
        y:
          fight ||
          [
            "aurelia",
            "breakwater",
            "fjordrush",
            "nightshift",
            "goldengoal",
            "splotch",
          ].includes(game)
            ? axis((e.clientY / innerHeight) * 2 - 1)
            : 0,
      });
  });
  document.addEventListener("mousedown", (e) => {
    if (!mouse || !playing() || e.button > 2 || e.target.closest("button,a"))
      return;
    e.preventDefault();
    held.add(e.button);
    pointerButton(e.button, true);
  });
  window.addEventListener("mouseup", (e) => {
    if (held.delete(e.button)) pointerButton(e.button, false);
  });
  document.addEventListener("contextmenu", (e) => {
    if (mouse && playing()) e.preventDefault();
  });
  document.addEventListener(
    "wheel",
    (e) => {
      if (!mouse || !playing() || !e.deltaY) return;
      e.preventDefault();
      if (race) send(0, "shift", { direction: e.deltaY < 0 ? 1 : -1 });
      else if (fight || game === "platformer") {
        button(0, "y", true);
        button(0, "y", false);
      }
    },
    { passive: false },
  );
  window.addEventListener("deck-action", ({ detail }) => {
    if (detail === "pause") send(0, fight ? "guide" : race ? "start" : "pause");
    else button(0, detail.button, detail.down);
  });
  return {
    phoneJoin(i) {
      for (const [index, slot] of pads)
        if (slot === i) {
          release(slot);
          pads.delete(index);
        }
      phones.add(i);
    },
    phoneLeave(i) {
      phones.delete(i);
    },
  };
}
