import { roadOffset, extra } from "./road.js";
import * as T from "three";
import { track, length } from "./circuit.js";

// Batch port cranes, containers, lamps and snow galleries by material.
export function roadside(scene, port) {
  const sets = [[], []];
  function beam(at, x, y, width, height, depth, color, lit = false, tilt = 0) {
    const { p, dir } = track(at, roadOffset(x), y);
    const rotation = new T.Quaternion().setFromEuler(
      new T.Euler(0, Math.atan2(-dir.x, -dir.z), tilt, "YXZ"),
    );
    sets[+lit].push([
      new T.Matrix4().compose(p, rotation, new T.Vector3(width, height, depth)),
      new T.Color(color),
    ]);
  }
  for (let s = 0; s < length; s += 24) {
    const side = (s / 24) % 2 ? 1 : -1;
    if (port) {
      const colors = [0x225471, 0xb74629, 0x365155, 0xdda143];
      for (let i = 0; i < 2; i++)
        for (let h = 0; h < 1 + ((s / 24 + i) % 3); h++) {
          const at = s + i * 10;
          beam(at, 12, 1 + h * 2.65, 4, 2.55, 9.6, colors[(s / 24 + i + h) % 4]);
          for (let j = 0; j < 10; j++)
            beam(at - 4.5 + j, 9.96, 1 + h * 2.65, 0.12, 2.31, 0.15, 0x202c3c);
        }
      if (s % 144 === 0) {
        for (const d of [-1, 1]) {
          beam(s + d * 3, -14, 8, 1, 23, 1, 0xe46521);
          beam(s + d * 3, -14, 20, 15, 1, 1, 0xdf6024);
          beam(s + d * 3, -14, 24, 0.54, 16, 0.72, 0xe46521, false, 0.68);
          beam(s + d * 3, -8.9, 30, 0.58, 0.53, 0.58, 0xff483c, true);
        }
        beam(s, -14, 14, 5, 3.7, 8, 0x253753);
        beam(s, -11.47, 14, 0.14, 1.3, 6.6, 0xffd490, true);
      }
    } else {
      for (let i = 0; i < 6; i++) {
        const at = s + i * 4;
        beam(at, side * 7.9, 0.18, 1.5, 0.83 + 0.26 * Math.cos(at), 4.6, 0xd8ecff);
      }
    }
    beam(s, side * 7.75, 3.3, 0.16, 6.6, 0.16, 0x293947);
    beam(s, side * 6.55, 6.55, 2.61, 0.18, 0.32, 0x4b5560);
    beam(s, side * 5.79, 6.39, 1.44, 0.13, 0.37, port ? 0x76faff : 0xffe496, true);
  }
  for (const [begin, end] of port
    ? [
        [0.12, 0.157],
        [0.48, 0.53],
        [0.78, 0.81],
      ]
    : [
        [0.31, 0.37],
        [0.62, 0.66],
      ]) {
    for (let s = begin * length; s < end * length; s += 6) {
      for (const side of [-1, 1]) {
        beam(s, side * 7.8, 3.8, 0.75, 8, 0.69, 0x475163);
        beam(s, side * 6.6, 7.38, 1.42, 0.24, 0.37, port ? 0xff682d : 0x8bfaff, true);
      }
      beam(s, 0, 8, 17 + extra * 2, 0.87, port ? 1.6 : 7.5, port ? 0x364761 : 0x8198af);
    }
  }
  sets.forEach((list, i) => {
    const m = new T.InstancedMesh(
      new T.BoxGeometry(),
      i ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial(),
      list.length,
    );
    list.forEach(([matrix, color], j) => {
      m.setMatrixAt(j, matrix);
      m.setColorAt(j, color);
    });
    scene.add(m);
  });
}
