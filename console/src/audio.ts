import { createMix } from "../../audio/mix";

const { unlock, hit } = createMix();
export const unlockAudio = unlock;
let lastMove = -Infinity;

// A switch has a mechanical stop, a short tick, and a quieter case resonance.
function click(pitch: number, level: number, pan = 0) {
  hit(pitch, pitch * 0.68, 0.099, level, 0, pan);
  hit(2900, 1240, 0.065, level * 0.93, 1.2, pan);
  hit(pitch * 2.32, pitch * 2.21, 0.086, level * 0.22, 0, pan, 0.008);
}
function glass(pitch: number, level: number, delay = 0) {
  hit(pitch, pitch * 0.998, 0.56, level, 0, 0, delay, 0.009);
  hit(pitch * 2.67, pitch * 2.66, 0.22, level * 0.19, 0, 0.22, delay);
}
export const sounds = {
  boot() {
    hit(190, 94, 0.64, 0.14, 0, 0, 0, 0.04);
    hit(420, 2650, 0.68, 0.1, 0.7, 0, 0, 0.13);
    glass(580, 0.055, 0.12);
  },
  move(direction = 0) {
    const now = performance.now();
    if (now - lastMove < 60) return;
    lastMove = now;
    click(398 + direction * 26, 0.063, direction * 0.24);
  },
  confirm() {
    click(332, 0.1);
    glass(790, 0.059, 0.027);
  },
  back() {
    click(282, 0.087);
    hit(990, 260, 0.26, 0.1, 0.85, -0.12, 0.015, 0.024);
  },
  join() {
    click(470, 0.069);
    glass(904, 0.064, 0.04);
  },
  leave() {
    hit(550, 267, 0.28, 0.066);
    click(230, 0.049);
  },
  launch() {
    click(273, 0.095);
    hit(260, 2150, 0.49, 0.17, 0.73, -0.24, 0, 0.115);
    hit(162, 52, 0.71, 0.205, 0, 0, 0.114, 0.012);
    hit(1630, 370, 0.57, 0.126, 1, 0.26, 0.12, 0.02);
    glass(462, 0.05, 0.14);
  },
};
