// Original robot suits, in the bind coordinates expected by the upstream rig.
// Feed ordinary indexed primitives into the shared skinning and paint pipeline.
import { BoxGeometry, SphereGeometry, OctahedronGeometry } from "three";
import type { DecodedFighter, FighterRun } from "./fighterCodec";
import { AVATARS, FACES, GEAR } from "./wardrobe";

export function pilots(
  joints: string[],
  creatures: Record<string, Record<string, number[]>>,
): DecodedFighter {
  const positions: number[] = [],
    normals: number[] = [],
    uvs: number[] = [];
  const runs: FighterRun[] = [];
  function part(
    filter: string,
    joint: string,
    slot: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    shape = "oval",
  ) {
    const geometry =
      shape === "box"
        ? new BoxGeometry(2, 2, 2)
        : shape === "gem"
          ? new OctahedronGeometry(1)
          : new SphereGeometry(1, 12, 8);
    geometry
      .scale(w / 2, h / 2, d / 2)
      .rotateZ(tilt)
      .translate(x, y, z)
      .scale(1 / 375, 1 / 375, 1 / 375);
    const { position, normal } = geometry.attributes;
    const indices =
      geometry.index?.array ??
      Uint16Array.from({ length: position.count }, (_, i) => i);
    runs.push({
      filter,
      joint: joints.indexOf(joint),
      slot,
      vertOffset: positions.length / 3,
      vertCount: position.count,
      indices: new Uint16Array(indices),
    });
    positions.push(...position.array);
    normals.push(...normal.array);
    // Channels carry brightness and halftone density, not texture coordinates.
    for (let i = 0; i < position.count; i++)
      uvs.push(1.12, slot === 2 ? 0.24 : 0);
  }
  part("base", "chest", 4, 0, 360, 0, 204, 242, 167);
  part("base", "chest", 1, 0, 398, 0, 225, 163, 185);
  part("base", "chest", 2, 0, 467, 0, 218, 67, 195);
  part("base", "chest", 5, 0, 397, 92, 92, 94, 27);
  part("base", "chest", 7, 0, 397, 106, 56, 58, 12, 0, "gem");
  // Porthole helmet with a recessed dark faceplate.
  part("base", "head", 1, 0, 574, 0, 341, 272, 295);
  part("base", "head", 4, 0, 563, 82, 322, 211, 169);
  part("base", "head", 5, 0, 566, 103, 302, 191, 152);
  part("base", "head", 7, -84, 668, 56, 66, 18, 47, 0.46);
  part("base", "head", 7, -45, 684, 59, 23, 14, 22);
  for (const s of [-1, 1]) {
    const side = s > 0 ? "L" : "R";
    part("base", "head", 4, s * 158, 571, 0, 60, 148, 143);
    part("base", "head", 2, s * 182, 571, 0, 34, 110, 99);
    part("base", "arm" + side, 4, s * 139, 389, 3, 83, 151, 90, -s * 0.7);
    part("base", "arm" + side, 2, s * 120, 422, 0, 103, 111, 122);
    part("base", "hand" + side, 1, s * 189, 318, 8, 99, 138, 112, -s * 0.6);
    part("base", "hand" + side, 4, s * 218, 279, 10, 114, 110, 116);
    part("base", "hand" + side, 2, s * 233, 280, 27, 98, 77, 96);
    part("base", "thigh" + side, 4, s * 59, 258, 0, 99, 178, 104, -s * 0.17);
    part("base", "shin" + side, 2, s * 81, 159, 0, 104, 138, 108, -s * 0.16);
    part("base", "foot" + side, 1, s * 87, 83, 27, 136, 126, 202);
    part("base", "foot" + side, 3, s * 87, 36, 24, 143, 62, 215);
    part("base", "foot" + side, 4, s * 87, 88, 98, 82, 29, 52);
    FACES.forEach((face, i) =>
      part(
        face,
        "head",
        7,
        s * 57,
        571,
        172,
        31 + (i % 3) * 15,
        82 - 7 * i,
        24,
        s * [0, 0.6, -0.6, 1, 0.2, -0.8, 0.45, 0, 0][i],
        [2, 6].includes(i) ? "gem" : "oval",
      ),
    );
    for (const enemy of [
      "grunt",
      "gunner",
      "brute",
      "monolith",
      "wick",
      "binder",
      "shellac",
    ])
      part(enemy, "head", 8, s * 52, 570, 172, 79, 27, 28, s * 0.39);
    AVATARS.forEach((look, i) => {
      const x = s * (42 + i * 12);
      part(look, "head", 4, x, 701, 0, 24, 112, 28, -s * i * 0.1);
      part(
        look,
        "head",
        i % 2 ? 7 : 2,
        x + s * i * 5,
        750,
        0,
        54 + i * 4,
        54 + i * 10,
        57,
        0,
        i % 3 ? "gem" : "oval",
      );
    });
    GEAR.forEach((item, i) =>
      part(
        item.replace(" ", ""),
        "chest",
        (i % 3) + 1,
        s * 58,
        368,
        76,
        12 + i * 4,
        112,
        18,
        s * (i - 4) * 0.18,
        "box",
      ),
    );
  }
  for (const [i, item] of ["Scarf", "BoltCape", "SplitCape"].entries())
    part(
      item,
      "chest",
      i + 1,
      0,
      373,
      -104,
      152 + i * 34,
      202 + i * 60,
      57,
      0,
      "gem",
    );
  part("ranger", "handR", 4, -216, 283, 150, 94, 74, 382, 0, "box");
  part("ranger", "handR", 1, -216, 293, 305, 118, 104, 134, 0, "box");
  part("ranger", "handR", 8, -216, 293, 373, 82, 64, 12);
  part("warrior", "handR", 4, -216, 285, 124, 40, 40, 410, 0, "box");
  part("warrior", "handR", 2, -216, 285, 322, 168, 65, 81, 0, "box");
  part("warrior", "handR", 1, -216, 285, 480, 172, 48, 272, 0, "box");
  for (const [name, rig] of Object.entries(creatures)) {
    for (const joint of ["chest", "head", "armR", "armL", "footL", "footR"]) {
      if (name === "pod" && joint !== "head") continue;
      const [x, y, z] = rig[joint];
      const size = joint === "head" ? 265 : joint === "chest" ? 352 : 145;
      part(
        name,
        joint,
        joint === "head" ? 1 : 2,
        x,
        y,
        z,
        size,
        size * 0.9,
        size,
      );
      if (joint === "head")
        for (const s of [-1, 1]) {
          part(name, joint, 4, x + s * 48, y, z + 110, 87, 75, 45);
          part(name, joint, 8, x + s * 48, y, z + 132, 53, 35, 25, s * 0.4);
          part(
            name,
            joint,
            2,
            x + s * 100,
            y + 85,
            z,
            101,
            192,
            88,
            -s * 0.47,
            "gem",
          );
        }
    }
  }
  return {
    vertCount: positions.length / 3,
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    runs,
    panels: [],
    glyphs: {},
    tips: {},
  };
}
