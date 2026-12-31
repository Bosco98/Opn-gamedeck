import * as T from "three";

const capacity = 640;
const dirt = {
  rally: 0xffead2,
  timber: 0xffbb77,
  terrace: 0xffdef0,
  pass: 0xffd398,
};

export function dust({ scene, game, cx, cy }) {
  const kart = game === "rally",
    skate = game === "terrace";
  const rolling = { rally: 1.5, timber: 3.1, terrace: 1.25, pass: 2.2 }[game];
  const powder = new T.Color(dirt[game]),
    mist = new T.Color(0xc1ecff);
  const spark = new T.Color(0xffab29),
    hot = new T.Color(0xfff696);
  const jet = new T.Color(0x61faff),
    drop = new T.Color(0xf3fcff);

  // One draw per camera. Project streaks into each player's view independently.
  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  function channel(name, size) {
    const attr = new T.InstancedBufferAttribute(
      new Float32Array(capacity * size),
      size,
    );
    geometry.setAttribute(name, attr.setUsage(T.DynamicDrawUsage));
    return attr;
  }
  const center = channel("origin", 4),
    tint = channel("tint", 4),
    trail = channel("trail", 3);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 origin, tint;
      attribute vec3 trail;
      varying vec4 shade;
      varying vec2 local;
      varying float hard;
      void main(){
        vec4 p = modelViewMatrix * vec4(origin.xyz,1.);
        vec2 v = (modelViewMatrix * vec4(trail,0.)).xy;
        float len = length(v);
        vec2 dir = len > .0001 ? v / len : vec2(1.,0.);
        hard = step(.0001,length(trail));
        local = position.xy;
        p.xy += dir * local.x * (origin.w + len)
              + vec2(-dir.y,dir.x) * local.y * origin.w;
        shade = tint;
        shade.a *= smoothstep(1.8,4.,-p.z) * (1.-smoothstep(35.,80.,-p.z));
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec4 shade;
      varying vec2 local;
      varying float hard;
      void main(){
        float r = dot(local,local);
        float fade = 1.-smoothstep(.0,1.,r);
        gl_FragColor = vec4(shade.rgb,shade.a*mix(fade*fade,fade,hard));
        #include <colorspace_fragment>
      }`,
  });
  const cloud = new T.Mesh(geometry, material);
  cloud.frustumCulled = false;
  scene.add(cloud);

  const pool = Array.from({ length: capacity }, () => ({}));
  const history = new WeakMap();
  let count = (geometry.instanceCount = 0),
    time = 0;
  const rand = Math.random;
  function emit(p, prev, dt, wetAt) {
    const landing = prev.h > 0 && !p.h;
    if (p.h && !p.grind) return;
    const lateral = T.MathUtils.clamp((p.x - prev.x) / dt, -12, 12);
    const skid = Math.min(
      1,
      Math.max(
        p.charge > 0 ? 1 : 0,
        (Math.abs(lateral) - 3) / 7,
        (prev.v - p.v) / (35 * dt),
      ),
    );
    const wet = !p.grind && wetAt?.(p.x, p.s);
    const rate = p.grind
      ? 8
      : rolling + skid * 3 + (wet ? 2 : 0) + (p.boost > 0 ? 1 : 0);
    prev.credit += rate * p.v * dt;
    const burst = landing ? Math.round(8 + Math.min(14, Math.abs(p.vy))) : 0;
    const n = Math.floor(prev.credit) + burst;
    prev.credit %= 1;
    const yaw = p.root.rotation.y,
      sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    for (let i = 0; i < n && count < capacity; i++) {
      const a = pool[count++],
        impact = i < burst;
      const side = rand() < 0.5 ? -1 : 1;
      const back = impact ? (rand() - 0.5) * 1.6 : skate ? 0.55 : 0.85;
      const offset = side * (kart ? 0.8 : skate && !p.grind ? 0.21 : 0.06);
      const t = impact ? 0 : rand();
      const s = p.s - (p.s - prev.s) * t;
      a.x = cx(s) + p.x - lateral * dt * t + sin * back + cos * offset;
      a.z = -s + cos * back - sin * offset;
      a.y = cy(-a.z) + 0.1 + p.h;
      const sparks = p.grind || (p.charge > 0 && rand() < 0.35);
      const spray = wet && rand() < 0.6;
      const boost = !sparks && !wet && p.boost > 0 && rand() < 0.33;
      a.streak = sparks || spray || boost;
      a.color = sparks
        ? rand() < 0.5
          ? spark
          : hot
        : boost
          ? jet
          : spray
            ? drop
            : wet
              ? mist
              : powder;
      const spread =
        side * (0.5 + rand() * (impact || a.streak ? 5 : 1.8 + skid));
      const wake = p.v * (a.streak ? -0.12 : 0.24) * rand();
      a.dx = cos * spread - sin * wake - lateral * 0.2;
      a.dz = -sin * spread - cos * wake;
      a.dy = 0.6 + rand() * (a.streak || impact ? 4 : 1.6);
      a.life = a.streak ? 0.16 + rand() * 0.23 : 0.46 + rand() * 0.42;
      a.age = 0;
      a.size = a.streak
        ? 0.035 + rand() * 0.04
        : (0.16 + rand() * 0.17) * (1 + 0.5 * skid);
      a.alpha = a.streak ? 1 : 0.32 + 0.17 * skid + (impact ? 0.16 : 0);
    }
  }

  return function step(dt, all, wetAt) {
    if (!(dt > 0)) return;
    time += dt;
    const drag = Math.exp(-3 * dt);
    for (let i = count - 1; i >= 0; i--) {
      const a = pool[i];
      a.age += dt;
      if (a.age >= a.life) {
        pool[i] = pool[--count];
        pool[count] = a;
        continue;
      }
      if (a.streak) a.dy -= 20 * dt;
      else {
        // The slipstream decays into a shared crosswind as the plume rises.
        a.dx +=
          (1.4 * Math.sin(time * 2 + a.z * 0.4 + a.y) - a.dx) * (1 - drag);
        a.dy *= drag;
        a.dz *= drag;
      }
      a.x += a.dx * dt;
      a.z += a.dz * dt;
      a.y += a.dy * dt;
      const floor = cy(-a.z) + 0.04;
      if (a.y < floor) {
        a.y = floor;
        a.dy = Math.abs(a.dy) * 0.3;
      }
    }
    for (const p of all) {
      const prev = history.get(p) ?? {
        x: p.x,
        s: p.s,
        h: p.h,
        v: p.v,
        credit: 0,
      };
      emit(p, prev, dt, wetAt);
      prev.s = p.s;
      prev.x = p.x;
      prev.v = p.v;
      prev.h = p.h;
      history.set(p, prev);
    }
    for (let i = 0; i < count; i++) {
      const a = pool[i],
        age = a.age / a.life;
      const radius = a.size * (a.streak ? 1 - 0.6 * age : 1 + 3 * age);
      center.setXYZW(i, a.x, a.y, a.z, radius);
      tint.setXYZW(
        i,
        a.color.r,
        a.color.g,
        a.color.b,
        a.alpha * (1 - age) ** 2,
      );
      if (a.streak) trail.setXYZ(i, a.dx * 0.036, a.dy * 0.036, a.dz * 0.036);
      else trail.setXYZ(i, 0, 0, 0);
    }
    geometry.instanceCount = count;
    center.needsUpdate = tint.needsUpdate = trail.needsUpdate = true;
  };
}
