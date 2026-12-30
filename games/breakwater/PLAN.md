# Breakwater design plan

## Build order

1. Register the entry in games/vite.config.js, console/public/games.json and the server.mjs build check. Match the registry ID, controller profile and player limit in runtime.connect. Add the cover, controls and phone button labels in the console.
2. Build a playable loop from the harbor selector through instructions, play, results, retry and return. Keep the deck room connected. Run fixed simulation steps independently of Three.js rendering. Share coastline scenery, lighting and camera utilities across venues.
3. Normalize direction and action press, hold and release across keyboard, gamepad, mouse and phone. Enable both mouse axes in games/local.js. Request motion access on a tap over HTTPS, calibrate neutral orientation and offer recentering. Keep touch available on denial or missing sensor events. Clear held input on blur and disconnect.
4. Give each event a visible goal and feedback that explains the score. The following are proposed mechanics.

| Sport | Challenge |
| --- | --- |
| Archery | Read wind pennants and time the release as a floating target rises on a swell. |
| Basketball | Sink shots from shifting pier marks. Bank shots earn a bonus at marked angles. |
| Table tennis | Redirect returns toward alternating corners to build a rally multiplier. |
| Bowling | Set the launch line, then impart hook to clear split pin formations. |
| Golf | Choose carry and roll to finish close to a cup across tidal channels. |
| Flying disc | Bank a curved throw through suspended hoops into a landing zone. |
| Cycling | Match pedal cadence to the gradient and recover in a rider’s slipstream. |
| Canoe | Alternate strokes to counter current and pass buoys on the indicated side. |
| Wakeboard | Cross the wake for airtime and level the board before landing. |
| Powerboat | Cut throttle to turn around harbor markers and accelerate down straights. |
| Fencing | Read the opponent’s guard, parry in time and lunge into the opening. |
| Air sports | Ride thermals to regain altitude and glide through cliffside gates. |

## Verification

Test scoring, misses, round completion and reset for every sport. Build SDK, games and console in order. Check standalone keyboard play and embedded mouse, gamepad and phone controls. Verify permission, rotation, touch fallback and reconnection on iOS Safari and Android Chrome. Record any device checks still pending.
