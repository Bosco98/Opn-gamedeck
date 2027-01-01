import * as T from "three";
// Continuous silhouettes behind the race line. Nearest ridges catch the last sunlight.
export function ridge(scene: T.Scene) {
  const sky = new T.Group();
  scene.add(sky);
  for (let layer = 0; layer < 3; layer++) {
    const pos: number[] = [],
      colors: number[] = [],
      index: number[] = [];
    const n = 460;
    for (let k = 0; k <= n; k++) {
      const a = (2 * Math.PI * k) / n,
        phase = layer * 8;
      const peak =
        -91 -
        layer * 18 +
        26 * Math.cos(a * 9 + phase) +
        10 * Math.sin(a * 23 + phase) +
        4 * Math.cos(a * 46) +
        2 * Math.sin(a * 139);
      for (let j = 0; j <= 12; j++) {
        const d = 211 + layer * 66 - j * 2 + 4 * Math.cos(a * 83 + j * 0.38);
        const y = peak - j * 18 + 4 * Math.sin(k * 2.5 + j);
        pos.push(Math.sin(a) * d, y, Math.cos(a) * d);
        const col = new T.Color(
          j < 1.85 + 1.65 * Math.sin(a * 61) ? 0xffeade : 0x495a7e,
        ).lerp(new T.Color(0xffc3b7), layer * 0.19 + 0.21);
        colors.push(col.r, col.g, col.b);
        const v = pos.length / 3 - 1;
        if (k && j) index.push(v - 14, v - 1, v, v - 14, v, v - 13);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const rock = new T.Mesh(
      geo,
      new T.MeshLambertMaterial({
        vertexColors: true,
        flatShading: true,
        side: T.DoubleSide,
        fog: false,
      }),
    );
    sky.add(rock);
  }
  const water = new T.Mesh(
    new T.PlaneGeometry(890, 620, 170, 106),
    new T.MeshStandardMaterial({
      color: 0x207c97,
      roughness: 0.22,
      metalness: 0.28,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.09, -1330);
  scene.add(water);
  const clock = { value: 0 };
  water.material.onBeforeCompile = (s) => {
    s.uniforms.seconds = clock;
    s.vertexShader =
      "uniform float seconds;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 transformed.z+=.12*sin(position.x*.52+seconds*2.)+.09*cos(position.y*.46-seconds);`,
      );
    s.fragmentShader =
      "uniform float seconds;\n" +
      s.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
 normal=normalize(normal+vec3(.06*sin(vViewPosition.x*1.94+seconds),.1*cos(vViewPosition.z*4.-seconds*2.+sin(vViewPosition.x)),0.));`,
      );
  };
  return (x: number, y: number, s: number, t: number) => {
    sky.position.set(x * 0.74, y - 74 + Math.max(0, s - 380) * 0.16, -s);
    clock.value = t;
  };
}
