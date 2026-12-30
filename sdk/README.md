# @bosco98/opencontrol-sdk

Turn any phone into a programmable controller for your web app.

You think about **players, controller events, profiles, and capabilities**.
The SDK owns WebRTC, sockets, reconnection, player IDs, and room management —
you never see them.

## Install

```bash
npm install @bosco98/opencontrol-sdk     # ESM + full TypeScript types
```

or, with no build step at all:

```html
<script src="opencontrol.js"></script>  <!-- exposes window.OpenControl -->
```

Both builds come out of `npm run build` (`dist/index.js` + `dist/opencontrol.js`).

## Host (the big screen)

```ts
import { OpenControl } from "@bosco98/opencontrol-sdk";

const session = await OpenControl.host({ controller: "classic" });

// Point phones at your controller page
showQr(session.getJoinUrl(`${location.origin}/controller.html`));
console.log(session.code); // e.g. "GKPW"

session.on("join", (player) => {
  player.on("move", ({ x, y }) => {/* d-pad */});
  player.on("buttonDown", ({ button }) => {/* "a" | "b" | "x" | "y" */});
  player.on("start", () => togglePause());

  player.vibrate(200);               // host → controller feedback
  player.send("theme", { hue: 120 }); // custom host → controller message
});

session.on("disconnect", (player) => {/* slot held for 60s */});
session.on("reconnect", (player) => {/* they're back */});
session.on("leave", (player) => {/* slot released */});
```

### `host(options)`

| option | default | |
|---|---|---|
| `controller` | — | Profile id all controllers must use (`"classic"`) |
| `maxPlayers` | `8` | Join attempts beyond this are rejected |
| `reconnectWindowMs` | `60000` | How long a dropped player's slot is held |
| `adapter` | PeerJS | Any `NetworkAdapter` implementation |
| `roomCode` | auto | Force a code (dev/testing) |

## Controller (the phone)

```ts
const session = await OpenControl.join({
  room: new URLSearchParams(location.search).get("room"),
  controller: "classic",
  mount: document.getElementById("root"), // renders the built-in touch UI
});

session.on("message", ({ type, data }) => {/* custom host messages */});
session.on("close", ({ reason }) => {/* "left" | "session-ended" | "lost" */});
```

Omit `mount` to build your own UI and call `session.sendInput(event, data)`
directly. Reconnection is automatic (including across page reloads, via a
resume token in `sessionStorage`).

The built-in UIs are **landscape-only**: if the phone is held — or
rotation-locked — in portrait, the UI is rotated 90° so it always renders
landscape across the longer screen edge (plus a best-effort native
`screen.orientation.lock` where the browser allows it). Pass
`landscape: false` to opt out; custom UIs can reuse the same behavior via the
exported `installLandscapeLock(mount)`.

## Controller profiles

A profile is a **versioned event contract** + a built-in touch UI. Games depend
only on the contract; the UI can evolve without breaking anything.

**`classic` v1** — D-pad, A/B/X/Y, Start/Select:

| event | payload |
|---|---|
| `move` | `{ x: -1\|0\|1, y: -1\|0\|1 }` (y = −1 is up; fires on change) |
| `buttonDown` / `buttonUp` | `{ button: "a"\|"b"\|"x"\|"y" }` |
| `start` / `select` | `{}` |

**`arcade` v1** — analog joystick, A/B, left/right triggers:

| event | payload |
|---|---|
| `joystick` | `{ x: -1..1, y: -1..1 }` (analog; fires on change) |
| `buttonDown` / `buttonUp` | `{ button: "a"\|"b" }` |
| `trigger` | `{ side: "left"\|"right", value: 0\|1 }` |

Coming next: `touch`, `sensor`.

## Networking adapters

The SDK talks to a `NetworkAdapter` — never to a transport directly.

- **`PeerJSAdapter`** *(default)* — WebRTC data channels via the free public
  PeerJS broker. Zero servers. Accepts `peerOptions` for a self-hosted
  PeerServer or custom ICE config.
- **`MemoryAdapter`** — same-page in-memory transport for demos and testing.
- **Write your own** — implement `host()`/`join()` returning connections that
  move opaque strings. See `src/networking/adapter.ts`.

## Architecture

```
src/
├── session/       host + controller sessions, players, reconnection
├── profiles/      event contracts + built-in controller UIs
├── networking/    adapter interface, PeerJS + memory adapters
├── ui/            landscape lock (portrait phones render rotated)
├── events/        typed emitter
└── utils/         room codes, ids
```

Single package externally; modular internally. Philosophy: the developer
builds a game, not an infrastructure project.

## Motion controller in 0.3.1

Use the `motion` profile for two-axis aim and wrist gestures. The built-in controller asks for sensor access on a tap in a secure context. It guides the player through center, left, top and center again. Suspend play while `calibration.step` is 1 through 4. Resume at 0. Rotation restarts setup. It keeps the touch stick available when permissions or sensors are missing.

The `motion` event contains normalized `x`, `y` and `spin` from −1 to 1. Positive Y points down. A nonzero `swing` is a stroke peak from 0 to 1. Handle touch input through `move` and `buttonDown` or `buttonUp` for A, B and Y. Send `motion:labels` with string fields `title`, `a` and `b` to name the actions for each event. The separate `tilt` profile still supplies single-axis steering.


The motion profile supports portrait and landscape. Set `steering` to use wrist roll, `pitch` to false to ignore vertical input and `gain` above 1 for slower movement. Use these fields in `motion:labels`. Set `flick` to false to hide optional swings. Set `holdAim` to keep the previous aim during a flick. Set `shot` for feedback on A and `release` to delay it until button release. Ignore shots when `buttonUp.cancelled` is true. Send `motion:impact` for a visible pulse alongside `player.vibrate()`.

In 0.3.2, set `stroke` to `vertical` or `horizontal` together with `flick: true` for a short directional gesture. With calibrated motion active, holding A locks the current aim. A matching stroke sends one swing. Releasing early cancels it. The optional `flickMode` and `locked` fields let the host show the correct instructions. Set `pedal: true` to receive signed forward and backward pitch in `motion.pedal` independently of steering.

In 0.3.3, `stroke` also accepts `underarm` and `paddle`. Underarm strokes require a dip and a rising release. The signed `spin` value reports wrist turn during the delivery. Paddle strokes send `sweep` as −1 for left or 1 for right. Positive `spin` means an upward brush and negative means a downward cut. Read these values on the packet that contains the nonzero `swing`.

Send `lateral: true` with the paddle or underarm stroke for relative side steps. Calibration step 5 learns the direction of a short rightward slide. Step 6 asks the player to return their hand to center. Pause the host for both steps. Step 0 ends setup. The profile uses local gravity-free acceleration to estimate relative travel and sends the normalized position in `motion.x`. Sensor drift can accumulate. The Center button resets this position. A horizontal touch slider remains available.

### Guided motion in 0.3.6

Set `pose: true` and `playing: true` in `motion:labels` to receive the optional `motion.pose` object during calibrated play. Angles are relative to center in degrees. Positive yaw turns right, positive pitch points down and positive roll lowers the right edge. The fields `side`, `up` and `forward` are gravity-free acceleration in m/s² toward the right, up and away from the player. Missing acceleration reads as zero. Use `seq` to avoid processing the same packet twice. `landscape` identifies the horizontal grip. Discard stale samples and cancel any unfinished gesture if the stream stops.

Set `practice: true` to offer practice. Set `practicing: true` during a lesson to offer Skip. Listen for the `practice` input and its boolean `skip` field. Send `motion:coach` with a string `cue` after the labels to update the instruction without resetting the controls.
