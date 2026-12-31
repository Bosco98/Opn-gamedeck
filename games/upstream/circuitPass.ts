// One pursuit per driver. Track the actual car, including across the lap seam.
type Car = {
  s: number;
  lateral: number;
  speed: number;
  crash: { flying: boolean };
};
type Driver = Car & {
  wrongWay: boolean;
  turning: boolean;
  neutral: boolean;
  gasAmount: number;
  steerInput: number;
  isDrifting: boolean;
  driftAngle: number;
  rearSlip: number;
};
export class PassingMove {
  target?: Car;
  charge = 0;
  gap = 0;
  burst = 0;
  perfect = false;
  cleared = false;
  pursuit = 0;
  slide = 0;
  exit = 0;
  private cooldown = 0;

  reset(delay = 0) {
    this.slide = this.pursuit = this.exit = 0;
    this.target = undefined;
    this.charge = this.gap = this.burst = 0;
    this.cleared = this.perfect = false;
    this.cooldown = delay;
  }

  get pull() {
    if (this.exit > 0) return Math.min(1, this.exit * 2) * 3;
    return Math.min(1, this.burst * 2) * (this.perfect ? 4.2 : 2.1);
  }

  step(
    dt: number,
    p: Driver,
    cars: readonly Car[],
    length: number,
    blocked: boolean,
    braking = false,
  ) {
    if (
      blocked ||
      p.turning ||
      p.neutral ||
      p.wrongWay ||
      p.crash.flying ||
      p.speed < 32
    ) {
      this.reset(0.18);
      return;
    }
    // A sustained slide earns traction on exit only if the driver catches
    // the rear, straightens the steering and gets back on the throttle.
    if (p.isDrifting) {
      const elapsed = this.slide;
      this.reset();
      this.slide =
        elapsed + (Math.abs(p.driftAngle) > 0.12 && p.rearSlip > 0.25 ? dt : 0);
      return;
    }
    if (this.slide > 0) {
      if (
        this.slide >= 0.2 &&
        !braking &&
        p.gasAmount > 0.5 &&
        Math.abs(p.steerInput) < 0.55 &&
        Math.abs(p.driftAngle) < 0.22
      )
        this.exit = 0.95;
      this.slide = 0;
    }
    if (braking || p.gasAmount < 0.35) {
      this.reset(0.18);
      return;
    }
    if (this.exit > 0) {
      this.exit = Math.max(0, this.exit - dt);
      return;
    }
    if (p.speed < 45) {
      this.reset();
      return;
    }
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.cooldown > 0) return;
    const gapTo = (car: Car) => {
      const d = car.s - p.s;
      return d - length * Math.round(d / length);
    };
    if (!this.target) {
      let nearest = 32;
      for (const car of cars) {
        if (
          car === p ||
          car.crash.flying ||
          car.speed < 45 ||
          Math.abs(car.lateral - p.lateral) > 1.45
        )
          continue;
        const d = gapTo(car);
        if (d > 6 && d < nearest) {
          nearest = d;
          this.target = car;
        }
      }
    }
    const car = this.target;
    if (!car) return;
    const gap = (this.gap = gapTo(car)),
      offset = p.lateral - car.lateral;
    if (car.crash.flying || car.speed < 40 || gap > 36 || gap < -55) {
      this.reset();
      return;
    }
    if (this.pursuit > 0) {
      this.pursuit -= dt;
      if (gap < -4.8 && !this.cleared) {
        this.cleared = true;
        this.burst = Math.max(0.8, this.burst + 0.45);
        this.pursuit = this.burst;
      }
      this.burst = Math.max(0, this.burst - dt);
      if (this.pursuit <= 0) this.reset(0.45);
      return;
    }
    if (gap < 7) {
      this.reset(0.35);
      return;
    }
    if (Math.abs(offset) < 1.55) {
      this.charge = Math.min(1, this.charge + dt / 0.55);
    } else if (this.charge >= 1 && gap <= 24 && p.steerInput * offset > 0.08) {
      // Leaving early is safer. Commit closer for a stronger exit.
      this.perfect = gap <= 15 && gap >= 7;
      this.burst = this.perfect ? 1.65 : 1.15;
      this.pursuit = 3.8;
    } else if (Math.abs(offset) > 2.25) {
      this.reset();
    }
  }
}

export function passCue(parent: HTMLElement) {
  const cue = document.createElement("div");
  cue.className = "pass-cue";
  cue.hidden = true;
  parent.append(cue);
  return (move: PassingMove) => {
    const slide = move.slide >= 0.2,
      exit = move.exit > 0,
      passing = move.pursuit > 0;
    cue.hidden = !(slide || exit || (move.target && move.charge >= 0.15));
    if (cue.hidden) return;
    const close = move.gap <= 15,
      ready = move.charge >= 1 && move.gap <= 24;
    const label = slide
      ? "Straighten + gas"
      : exit
        ? "Clean exit"
        : passing
          ? move.cleared
            ? "Clean pass"
            : move.burst <= 0
              ? "Passing"
              : move.perfect
                ? "Perfect launch"
                : "Slingshot"
          : !ready
            ? "Draft"
            : close
              ? "Pull out now"
              : "Pull out";
    const text =
      passing || slide || exit
        ? label
        : label + "  ·  " + Math.round(move.gap) + " m";
    if (cue.textContent !== text) cue.textContent = text;
    const fill = slide
      ? 1
      : exit
        ? move.exit / 0.95
        : passing
          ? Math.min(1, move.burst / 1.65)
          : move.charge;
    cue.style.setProperty("--fill", Math.round(100 * fill) + "%");
    cue.style.setProperty(
      "--tone",
      slide || exit || passing || (ready && close) ? "#ffd15a" : "#80ffda",
    );
  };
}
