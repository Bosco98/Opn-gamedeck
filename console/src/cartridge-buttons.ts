/// <reference types="vite/client" />
export const cartridgeButtons: Record<string, Record<string, string>> = {
  splotch: { a: "Light", b: "Heavy", x: "Dash", y: "Clear" },
  fjordrush: { a: "Jump" },
  nightshift: {
    a: "Shoot / Steal",
    b: "Pass / Switch",
    x: "Sprint",
    y: "Trick",
  },
  goldengoal: {
    a: "Shoot / Tackle",
    b: "Pass / Switch",
    x: "Sprint",
    y: "Step over",
  },
  rally: { a: "Gas", b: "Drift", x: "Gadget / Bank", y: "Brake" },
  timber: { a: "Pedal", b: "Jump", x: "Flip", y: "Brake" },
  terrace: { a: "Push", b: "Ollie", x: "Slide / Flip", y: "Trick / Surge" },
  pass: { a: "Pedal", b: "Jump", x: "Tuck", y: "Brake" },
};

// New cartridges keep phone labels beside the game.
const manifests = import.meta.glob<{
  id: string;
  buttons: Record<string, string>;
}>("../../games/*/cartridge.json", { eager: true, import: "default" });
for (const game of Object.values(manifests))
  cartridgeButtons[game.id] = game.buttons;
