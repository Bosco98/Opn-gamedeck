# Opn-gamedeck

OpenDeck runs games on a shared screen. Choose a game and select Play. Games support a keyboard, mouse or standard browser gamepad. Connect a phone only when you want to use it.

[Open the live deck](https://bosco98.github.io/Opn-gamedeck/)

[Add and test a game](docs/game-integration.md) · [Rendering and gameplay skills](skills/README.md) · [Full catalog](console/public/games.json)

## Repository

The [console](console/) and the [games](games/) use the local [OpenControl SDK](sdk/).
Each game has its own entry page, simulation, renderer, tests and art.

| Game | Mode | Phone profile |
|---|---|---|
| [Emberwick](games/emberwick/) | Solo or two-player co-op | Classic |
| [Tilt Grand Prix](games/tilt-grand-prix/) | Solo or split screen against computer drivers | Tilt or touch |
| [Night Market Throwdown](games/night-market-throwdown/) | Computer opponent or two phones | Classic |
| [Breakwater](games/breakwater/) | Solo, twelve coastal sports | Motion or touch |

## Run the deck locally

Use Node.js 20 or later. Run these commands from the repository root.

```bash
for project in sdk games console; do
  npm --prefix "$project" ci && npm --prefix "$project" run build || break
done
node server.mjs
```

Open http://localhost:8080/ in a WebGL 2 browser. Local play uses the files on this server. No QR code or internet connection is required.

- Use the arrow keys, A and D, the left stick or the D-pad to select a game. Press Enter, Space or the bottom face button to play.
- Select Controls or press the top face button for the selected game's controls. Gamepads use the browser's standard mapping. Press a button to activate a connected controller.
- Select Mouse inside a game to enable pointer steering. The center is neutral. Click the game's start button to begin.
- Use Esc, the gamepad Select / View button, or Library to return. In Night Market Throwdown, Esc closes the move list or leaves practice first.
- For phones, open the server's Network address on the main screen. Choose Connect phone or press P, then scan the QR code. Phone pairing needs internet access. Use touch steering if tilt is unavailable. Choose Browse games to return. The lead phone can hold Home to return from a game. The room stays connected when you switch games.
- For game development, run `npm --prefix games run dev` and open `http://localhost:5176/emberwick/`, `/tilt-grand-prix/` `/night-market-throwdown/` or `/breakwater/` for standalone keyboard play.

See [Game integration](docs/game-integration.md) for build order and tests.

## Sharing the screen (spectators)

Anyone can already **play** from anywhere — the controller page is public HTTPS and
PeerJS brokers through a public server, so `controller.html?room=ABCD` works from across
the world. What they couldn't do was *see* the screen. That's what casting adds.

In the lobby, hit **Start casting** and confirm the prompt. On Chromium the deck asks for
*this tab* specifically, so the prompt is a single "Share this tab?" confirm rather than a
source picker — worth knowing that Chrome otherwise hides the current tab from that picker,
which made the tab you actually want unpickable. The deck then prints a second QR and a
`watch.html?room=ABCD` link — share it and people can watch from any browser. The watch
page is watch-only, but it offers a one-tap link to grab a controller, so someone can watch
on a laptop and play from their phone.

A `● LIVE` badge stays visible the whole time, including in-game, so everyone in the room
knows the screen is going out.

**Resolution** is the knob, since there's no media server — the deck fans video out from
whatever upstream it has. **Auto** (the default) watches the encoder's own
`qualityLimitationReason` and steps 360p ↔ 720p, dropping fast when a viewer struggles and
reclaiming slowly so it can't oscillate; it also caps itself by viewer count, since
upstream splits N ways. Pin a rung manually if you'd rather. Framerate stays at 30 —
for games, losing frames feels far worse than losing pixels. Each viewer can also flip on
**Data saver** to take one rung below everyone else without dragging the room down.

Limits worth knowing:

- **Casting needs a desktop browser.** Chrome/Edge are best — they pin the cast to the
  deck's own tab and can capture its audio. Firefox is video-only and can't share a single
  tab; Safari can only share a whole screen. On those two the lobby warns that the whole
  desktop is going out. Mobile browsers have no `getDisplayMedia` at all, so the button
  hides itself.
- **5 watchers max**, on purpose. Going beyond a handful needs a media server (SFU).
- **~250ms of latency.** Fine for watching. A remote player using the controller link will
  feel it, most on the platformer and the tilt racing.
- **The room code is the only key.** Anyone with the link can watch, and anyone with the
  code can take one of the 8 player slots.

## How the console works

- The console owns the **one real session** (PeerJS/WebRTC). Phones join once;
  controller layouts swap at runtime over the SDK's message channel.
- Games run untouched in fullscreen iframes — cross-origin included. Inside
  the console (`?oc=console`), the SDK swaps its PeerJS adapter for a
  **postMessage bridge** to the parent, and the console relays each phone into
  the game as a synthetic controller speaking the normal wire protocol —
  games can't tell the difference.
- **Adding a game:** build any web game with `@bosco98/opencontrol-sdk`, host it
  anywhere over HTTPS, add `{ id, title, cover, url, profile }` to
  `games.json`. Done. Full walkthrough: [docs/BUILDING-A-GAME.md](docs/BUILDING-A-GAME.md)
  (Claude Code users can invoke the `/opencontrol-game` skill).

## What the SDK gives you

- **Sessions** — room codes, join/leave/reconnect, player slots. Never write lobby code.
- **Controller profiles** — versioned, strongly-typed event contracts (`classic`, `arcade`, `tilt`, `motion`, `menu`) with built-in touch UIs.
- **Networking abstraction** — PeerJS adapter by default; the `NetworkAdapter` interface makes transports swappable (WebSocket, native WebRTC, …).
- **Console bridge** — `isConsoleEmbedded()` / `ConsoleBridgeAdapter` / `connectToBridgedGame()` let any SDK game run as a cartridge inside a console shell.
- **Bidirectional channel** — controllers send input; the host can vibrate phones and push messages back.

See [`sdk/README.md`](sdk/README.md) for API docs, and [`prompt.md`](prompt.md) for the full project vision.

> If the console screen itself loses its network session, reload the page —
> phones auto-reconnect within 60s.
