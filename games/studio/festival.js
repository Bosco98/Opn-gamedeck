import * as T from "three";
export const routes = ["Canyon Bloom", "Pearl Inlet", "Orchard Rise"];
export const drivers = [
  "Pip",
  "Mochi",
  "Basil",
  "Nova",
  "Chai",
  "Dash",
  "Pepper",
  "Sunny",
];
export const chassis = ["Comet", "Bumble", "Manta"];
export const paintwork = [
  "#ff4823",
  "#ff65b6",
  "#83d022",
  "#956eff",
  "#ffb121",
  "#24bdff",
  "#435070",
  "#ffcb29",
];
export const calendar = () => ({
  driver: [0, 1],
  kart: 0,
  circuit: 0,
  laps: 2,
});
export function order(entry) {
  return [
    ...entry.driver,
    ...drivers.map((_, i) => i).filter((i) => !entry.driver.includes(i)),
  ];
}
export function ribbon(circuit, s) {
  const t = (Math.PI * s) / 396;
  return circuit === 0
    ? 18 * Math.sin(3 * t) + 8 * Math.cos(6 * t) + 4 * Math.sin(8 * t)
    : circuit === 1
      ? 22 * Math.cos(2 * t) + 9 * Math.cos(5 * t) - 4 * Math.cos(9 * t)
      : 12 * Math.sin(6 * t) + 13 * Math.sin(2 * t);
}
export function grade(circuit, s) {
  const t = (Math.PI * s) / 396;
  return circuit === 0
    ? 4 * Math.sin(3 * t) + 1.85 * Math.cos(7 * t)
    : circuit === 1
      ? 2 * Math.sin(4 * t) + 1.2 * Math.cos(8 * t)
      : 3 * Math.sin(5 * t);
}
export function gates({ scene, cx, cy, length, finish, mesh, box }) {
  const dark = 0x221d42,
    coral = 0xff492d,
    cream = 0xffebba;
  for (let s = length; s <= finish; s += length)
    for (let j = -7; j < 7; j++)
      for (let k = 0; k < 2; k++)
        mesh(
          null,
          box,
          (j + k) % 2 ? dark : cream,
          cx(s + k) + j + 0.5,
          cy(s + k) + 0.035,
          -s - k,
          1,
          0.04,
          1,
        );
  for (let s = 17; s < finish; s += length) {
    const x = cx(s),
      y = cy(s);
    for (const f of [-1, 1]) {
      const a = x + f * 6.95;
      mesh(null, box, dark, a, y + 2.45, -s, 0.68, 5, 1.05);
      mesh(null, box, coral, a, y + 2.6, -s + 0.5, 0.5, 4.8, 0.21);
      mesh(null, box, cream, a, y + 2.4, -s + 0.63, 0.12, 3.6, 0.12);
      mesh(
        null,
        box,
        dark,
        a - f * 0.97,
        y + 5.5,
        -s,
        0.74,
        3.4,
        1,
        -0,
        0,
        f * 0.81,
      );
      mesh(
        null,
        box,
        coral,
        a - f * 0.97,
        y + 5.5,
        -s + 0.48,
        0.52,
        3.35,
        0.24,
        0,
        0,
        f * 0.81,
      );
    }
    mesh(null, box, dark, x, y + 6.5, -s, 11.8, 1.2, 1.14);
    for (let j = -9; j < 9; j++)
      for (let k = 0; k < 2; k++)
        mesh(
          null,
          box,
          (j + k) % 2 ? dark : cream,
          x + (j + 0.5) * 0.61,
          y + 6.27 + k * 0.47,
          -s + 0.58,
          0.61,
          0.48,
          0.05,
        );
    for (const h of [5.83, 7.17])
      mesh(null, box, coral, x, y + h, -s, 12, 0.16, 1.18);
  }
}
export function tokens() {
  const core = new T.OctahedronGeometry(0.69, 1);
  const hoop = new T.TorusGeometry(0.77, 0.057, 6, 32);
  const glow = new T.MeshBasicMaterial({ color: 0xfffbad });
  const gem = new T.MeshStandardMaterial({
    color: 0x11cfbb,
    emissive: 0x086982,
    roughness: 0.18,
    metalness: 0.38,
    flatShading: true,
  });
  const halo = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;void main(){vec2 d=v-.5;gl_FragColor=vec4(.05,.75,1.,exp(-14.*dot(d,d)));}`,
  });
  const plane = new T.PlaneGeometry(3, 3);
  return (g) => {
    const orb = new T.Mesh(core, gem),
      ring = new T.Mesh(hoop, glow),
      light = new T.Mesh(plane, halo);
    g.add(orb, ring, light);
    light.position.z = 0.46;
    ring.rotation.x = 0.54;
  };
}

// Every circuit has a timed high-speed sector. Its slick racing line
// changes sides halfway through, leaving a full-width escape lane.
export function sectors({ scene, finish, cx, cy, circuit, mesh, box }) {
  const color = [0xfd8726, 0x30ddff, 0x89e819][circuit];
  const start = [215, 300, 385][circuit];
  const lane = (t) => -2.65 * Math.cos((Math.PI * t) / 173);
  const clock = { value: 0 };
  const track = new T.ShaderMaterial({
    uniforms: { clock, tint: { value: new T.Color(color) } },
    vertexShader: `varying vec2 flow;void main(){flow=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 flow;
 uniform float clock;uniform vec3 tint;
 void main(){
 float x=flow.x,y=flow.y;
 float u=sin(y*4.+clock*7.+sin(x*15.+y)*1.5)+.5*sin(x*19.+y*6.+clock*5.);
 float edge=smoothstep(.39,.51,abs(x-.5)+u*.028);
 float ripple=smoothstep(.7,1.5,u);
 vec3 paint=mix(tint*.32,tint,.48+.27*u);
 gl_FragColor=vec4(mix(paint,vec3(1.),edge*.89+ripple*.27),1.);
 #include <colorspace_fragment>
 }`,
  });
  for (let lap = 0; lap < finish; lap += 792) {
    const points = [],
      index = [],
      uv = [];
    for (let t = 0; t <= 173; t++) {
      const s = start + lap + t,
        x = cx(s) + lane(t),
        y = cy(s);
      uv.push(0, t, 1, t);
      points.push(x - 1.85, y + 0.049, -s, x + 1.85, y + 0.049, -s);
      if (t) {
        const i = t * 2;
        index.push(i - 2, i - 1, i, i, i - 1, i + 1);
      }
      if (t % 13 === 0) {
        for (const sign of [-1, 1]) {
          const side = cx(s) + sign * 7.28;
          mesh(null, box, 0x162542, side, y + 2, -s, 0.26, 4.6, 0.33);
          mesh(null, box, color, side, y + 3.4, -s, 0.64, 1.7, 0.38);
          mesh(null, box, 0xfffcda, side, y + 3.6, -s + 0.21, 0.66, 0.22, 0.08);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const stripe = new T.Mesh(geo, track);
    stripe.receiveShadow = true;
    scene.add(stripe);
  }
  return (p, time) => {
    clock.value = time;
    const t = (p.s % 792) - start;
    p.warning =
      t >= -85 && t < 0
        ? "Slick ahead · Use dry edges"
        : t >= 0 && t < 173
          ? [
              "Solar rush · Slick strip",
              "Avoid flooded lane",
              "Cider rush · Slick strip",
            ][circuit]
          : "";
    p.slick = t >= 0 && t < 173 && Math.abs(p.x - lane(t)) < 1.85 && p.h < 0.06;
  };
}
export function guard(rig) {
  const orb = new T.Mesh(
    new T.SphereGeometry(1.79, 26, 16),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying float edge;void main(){vec4 v=modelViewMatrix*vec4(position,1.);edge=1.-abs(dot(normalMatrix*normal,normalize(v.xyz)));gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying float edge;void main(){gl_FragColor=vec4(.25,.92,1.,.045+pow(edge,2.4));}`,
    }),
  );
  orb.position.y = 1.05;
  orb.visible = false;
  rig.add(orb);
  return orb;
}
