import { connect } from "../runtime.js";
import { controls } from "./controls.js";

const game = document.documentElement.dataset.cartridge;
if (game) install(game);
function install(game) {
  const island = game === "aurelia";
  // The native menu consumes Escape. Keep it inside the game.
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.code === "Escape") e.preventDefault();
    },
    true,
  );
  const screen = () => window.deckScreen?.() || "loading";
  function key(i, code, down) {
    if (game === "splotch") {
      if (i > 0) return window.deckPad?.(i, code, down);
      if (code.startsWith("Mouse")) return window.deckKey?.(code, down);
    }
    if (
      game === "rolling" &&
      code === "Escape" &&
      down &&
      document.querySelector(".pit-menu[open]")
    ) {
      document
        .querySelector(".pit-menu[open]")
        .dispatchEvent(new Event("cancel", { cancelable: true }));
      return;
    }
    if (game === "rolling" && screen() === "play") {
      const bind = window.deckLayout();
      const mapped = {
        KeyZ: bind.gas,
        KeyX: bind.brake,
        ArrowLeft: bind.left,
        ArrowRight: bind.right,
        KeyA: bind.down[0],
        KeyS: bind.up[0],
        KeyC: bind.camera,
      };
      code = mapped[code] || code;
    }
    const target = document.body;
    target.dispatchEvent(
      new KeyboardEvent(down ? "keydown" : "keyup", {
        code,
        key:
          code === "Space"
            ? " "
            : code.startsWith("Key")
              ? code.slice(-1).toLowerCase()
              : code,
        bubbles: true,
        cancelable: true,
      }),
    );
  }
  const tap = (code) => {
    key(0, code, true);
    key(0, code, false);
  };
  const map = controls(game, key);
  const playing = () => screen() === "play";
  const pause = () => tap(game === "gforce" ? "KeyP" : "Escape");
  const action = (name, id) => [
    name,
    () => document.getElementById(id)?.click(),
  ];
  function menu(i) {
    const state = screen();
    if (state === "play") return null;
    if (state === "loading")
      return { title: "Loading", actions: [["Please wait", () => {}]] };
    if (game === "splotch") {
      if (i > 0)
        return {
          title: "Player " + (i + 1),
          actions: ["Enter", "ArrowLeft", "ArrowRight", "Escape"].map(
            (code, j) => [
              ["Join / Ready", "Left", "Right", "Back"][j],
              () => {
                key(i, code, true);
                setTimeout(() => key(i, code, false), 100);
              },
            ],
          ),
        };
      return window.deckMenu?.() || null;
    }
    if (game === "fjordrush")
      return {
        title: state === "pause" ? "Paused" : "Fjordrush",
        actions: Array.from(document.querySelectorAll("main button"), (b) =>
          action(b.textContent, b.id),
        ),
      };
    if (island) {
      if (state === "title")
        return {
          title: "Aurelia",
          actions: [
            action("Begin journey", "begin"),
            action("How to play", "how"),
          ],
        };
      if (state === "pauseMenu")
        return {
          title: "Paused",
          actions: [
            action("Resume", "resume"),
            [
              "Face shard",
              () => {
                document.getElementById("resume").click();
                tap("KeyG");
              },
            ],
            [
              "Island map",
              () => {
                document.getElementById("resume").click();
                tap("Tab");
              },
            ],
            action("Return to hill", "toHill"),
            action("Title screen", "home"),
          ],
        };
      return {
        title: "Aurelia",
        actions: [
          ["Continue", () => tap("Enter")],
          ["Back", () => tap("Escape")],
        ],
      };
    }
    const labels = { title: "Start", pause: "Resume" };
    return {
      title: game === "rolling" ? "Circuit Series" : "G-Force X",
      actions:
        state === "title" || state === "pause"
          ? [
              [
                labels[state],
                () => (state === "pause" ? pause() : tap("Enter")),
              ],
            ]
          : [
              ["Confirm", () => tap("Enter")],
              ...["Left", "Right", "Up", "Down"].map((dir) => [
                dir,
                () => tap("Arrow" + dir),
              ]),
              ["Back", () => tap("Escape")],
            ],
    };
  }
  connect({
    game,
    profile: "classic",
    maxPlayers: map.maxPlayers,
    playing,
    menu,
    pause,
    onLeave: map.onLeave,
    onInput(i, event, data) {
      if (i >= map.maxPlayers) return;
      map.setMenu(!playing());
      if (event === "pause") return pause();
      map.onInput(i, event, data);
    },
  });
  window.addEventListener("blur", map.reset);
  const link = document.createElement("a");
  link.textContent = "OpenDeck  /  Source & credits";
  link.href = "./credits.html";
  link.target = "_blank";
  link.rel = "noopener";
  link.style.cssText =
    "position:fixed;top:8px;left:10px;z-index:99999;color:white;background:#0a1524bc;padding:5px 9px;border-radius:6px;font:12px system-ui;text-decoration:none";
  document.body.append(link);
  function sync() {
    map.setMenu(!playing());
    link.hidden = !["title", "home"].includes(screen());
    requestAnimationFrame(sync);
  }
  sync();
}
