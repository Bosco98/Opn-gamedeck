// Extra phones share the native couch picker with physical gamepads.
// Latch even a short tap until the next renderer poll.
const phones = new Map<
  number,
  { held: Set<string>; edges: Set<string>; aim: number[] }
>();
window.deckPad = (seat: number, code: string, down: boolean) => {
  if (seat < 1 || seat > 3) return;
  let pad = phones.get(seat);
  if (!pad) {
    if (!down) return;
    pad = { held: new Set(), edges: new Set(), aim: [0, 0] };
    phones.set(seat, pad);
  }
  if (down) {
    pad.held.add(code);
    pad.edges.add(code);
  } else pad.held.delete(code);
};
function pollPhones(pads: Map<number, Pad>) {
  for (const [seat, pad] of phones) {
    const held = (code: string) => pad.held.has(code) || pad.edges.has(code);
    const x = +held("KeyD") - +held("KeyA"),
      z = +held("KeyS") - +held("KeyW");
    if (x || z) pad.aim = [x, z];
    const keys = [
      "Digit4",
      "Digit2",
      "Digit1",
      "Digit3",
      "KeyC",
      "Space",
      "MouseLeft",
      "MouseRight",
      "",
      "Escape",
      "",
      "",
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
    ];
    if (window.deckScreen?.() !== "play") {
      keys[0] = "Enter";
      keys[1] = "Escape";
      keys[9] = "";
    }
    const index = seat + 8;
    pads.set(index, {
      index,
      id: "OpenDeck " + (seat + 1),
      connected: true,
      mapping: "standard",
      axes: [x, z, ...pad.aim],
      buttons: keys.map((k) => ({
        pressed: held(k),
        touched: held(k),
        value: +held(k),
      })),
    });
    pad.edges.clear();
  }
}
