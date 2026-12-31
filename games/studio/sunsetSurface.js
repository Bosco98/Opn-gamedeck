import * as T from "three";

// Coordinates match the road ribbon. Use this same field for wheel hits and
// the reflection texture, including the irregular edges of each pool.
export const period = 88;
const pools = [
  [1.4, 9, 1.35, 2.6],
  [-3.8, 16, 1.15, 4.8],
  [3.3, 26, 1.7, 3],
  [-1.2, 36, 2.15, 2.4],
  [-4.1, 45, 0.85, 4],
  [2, 58, 1.85, 3.3],
  [-3.3, 66, 1.48, 3.3],
  [4.2, 74, 0.76, 6],
  [0.3, 81, 1.4, 2.8],
];
export function waterAt(x, s) {
  if (Math.abs(x) >= 5.05) return 0;
  const z = s - period * Math.floor(s / period);
  let depth = 0;
  for (const [a, b, w, h] of pools) {
    if (Math.abs(z - b) > h * 1.3) continue;
    const r = ((x - a) / w) ** 2 + ((z - b) / h) ** 2;
    const seam =
      0.15 * Math.sin(5 * x + z * 3) +
      0.11 * Math.sin(z * 9 - x * 2) +
      0.065 * Math.cos(19 * x + 12 * z);
    depth = Math.max(depth, 1 - 1.25 * r + seam);
  }
  return Math.min(1, depth * 2.6);
}
export function poolMask() {
  const w = 192,
    h = 1536,
    data = new Uint8Array(w * h);
  for (let i = 0; i < data.length; i++)
    data[i] = Math.round(
      255 *
        waterAt(
          (((i % w) + 0.5) / w - 0.5) * 10.1,
          ((Math.floor(i / w) + 0.5) * period) / h,
        ),
    );
  const map = new T.DataTexture(data, w, h, T.RedFormat);
  map.wrapT = T.RepeatWrapping;
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

// Each quad expands in camera space. Drops rise and fall under gravity,
// while fine dust slows down, spreads and fades in the rider's wake.
export function wheelSpray(scene, cx, cy, wet, contact) {
  const count = 480;
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1));
  const state = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const origin = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const motion = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  geo.setAttribute("life", state);
  geo.setAttribute("origin", origin);
  geo.setAttribute("velocity", motion);
  geo.instanceCount = 0;
  const mat = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 life;
      attribute vec3 origin,velocity;
      uniform float time;
      varying vec3 tint;
      varying float opacity;
      varying vec2 coord;
      void main(){
        float t=max(0.,time-life.x), a=clamp(t/life.y,0.,1.);
        float water=life.z;
        vec3 pos=origin+velocity*mix((1.-exp(-4.*t))*.25,t,water);
        pos.y-=water*5.8*t*t;
        float size=life.w*mix(.32+1.7*a,1.-.45*a,water);
        vec4 mv=modelViewMatrix*vec4(pos,1.);
        vec2 streak=normalize(vec2(velocity.x,velocity.y-11.6*t+.001));
        vec2 spray=vec2(streak.y,-streak.x)*position.x*.57+streak*position.y*1.75;
        mv.xy+=mix(position.xy,spray,water)*size;
        gl_Position=projectionMatrix*mv;
        coord=uv*2.-1.;
        tint=mix(vec3(1.,.51,.23),mix(vec3(.48,.68,.95),vec3(1.,.89,.72),fract(life.w*78.)),water);
        opacity=(1.-a)*mix(.21,.86,water)*smoothstep(.35,1.1,-mv.z);
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying float opacity;
      varying vec2 coord;
      void main(){
        float d=dot(coord,coord);
        gl_FragColor=vec4(tint,opacity*pow(max(0.,1.-d),2.));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);
  let next = 0;
  return (riders, t) => {
    mat.uniforms.time.value = t;
    for (const p of riders) {
      const rolling = wet && !p.h && !p.fall;
      const left = rolling ? waterAt(p.x - 0.135, p.s - 0.32) : 0;
      const right = rolling ? waterAt(p.x + 0.135, p.s - 0.32) : 0;
      const depth = Math.max(left, right);
      if (depth > 0.18 && !p.inWater && !p.finish)
        contact?.("splash", Math.min(1, p.v / 20));
      p.inWater = depth > 0.18;
      if (p.h || p.fall || p.finish) continue;
      const speed = Math.min(1, p.v / 24);
      const skid = Math.max(
        p.slide,
        p.slip,
        p.scrape ? 1 : 0,
        p.landing > 0.15 ? 1 : 0,
      );
      const grit = Math.abs(p.x) > 4.45 ? 0.8 : 0;
      const rate = p.inWater
        ? (12 + depth * 16 + skid * 8) * speed
        : (0.035 + skid * 6 + grit * 4) * speed;
      p.emission = (p.emission || 0) + rate;
      while (p.emission >= 1) {
        p.emission--;
        const i = next++ % count,
          side =
            p.inWater && left <= 0.18
              ? 1
              : p.inWater && right <= 0.18
                ? -1
                : next % 2
                  ? 1
                  : -1,
          r = Math.random();
        const splash = p.inWater;
        const kick =
          (splash ? 1.25 + 2.65 * r : 0.7 + 1.4 * r) * (0.6 + speed * 0.6);
        const s = p.s - 0.32 - Math.random() * 0.17;
        origin.setXYZ(
          i,
          cx(s) +
            p.x +
            side * 0.135 +
            (splash ? 0 : (Math.random() - 0.5) * 0.34),
          cy(s) + 0.053,
          -s,
        );
        const carry = p.v * (splash ? 0.16 + Math.random() * 0.52 : 0.24);
        const slope = (cx(s + 1) - cx(s - 1)) * 0.5;
        motion.setXYZ(
          i,
          side * (0.9 + Math.random() * (splash ? 5.1 : 4.2)) +
            p.vx * 0.32 +
            slope * carry,
          kick,
          -carry,
        );
        state.setXYZW(
          i,
          t,
          splash ? kick / 5.8 : 0.38 + r * 0.34,
          +splash,
          splash ? 0.015 + Math.random() * 0.053 : 0.48 + Math.random() * 0.81,
        );
      }
    }
    geo.instanceCount = Math.min(next, count);
    state.needsUpdate = origin.needsUpdate = motion.needsUpdate = true;
  };
}
