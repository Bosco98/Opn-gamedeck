// Integrate a short, gravity-free push in the plane of the screen. Never
// carry velocity between movements. A reversing impulse is normally the
// hand braking, not a request to move in the opposite direction.
export class LateralSlide {
  private time?: number;
  private speed = 0;
  private candidate = 0;
  private age = 0;
  private quiet = 0;
  private braking = false;
  private lastPush = 0;

  reset() {
    this.time = undefined;
    this.speed = this.candidate = this.age = this.quiet = this.lastPush = 0;
    this.braking = false;
  }

  sample(now: number, acceleration: number, rotation: number) {
    const dt = (now - (this.time ?? now)) / 1000;
    this.time = now;
    if (dt <= 0 || dt > 0.1 || rotation > 100 || !Number.isFinite(acceleration)) {
      this.reset();
      this.time = now;
      this.braking = rotation > 100;
      return 0;
    }
    const a = Math.max(-10, Math.min(10, acceleration));
    this.quiet = Math.abs(a) < 0.4 ? this.quiet + dt : 0;
    if (this.quiet > 0.075) {
      this.reset();
      this.time = now;
      return 0;
    }
    if (this.braking) return 0;
    if (!this.speed) {
      if (Math.abs(a) < 0.65) {
        this.candidate = 0;
        return 0;
      }
      if (this.candidate * a <= 0) {
        this.candidate = a;
        return 0;
      }
      this.speed = this.candidate * dt;
      this.candidate = 0;
    }
    this.age += dt;
    if (a * this.speed < 0 && Math.abs(a) > 0.5) this.lastPush += dt;
    if (this.age > 0.48 || this.lastPush > 0.16 || (this.speed + a * dt) * this.speed <= 0) {
      this.speed = 0;
      this.braking = true;
      return 0;
    }
    this.speed = Math.max(-1.4, Math.min(1.4, this.speed + a * dt));
    return this.speed * dt;
  }
}
