// Gain scales the measured screen angles for pointing and a 30° wrist
// rotation for steering. Larger numbers give finer control.
export const motion = {
  archery: {
    gain: 1.08,
    hint: "Hold A and draw toward your chest. Aim and release A.",
  },
  golf: {
    gain: 1.12,
    hint: "Hold A. Tip back, then swing through level. Roll for curve.",
  },
  disc: {
    gain: 1,
    hint: "Hold A. Turn across your body and snap back through center.",
  },
  basketball: {
    gain: 1.2,
    lateral: true,
    pitch: false,
    hint: "Slide to aim. Hold A, lift and snap forward. Release A to cancel.",
  },
  tennis: {
    stroke: "paddle",
    lateral: true,
    gain: 0.86,
    pitch: false,
    shot: true,
    holdAim: true,
    flick: true,
    hint: "Slide the phone sideways to move. Tap A at the stripe.",
  },
  bowling: {
    stroke: "underarm",
    lateral: true,
    gain: 1.04,
    pitch: false,
    shot: true,
    holdAim: true,
    flick: true,
    hint: "Slide sideways to line up. Tap A to roll.",
  },
  cycling: {
    pedal: true,
    gain: 1.2,
    steering: true,
    pitch: false,
    hint: "Rock or push each end in turn. Speed up to sprint. Roll to steer. A changes gear.",
  },
  canoe: {
    gain: 1.08,
    steering: true,
    pitch: false,
    hint: "Tilt to one side, dip and pull. Lift to reset. Alternate sides.",
  },
  flight: { gain: 1.04, steering: true, hint: "Roll to bank. Point up to climb. A dives. B brakes." },
  powerboat: {
    gain: 1.14,
    steering: true,
    pitch: false,
    hint: "Tip forward for speed. Roll to steer. Pull back at a wave. Level to land.",
  },
  wakeboard: {
    gain: 0.98,
    steering: true,
    pitch: false,
    hint: "Roll, dip and lift at the wake. Twist to spin. Level to land.",
  },
  fencing: { gain: 1.1, pitch: false, hint: "Push to step. Sweep to parry. Hold A and push to lunge." },
};
