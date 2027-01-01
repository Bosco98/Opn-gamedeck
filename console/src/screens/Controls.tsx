import type { GameEntry } from "../registry";

const controls: Record<string, string[]> = {
  splotch: [
    "WASD moves. Aim with the mouse. Use 1\u20134 for elements, Space to dash and C to clear.",
    "Use triggers to attack, face buttons to mix and RB to dash. On the phone, tap Select then a face button to mix.",
    "Left click for light and right click for heavy.",
  ],
  fjordrush: [
    "A and D carve. W tucks, S brakes and Space jumps. Player two uses arrows and Enter.",
    "Steer with the stick. Push up to tuck or down to brake. A jumps.",
    "Left click for jump.",
  ],
  nightshift: [
    "WASD moves. J, K, L and I control shoot / steal, pass / switch, sprint, trick. P pauses. Player two uses arrows and 1\u20134.",
    "Use the stick to move. A, B, X and Y control shoot / steal, pass / switch, sprint, trick. Start pauses.",
    "Left click for shoot / steal and right click for pass / switch.",
  ],
  goldengoal: [
    "WASD to move. J to shoot or tackle, K to pass or switch, L to sprint and I to step over. P pauses. Player two uses arrows and 1–4.",
    "Move with the stick. Hold A and release in green to shoot. Tap A to tackle. B passes or switches, X sprints and Y steps over.",
    "Move the mouse to steer. Left click to shoot or tackle. Right click to pass or switch.",
  ],
  rally: [
    "WASD moves. J, K, L and I control gas, drift, gadget, brake. P pauses. Player two uses arrows and 1\u20134.",
    "Use the stick to move. A, B, X and Y control gas, drift, gadget, brake. Start pauses.",
    "Left click for gas and right click for drift.",
  ],
  timber: [
    "WASD moves. J, K, L and I control pedal, jump, spin, brake. P pauses. Player two uses arrows and 1\u20134.",
    "Use the stick to move. A, B, X and Y control pedal, jump, spin, brake. Start pauses.",
    "Left click for pedal and right click for jump.",
  ],
  terrace: [
    "WASD moves. J, K, L and I control push, ollie, kickflip, grind. P pauses. Player two uses arrows and 1\u20134.",
    "Use the stick to move. A, B, X and Y control push, ollie, kickflip, grind. Start pauses.",
    "Left click for push and right click for ollie.",
  ],
  pass: [
    "WASD moves. J, K, L and I control pedal, jump, tuck, brake. P pauses. Player two uses arrows and 1\u20134.",
    "Use the stick to move. A, B, X and Y control pedal, jump, tuck, brake. Start pauses.",
    "Left click for pedal and right click for jump.",
  ],
  aurelia: [
    "WASD moves. Hold Space to glide. Use Q and E to turn and Tab for the map.",
    "Move with the stick. A jumps or glides. Hold B to sprint. X and Y turn.",
    "Drag with the right button to look. In Mouse mode, left jumps and right sprints.",
  ],
  gforce: [
    "Arrows steer, accelerate and brake. Shift boosts after lap one. Press P to pause.",
    "Use the stick to steer. A accelerates, B boosts, X brakes and Y spins. Use two pads for VS.",
    "Turn Mouse on to steer. Left accelerates and right boosts.",
  ],
  rolling: [
    "Use arrows to steer. Z accelerates and X brakes. Press Esc to pause.",
    "Steer with the left stick. Use the triggers for gas and brake. A second pad can join split screen.",
    "Turn Mouse on to steer. Left accelerates and right brakes.",
  ],
  breakwater: [
    "WASD or arrows to aim. Space and Shift control A and B. P pauses. Y returns to the event list.",
    "Use the stick or D-pad to aim, A / × and B / ○ for actions. Start pauses. Y / △ opens events.",
    "Move to aim, left click for A and right click for B. Click an event to select it.",
  ],
  platformer: [
    "← → move · Space jump · J strike · Shift dash · E shield / flare · P pause",
    "Left stick to move. A / × jumps, B / ○ dashes, Y / △ strikes, X / □ shields or fires a flare. Start pauses.",
    "Move to either side to walk. Left click to jump, right click to dash, middle click for the shield or flare. Scroll to strike.",
  ],
  racing: [
    "Arrows steer and control pedals · Space auto/manual · X drift · Q / E shift · P pause",
    "Left stick to steer. RT / R2 accelerates and LT / L2 brakes. A / × switches auto/manual, B / ○ drifts. Use the bumpers to shift. Start pauses.",
    "Move to steer. Hold left for gas, right for brake, both to drift. Middle click switches auto/manual. Scroll to shift.",
  ],
  fighter: [
    "WASD move · J punch · K kick · U guard · I skill · M moves",
    "Left stick or D-pad to move. A / × punches, B / ○ kicks, X / □ guards, Y / △ uses a skill. Start opens the moves.",
    "Move to walk, jump or duck. Left click to punch, right click to kick. Hold middle to guard. Scroll for a skill.",
  ],
};

export function Controls({ game }: { game: GameEntry }) {
  const rows = controls[game.id];
  if (!rows) return null;
  return (
    <dialog id="devices" aria-labelledby="devices-title">
      <form method="dialog">
        <button className="back">Close</button>
      </form>
      <h2 id="devices-title">{game.title}</h2>
      <p>
        Press Enter or A / × to play. Use Select or the Library button to
        return.
      </p>
      {rows.map((text, i) => (
        <section key={text}>
          <h3>{["Keyboard", "Gamepad", "Mouse"][i]}</h3>
          <p>
            {i === 2 ? "Select Mouse in the game. " : ""}
            {text}
          </p>
        </section>
      ))}
      <section>
        <h3>Phone</h3>
        <p>
          Choose Connect phone in the library and scan the QR code. Hold Home on
          the lead phone to return.{" "}
          {game.id === "breakwater" &&
            "Tap Enable motion and hold still to center. Keep a firm grip and use small wrist movements."}
        </p>
      </section>
    </dialog>
  );
}
