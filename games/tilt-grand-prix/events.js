import { grid, step, rank, length, laps } from "./circuit.js";

export const modes = [
  {
    id: "prix",
    name: "Grand Prix",
    description: "Two laps, six cars. Draft and pass to earn automatic boost on clear straights.",
    laps,
  },
  {
    id: "out",
    name: "Knockout",
    description: "Last place drops out every 10 seconds after the first 15. Stay ahead.",
    laps: Infinity,
  },
  {
    id: "trial",
    name: "Time Attack",
    description: "Three clear laps. Beat your best lap across four timed sectors.",
    laps: 3,
  },
];

export const tick = 1 / 120;

function sector(c, time) {
  const splitTime = length / 4;
  c.sectorNotice = Math.max(0, c.sectorNotice - tick);
  if (c.distance < (c.sector + 1) * splitTime) return;
  c.sector++;
  const crossing = time - (c.distance - c.sector * splitTime) / Math.max(0.01, c.forward);
  const split = crossing - c.lapStart;
  const prior = c.personal[c.splits.length];
  c.delta = prior ? split - prior : null;
  c.sectorNotice = 1.45;
  c.splits.push(split);
  if (c.splits.length === 4) {
    c.lapTimes.push(split);
    if (!c.bestLap || split < c.bestLap) {
      if (!c.personal.length || split < c.personal[3]) c.personal = c.splits;
      c.bestLap = split;
    }
    c.splits = [];
    c.lapStart = crossing;
  }
}

export class Race {
  constructor(mode, players, pace = 1) {
    this.mode = mode;
    this.cars = grid().slice(0, mode.id === "trial" ? players : 6);
    if (mode.id === "trial") for (const c of this.cars) c.lane = 0;
    for (const c of this.cars) c.pace = [-6, 0, 5.5][pace];
    this.time = -2.25;
    this.cut = 15;
    this.done = false;
    this.deadline = Infinity;
  }
  advance(inputs) {
    if (this.done) return;
    const { cars, mode } = this;
    const prior = this.time;
    this.time += tick;
    const human = cars.filter((c) => inputs[c.id]);
    if (prior <= 0) {
      for (const c of human) {
        const gas = inputs[c.id].gas > 0.55;
        if (!gas) c.launches = false;
        else if (!c.throttled) c.launches = prior >= -0.36;
        c.throttled = gas;
        if (this.time > 0 && c.launches) {
          c.speed = 7;
          c.burst = 0.46;
        }
      }
    }
    if (this.time <= 0) return;
    step(cars, inputs, this.time, tick, mode.laps, mode.id === "trial");
    for (const c of cars) if (!c.out && (!c.finish || c.sector < mode.laps * 4)) sector(c, this.time);
    if (mode.id === "out") {
      if (this.time >= this.cut) {
        const active = cars.filter((c) => !c.out);
        const last = active.find((c) => rank(c, cars) === active.length);
        last.out = active.length;
        last.speed = last.boost = 0;
        this.cut += 10;
        if (active.length === 2 || human.every((c) => c.out)) this.done = true;
      }
      return;
    }
    if (cars.some((c) => c.finish) && this.deadline === Infinity)
      this.deadline = this.time + (mode.id === "trial" ? 30 : 18);
    this.done = human.every((c) => c.finish) || this.time >= this.deadline;
  }
}
