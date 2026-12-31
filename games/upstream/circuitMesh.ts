// Everything shares the existing shell and lamp batches, including the low LOD.
import type { Surface } from "./carMesh";
import { panels as p, type Chart } from "./carPaint";

type Point = [number, number, number];
type Tail = (u: number, v: number, depth: number) => Point;

export function buildAero(
  body: Surface,
  brakes: Surface,
  rival: boolean,
  distant: boolean,
  span: number[],
  tail: Tail,
) {
  const unit = [0, 1];
  // Cambered aerofoil swept forwards at the tips. Map the sponsor across
  // the upper surface so it remains legible when viewed down the rear screen.
  const foil = (u: number, t: number, below = 0): Point => [
    1.096 * u,
    1.134 + 0.127 * t + 0.025 * t * t + 0.034 * u ** 4 - below,
    2.074 + 0.324 * t - 0.105 * u ** 4,
  ];
  body.grid(p.wing, span, rival ? unit : [0, 0.3, 0.7, 1], (u, v) => ({
    point: foil(u, v),
    u: (1 + u) * 0.5,
    v,
  }));
  if (!distant) {
    body.grid(p.ink, span, unit, (u, v) => ({
      point: foil(u, v, 0.042),
      u,
      v,
      light: 0.5,
    }));
    for (const t of unit)
      body.grid(t ? p.accent : p.black, span, unit, (u, v) => ({
        point: foil(u, t, v * 0.042),
        u,
        v,
        light: v ? 0.55 : 1,
      }));
  }

  // Extrude each plate laterally. Keep adjacent faces split for hard highlights.
  function plate(x: number, dx: number, outline: number[][], paint: Chart) {
    const vertices = (offset: number): Point[] =>
      outline.map(([z, y]) => [x + offset, y, z]);
    const outer = vertices(dx),
      inner = vertices(0);
    for (const row of rival ? [outer] : [outer, inner]) {
      for (let i = 1; i < row.length - 1; i += 2) {
        body.quad(
          paint,
          row[0],
          row[i],
          row[i + 1],
          row[Math.min(i + 2, row.length - 1)],
        );
      }
    }
    if (!rival)
      outer.forEach((a, i) => {
        const j = (i + 1) % outer.length;
        body.quad(p.ink, a, outer[j], inner[j], inner[i], 0.72);
      });
  }
  for (const s of [-1, 1]) {
    plate(
      0.44 * s,
      0.044 * s,
      [
        [1.86, 0.947],
        [2.255, 1.184],
        [2.326, 1.201],
        [2.194, 0.946],
      ],
      p.black,
    );
    plate(
      1.09 * s,
      0.022 * s,
      [
        [1.936, 1.205],
        [2.352, 1.371],
        [2.319, 1.139],
        [2.026, 1.047],
      ],
      p.secondary,
    );
    if (!rival) {
      plate(
        1.113 * s,
        0.002 * s,
        [
          [1.984, 1.196],
          [2.326, 1.329],
          [2.319, 1.283],
          [2.005, 1.164],
        ],
        p.accent,
      );
    }

    // Swept dual light guides and a smoke-coloured surround on the same
    // curved stations as the bumper. Inner ends follow a diagonal cut.
    const cuts = rival
      ? [0.433, 0.64, 0.86, 0.969]
      : [0.433, 0.52, 0.64, 0.76, 0.83, 0.91, 0.969];
    const bezel = (u: number, v: number, d: number) =>
      tail(
        s * (u + Math.max(0, 0.64 - u) * v * 0.39),
        0.163 - 0.069 * u + 0.26 * v,
        d,
      );
    body.grid(p.black, cuts, unit, (u, v) => ({
      point: bezel(u, v, 0.014),
      u,
      v,
    }));
    if (!rival)
      for (const edge of unit) {
        body.grid(p.alloy, cuts, unit, (u, v) => ({
          point: bezel(u, edge, v * 0.016),
          u,
          v,
          light: v ? 0.32 : 0.04,
        }));
      }
    for (const row of [0, 1]) {
      brakes.grid(p.white, cuts, rival ? unit : [0, 0.22, 0.65, 1], (u, v) => ({
        point: bezel(0.046 + u * 0.921, 0.146 + row * 0.415 + v * 0.277, 0.027),
        u,
        v,
        light: rival ? 2.15 : v === 0.22 ? 4.5 : v === 0.65 ? 2.6 : 0.95,
      }));
    }
  }

  // A stepped diffuser with a painted brow and an upswept floor.
  body.grid(p.black, span, [0, 0.15, 0.62, 1], (u, v) => ({
    point: tail(
      u,
      0.675 + 0.08 * u * u + v * (0.325 - 0.08 * u * u),
      0.017 + 0.048 * v * v,
    ),
    u,
    v,
    light: v < 0.6 ? 0.43 : 1.2,
  }));
  body.grid(p.accent, span, unit, (u, v) => ({
    point: tail(u, 0.661 + 0.08 * u * u + v * 0.026, 0.022),
    u,
    v,
  }));
  if (distant) return;
  for (const s of [-1, 1]) {
    // A stalk and a tapered mirror pod with a recessed silver face.
    const stalk: Point = [s * 0.89, 1.014, -0.69];
    body.quad(
      p.black,
      stalk,
      [s * 1.19, 1.119, -0.572],
      [s * 1.17, 1.048, -0.542],
      [s * 0.91, 0.968, -0.62],
    );
    const ring = Array.from(
      { length: rival ? 7 : 15 },
      (_, i) => (2 * Math.PI * i) / (rival ? 6 : 14),
    );
    const pod = (a: number, r: number, z: number): Point => [
      s * (1.193 + 0.143 * r * Math.cos(a)),
      1.119 + 0.068 * r * Math.sin(a),
      z - 0.027 * Math.cos(a) * r,
    ];
    body.grid(p.accent, ring, [0, 1, 2], (a, i) => ({
      point: pod(a, [0, 1, 0.88][i], [-0.721, -0.608, -0.535][i]),
      u: 0,
      v: 0,
    }));
    body.grid(p.alloy, ring, unit, (a, i) => ({
      point: pod(a, 0.87 * i, -0.534),
      u: 0,
      v: 0,
      light: i ? 0.36 : 0.95,
    }));
    if (rival) continue;

    plate(
      s * 0.94,
      s * 0.165,
      [
        [-0.964, 0.072],
        [-0.83, 0.157],
        [0.78, 0.157],
        [0.964, 0.072],
      ],
      p.ink,
    );
    plate(
      s * 1.106,
      s * 0.006,
      [
        [-0.905, 0.09],
        [-0.85, 0.113],
        [0.88, 0.113],
        [0.924, 0.09],
      ],
      p.accent,
    );
    for (const x of [0.086, 0.243, 0.402]) {
      plate(
        s * x,
        s * 0.022,
        [
          [2.347, 0.067],
          [2.449, 0.292],
          [2.52, 0.249],
          [2.558, 0.062],
        ],
        p.ink,
      );
    }
    // Rolled metal lips, dark bores and closed backs on four exhaust tips.
    for (const x of [0.55, 0.713]) {
      const lip = Array.from({ length: 21 }, (_, i) => (Math.PI * i) / 10);
      body.grid(p.alloy, lip, [0, 1, 2, 3, 4, 5], (a, i) => {
        const r = [0.076, 0.076, 0.069, 0.059, 0.056, 0][i];
        const z =
          [2.37, 2.516, 2.526, 2.523, 2.488, 2.488][i] - (x - 0.55) * 0.26;
        return {
          point: [s * (x + r * Math.cos(a)), 0.217 + r * Math.sin(a), z],
          u: 0,
          v: 0,
          light: [0.15, 0.46, 1.28, 0.25, 0.009, 0.002][i],
        };
      });
    }
  }
}
