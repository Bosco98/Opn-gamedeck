import { MathUtils, type Vector3 } from "three";
import type { PlayerCarPhysics } from "./physics";
import type { SpeedwayTrack } from "./track";

// Draw under the stripes on the existing 32 m asphalt tile. Stay inside
// the longitudinal seam even on the double-resolution coast texture.
export function weatherAsphalt(
  ctx: CanvasRenderingContext2D,
  random: () => number,
) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = "round";
  for (const x of [126, 286, 552, 745, 910]) {
    const y = 34 + random() * 704;
    const width = 23 + random() * 58,
      height = 72 + random() * 140;
    // Roughly milled patches with a dark seal and a chipped leading edge.
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 1; i <= 16; i++)
      ctx.lineTo(x + (width * i) / 16, y + random() * 5);
    ctx.lineTo(x + width - 3, y + height);
    for (let i = 15; i >= 0; i--)
      ctx.lineTo(x + (width * i) / 16, y + height - random() * 6);
    ctx.closePath();
    ctx.fillStyle = "#1a1b2470";
    ctx.fill();
    ctx.strokeStyle = "#15121a75";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    for (let i = 0; i < 130; i++) {
      ctx.fillStyle = i % 3 ? "#d4c4a429" : "#11101a76";
      ctx.fillRect(
        x + random() * width,
        y + random() * height,
        1 + random() * 2,
        random() * 3,
      );
    }
  }
  for (let i = 0; i < 13; i++) {
    let x = 104 + random() * 816,
      y = 20 + random() * 750;
    const drift = random() * 6 - 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 23; j++) {
      x += drift + random() * 11 - 5.5;
      y += 3 + random() * 6;
      ctx.lineTo(x, y);
      if (j % 9 === 3) {
        const dx = random() < 0.5 ? -1 : 1;
        ctx.lineTo(x + dx * 11, y + 9);
        ctx.lineTo(x + dx * 21, y + 7);
        ctx.lineTo(x + dx * 32, y + 19);
        ctx.moveTo(x, y);
      }
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#201e283a";
    ctx.stroke();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "#110f18ae";
    ctx.stroke();
  }
  ctx.restore();
}

// Front axle gets its own strip in each driver's existing circular buffer.
// The rear and rivals can leave independent marks in the same draw.
export const frontSlot = 40;
interface Trails {
  append(
    points: Vector3[],
    across: Vector3,
    alpha: number,
    bias: number,
    slot: number,
  ): void;
  release(slot: number): void;
}

export function frontMarks(
  car: PlayerCarPhysics,
  track: SpeedwayTrack,
  trails: Trails,
  tyres: Vector3[],
  across: Vector3,
) {
  const { smoothstep, clamp } = MathUtils;
  const load =
    Math.max(
      0.43 * smoothstep(car.frontLoad, 0.53, 0.98),
      0.34 * smoothstep(car.frontScrub, 0.14, 0.89),
    ) * smoothstep(car.speed, 16, 44);
  if (load < 0.015 || car.crash.active || car.spinning) {
    trails.release(frontSlot);
    return;
  }

  const frame = track.sampleAt(car.s);
  across.set(1, 0, 0).applyQuaternion(car.worldQuat);
  for (let i = 0; i < 2; i++) {
    const point = tyres[i]
      .set((2 * i - 1) * 0.939, 0, -1.45)
      .applyQuaternion(car.worldQuat);
    const s =
      car.s + point.dot(frame.tangent) / (1 - frame.curvature * car.lateral);
    const road = track.sampleAt(s);
    point.add(car.worldPos).sub(road.pos);
    const edge = Math.abs(point.dot(road.right)) - track.halfWidthAt(s);
    const lift =
      0.022 + 0.155 * clamp(edge / track.curbWidth, 0, 1) - point.dot(road.up);
    point.add(road.pos).addScaledVector(road.up, lift);
  }
  trails.append(tyres, across, load, 0.22 * car.steerInput, frontSlot);
}
