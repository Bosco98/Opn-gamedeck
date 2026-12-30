import { createMix } from "../../audio/mix.js";
const { unlock, hit, layer } = createMix();
const ratios = [1, 0.73, 0.56, 0.445, 0.36];
const shifts = [14, 23, 34, 46];

function drivetrain(pan) {
  // A low exhaust pulse and a brighter intake with separate load response.
  const exhaust = layer(0, pan, [0, 0.55, 0.91, 0.23, 0.38, 0.13, 0.21, 0.07, 0.11]);
  const intake = layer(0, pan, [0, 0.08, 0.31, 0.09, 0.27, 0.13, 0.16, 0.09, 0.047, 0.03, 0.04]);
  const tires = layer(0.64, pan),
    slip = layer(4, pan),
    air = layer(0.78, -pan);
  let gear = 0,
    previous = {},
    active = false;
  return (car, input, split) => {
    if (!car || car.finish || !input) {
      if (active) {
        for (const mute of [exhaust, intake, tires, slip, air]) mute(100, 0, 0.072);
        gear = 0;
        previous = {};
        active = false;
      }
      return;
    }
    active = true;
    const { speed, steer, boost, pass, flash } = car;
    const { gas, brake } = input;
    const level = split ? 0.52 : 0.81;
    // Leave a gap between upshift and downshift to avoid chatter on corners.
    if (speed > shifts[gear]) {
      gear++;
      hit(163, 71, 0.145, 0.098 * level, 0, pan);
      hit(1180, 337, 0.12, 0.13 * level, 0.92, pan);
    } else if (gear && speed < shifts[gear - 1] - 4) gear--;
    // Slightly different tuning prevents phase cancellation on parallel starts.
    const rev = (34 + speed * ratios[gear] * 5.35 + gas * 10) * (car.id === 1 ? 1.036 : 1);
    const load = level * (0.49 + 0.51 * gas);
    exhaust(rev * 0.5, 0.106 * load, 0.048);
    intake(rev * 1.004, 0.047 * load * (0.41 + speed / 80), 0.061);
    const velocity = speed / 72;
    tires(456 + speed * 12, 0.086 * velocity * level);
    air(222 + speed * 4, (car.slip ? 0.054 : 0.108) * velocity * level, 0.16);
    const skid = Math.max(0, Math.abs(steer) * velocity + brake * 0.78 - 0.41);
    slip(970 + skid * 350, 0.23 * skid * Math.min(1, speed / 14) * level);
    if (boost && !previous.boost) {
      hit(244, 2240, 0.69, 0.36 * level, 0.67, pan, 0, 0.096);
      hit(151, 57, 0.42, 0.196 * level, 0, pan);
      hit(2120, 470, 1.16, 0.17 * level, 0.78, pan, 0.139, 0.091);
    }
    if (flash && !previous.flash) {
      hit(186, 57, 0.295, 0.23 * level, 0, pan);
      hit(2310, 440, 0.31, 0.4 * level, 0.73, pan);
      hit(670, 334, 0.16, 0.096 * level, 0, pan, 0.043);
    }
    if (pass && !previous.pass) {
      hit(1330, 290, 0.48, 0.29 * level, 0.84, -pan, 0, 0.07);
      hit(450, 171, 0.46, 0.074 * level, 0, -pan, 0, 0.064);
    }
    previous = { boost, pass, flash };
  };
}
const motors = [drivetrain(-0.24), drivetrain(0.24)];
let count;
export function startRace() {
  unlock();
  count = 4;
}
export function drive(time, cars, inputs) {
  const next = Math.max(0, Math.ceil(-time / 0.75));
  if (next < count) {
    count = next;
    const f = count ? 520 : 1020;
    hit(f, f, count ? 0.19 : 0.54, 0.109);
    hit(f * 2, f * 2, 0.098, 0.031);
  }
  motors.forEach((motor, i) => motor(cars[i], inputs[i], inputs.length === 2));
}
export function finishRace() {
  motors.forEach((motor) => motor());
  hit(1250, 270, 0.61, 0.27, 0.74, 0, 0, 0.079);
  hit(182, 59, 0.48, 0.145);
}
