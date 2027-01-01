---
name: threejs-input-handling
description: Map keyboard, gamepad and pointer input into Three.js game controls when taps vanish, toggles repeat, or movement sticks after losing focus.
---

# Separate holds, presses and pointer movement

Read devices in a controls adapter. Pass plain actions to the simulation. Decide how long each action lives.

1. **Holds** drive continuous actions like throttle. Track keydown and keyup in a set. Sample the pad before reading actions. Reuse held values across catch-up ticks.
2. **Presses** trigger once. Add a key to a separate `pressed` set on non-repeating keydown. Keyup removes only the hold, so a short tap survives until consumed. For a pad, compare the current button with its previous state.
3. **Pointer movement** accumulates between reads. Give the camera the sum once per frame, then zero it.

Wreckline maps pad buttons to the same codes as the keyboard in `createControls` ([`src/input.ts`](https://github.com/marginsystems/wreckline/blob/ca537e07747a370ec9ad19ffab9ba8e79bf15efb/src/input.ts#L42-L47)).

```ts
for (const [index, code] of PAD_KEYS) {
  const isDown = button(index) > 0.5;
  if (isDown && !padHeld.has(index)) pressed.add(code);
  if (isDown) padHeld.add(index);
  else padHeld.delete(index);
}
```

Rainline's `createControls` ([`src/input.ts`](https://github.com/marginsystems/rainline/blob/cd2152cc37e4f3c9c0d039bfb8f33a7425201534/src/input.ts#L143-L145)) consumes a press in one operation. Only the first call returns true.

```ts
consume(code) {
  return pressed.delete(code);
},
```

## Common mistakes

- Clearing presses after every draw. Keep gameplay presses until a tick accepts them. Consume camera toggles on the display frame. Discard stale actions when switching to a menu.
- Using a set for combos. It merges repeated taps. Queue commands when count or order matters.
- Assuming every keyup arrives. Clear holds, pending presses and motion on blur. Let focused form controls handle their own keys.

## Check

With a fake window, hold W and tap V between draws. Draw once with zero ticks, then advance three ticks. Expect one camera change and three ticks of throttle. Fire blur without releasing W. The next sample should be neutral. Hold a pad button across two polls and expect one press.
