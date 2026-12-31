import * as T from "three";

// Each instance is one segment of a ribbon. Keep the original wear, then
// recycle the oldest live marks without allocating textures for a whole run.
export function wear({ scene, game, cx, cy, width, finish }) {
  const court = game === "nightshift";
  const kart = game === "rally",
    dirt = game === "timber",
    board = game === "terrace";
  const track = kart ? 0.805 : board ? 0.215 : 0;
  const radius = kart ? 0.18 : board ? 0.067 : dirt ? 0.15 : 0.086;
  const capacity = court ? 1024 : 4096 + Math.ceil(finish * 4);
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  function channel(name, size = 4) {
    const attr = new T.InstancedBufferAttribute(
      new Float32Array(capacity * size),
      size,
    );
    geometry.setAttribute(name, attr.setUsage(T.DynamicDrawUsage));
    return attr;
  }
  const start = channel("startMark"),
    end = channel("endMark"),
    edge = channel("edge", 2);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    defines: dirt ? { RUT: 1 } : {},
    vertexShader: `
      attribute vec4 startMark, endMark;
      attribute vec2 edge;
      varying vec3 mark;
      void main(){
        vec4 point = mix(startMark,endMark,position.y);
        point.xz += edge.xy * position.x;
        vec4 eye = modelViewMatrix * vec4(point.xyz,1.);
        mark = vec3(position.x,
                    -point.z, point.w * (1.-smoothstep(28.,63.,-eye.z)));
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec3 mark;
      void main(){
        float u = mark.x;
        float grain = fract(52.982 * fract(dot(floor(vec2(u*9.,mark.y*21.)),vec2(.0671,.00584))));
        float tread = .78 + .22*cos(u*16.);
        float alpha = mark.z * (1.-smoothstep(.48,1.,abs(u)+.18*(grain-.5)));
        vec3 ink = vec3(.012,.009,.014);
        #ifdef RUT
          float ridge = smoothstep(.47,.72,u+.16*(grain-.5));
          ink = mix(vec3(.055,.014,.006),vec3(.93,.52,.18),ridge);
          tread = .84 + .16*sin(mark.y*44.+abs(u)*4.);
        #endif
        gl_FragColor = vec4(ink, alpha * tread * (.65+.35*grain));
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  scene.add(mesh);
  let cursor = 0,
    permanent = 0;
  geometry.instanceCount = 0;
  function segment(x, z, xx, zz, dx, dz, a, b) {
    if (cursor === capacity) cursor = permanent;
    start.setXYZW(cursor, x, court ? 0.005 : cy(-z) + 0.009, z, a);
    end.setXYZW(cursor, xx, court ? 0.005 : cy(-zz) + 0.009, zz, b);
    edge.setXY(cursor++, dx, dz);
    geometry.instanceCount = Math.max(cursor, geometry.instanceCount);
  }
  let seed = 415;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function scuff(x, z, angle, length, strength) {
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    for (const r of [-0.044, 0.044]) {
      const sx = x - r * dz,
        sz = z + r * dx;
      segment(
        sx,
        sz,
        sx + dx * length,
        sz + dz * length,
        -dz * 0.05,
        dx * 0.05,
        strength,
        0,
      );
    }
  }
  if (court) {
    // Short, crossing heel drags concentrated in the paint and around the elbows.
    for (let i = 0; i < 100; i++) {
      const x = (i % 2 ? 1 : -1) * (8.6 - random() * 4.5);
      scuff(
        x,
        (random() + random() - 1) * 4.6,
        random() * 6.28,
        0.17 + random() * 0.58,
        0.14 + random() * 0.25,
      );
    }
  } else {
    // Faded arcs follow the road onto the inside of bends.
    for (let s = -4; s < finish; s += Math.floor(9 + random() * 16)) {
      const n = Math.floor(6 + random() * 12);
      const lane = (random() - 0.5) * width * 1.05;
      const bend = cx(s + n) + cx(s) - 2 * cx(s + n / 2);
      const sweep = T.MathUtils.clamp(1.4 * bend + random() - 0.5, -1, 1);
      const pressure = (dirt ? 0.44 : 0.2) + random() * 0.19;
      for (const offset of track ? [-track, track] : [0]) {
        let x = cx(s) + lane + offset,
          a = 0;
        for (let i = 1; i <= n; i++) {
          const curve = Math.sin((Math.PI * i) / n);
          const xx = cx(s + i) + lane + offset + curve * sweep;
          const b = pressure * curve * (0.65 + 0.35 * random());
          segment(x, -s - i + 1, xx, -s - i, radius * 1.17, 0, a, b);
          x = xx;
          a = b;
        }
      }
    }
  }
  permanent = cursor;
  const history = new WeakMap();
  return function update(dt, all) {
    if (!(dt > 0)) return;
    const first = cursor;
    for (const p of all) {
      let prev = history.get(p);
      if (!prev) {
        prev = { x: p.x, v: p.v, vx: p.vx, vz: p.vz, cool: 0, impact: 0 };
        history.set(p, prev);
      }
      if (court) {
        prev.cool -= dt;
        const force = Math.hypot(p.vx - prev.vx, p.vz - prev.vz) / dt;
        if (
          prev.cool <= 0 &&
          force > 24 &&
          Math.hypot(prev.vx, prev.vz) > 2 &&
          !(p.body?.position.y > 0.13)
        ) {
          scuff(
            p.x,
            p.z,
            Math.atan2(prev.vz, prev.vx),
            0.22 + Math.min(0.4, force * 0.005),
            0.48,
          );
          prev.cool = 0.35;
        }
        prev.vx = p.vx;
        prev.vz = p.vz;
        continue;
      }
      const slip = Math.max(
        (Math.abs(p.x - prev.x) / dt - 2) / 7,
        (prev.v - p.v - 12 * dt) / (32 * dt),
      );
      prev.x = p.x;
      prev.v = p.v;
      if (p.h > 0 || p.grind > 0) {
        prev.s = undefined;
        prev.impact = 1;
        continue;
      }
      const pressure = Math.min(
        1,
        Math.max(
          0,
          slip,
          prev.impact,
          p.charge > 0 ? 1 : p.boost > 0 ? 0.35 : 0,
        ),
      );
      prev.impact = Math.max(0, prev.impact - dt * 3);
      const alpha = (dirt ? 0.32 : 0.052) + pressure * (dirt ? 0.55 : 0.71);
      const yaw = p.root?.rotation.y ?? 0;
      const rear = kart ? 0.78 : board ? 0.515 : 0.76;
      const s = p.s - rear * Math.cos(yaw);
      const x = cx(p.s) + p.x + rear * Math.sin(yaw);
      if (prev.s !== undefined && Math.abs(s - prev.s) < 4) {
        if (Math.hypot(x - prev.worldX, s - prev.s) < 0.32) continue;
        // Project rear axle spacing onto transverse road sections.
        const span = track / Math.max(0.8, Math.cos(yaw));
        for (let side = track ? -1 : 1; side <= 1; side += 2) {
          segment(
            prev.worldX + side * prev.span,
            -prev.s,
            x + side * span,
            -s,
            radius,
            0,
            prev.alpha,
            alpha,
          );
        }
      }
      prev.s = s;
      prev.worldX = x;
      prev.alpha = alpha;
      prev.span = track / Math.max(0.8, Math.cos(yaw));
    }
    if (cursor !== first) {
      for (const attr of [start, end, edge]) {
        const size = attr.itemSize;
        if (cursor < first && first < capacity)
          attr.addUpdateRange(first * size, (capacity - first) * size);
        const from = cursor < first ? permanent : first;
        attr.addUpdateRange(from * size, (cursor - from) * size);
        // A suspended renderer may miss many simulation steps.
        if (attr.updateRanges.length > 16) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(permanent * size, (capacity - permanent) * size);
        }
        attr.needsUpdate = true;
      }
    }
  };
}
