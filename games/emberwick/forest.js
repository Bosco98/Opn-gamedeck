import { lighting, castLight } from "./lanterns.js";
import * as T from "three";
let seed = 938444;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const cube = new T.BoxGeometry();
// Static blocks use vertex lighting. The nearest fire illuminates the arch and
// the lip of the next platform without adding a point light per platform.
const mat = new T.ShaderMaterial({
  uniforms: {
    ...lighting,
    ember: { value: new T.Vector3() },
    flameColor: { value: new T.Color() },
    flicker: { value: 1 },
  },
  vertexShader: `
    ${castLight}
    uniform vec3 ember;
    uniform vec3 flameColor;
    uniform float flicker;
    varying vec3 tint;
    varying vec3 world;
    varying vec3 local;
    varying vec3 palette;
    varying vec2 face;
    void main(){
      mat4 transform = modelMatrix * instanceMatrix;
      palette=instanceColor;
      local=(instanceMatrix*vec4(position,1.)).xyz;
      face=uv;
      world = (transform * vec4(position,1.)).xyz;
      vec3 n = normalize(mat3(transform)*normal);
      vec3 v = ember-world;
      vec3 reach = vec3(v.x,min(2.0,v.y),v.z+.95);
      float d = dot(reach,reach);
      float lit = max(.0,dot(n,normalize(reach)));
      float proximity = 1./(d+1.);
      vec3 moon = vec3(.14,.22,.36) + vec3(.28,.37,.5)*max(0.,dot(n,normalize(vec3(-.3,.75,-.65))));
      float back = smoothstep(1.8,5.,-world.z);
      float height = 1.-smoothstep(3.,9.,abs(v.y));
      float light = (4.+34.*lit)*proximity*height;
      float rim = 1.-smoothstep(.0,.58,abs((instanceMatrix*vec4(position,1.)).y));
      light += (1.-back)*rim*(2.+6.*lit)*exp(-abs(v.x)*.55);
      light *= 1.-back*.75;
      // Extend the low-angle firelight across the receding viaduct.
      vec3 arch = vec3(v.x-.3,v.y,-world.z-5.);
      float distanceToArch=dot(arch,arch);
      light += (3.+54.*lit)*back/(distanceToArch+6.);
      vec3 radiation = flameColor*light*flicker*.65+fireLight(world,n);
      tint = instanceColor*(moon*(1.-back*.68) + radiation);
      float fogBank = (.5+.5*sin(world.x*1.9+world.y))*smoothstep(4.,10.,-world.z)*(1.-smoothstep(-1.,4.,world.y));
      tint = mix(tint,vec3(.046,.116,.207),fogBank*.34);
      vec4 view = viewMatrix*vec4(world,1.);
      float air = smoothstep(16.,35.,-view.z);
      tint=mix(tint,vec3(.006,.022,.052),air*.84);
      gl_Position = projectionMatrix*view;
    }`,
  fragmentShader: `
    varying vec3 tint;
    varying vec3 world;
    varying vec3 local;
    varying vec3 palette;
    varying vec2 face;
    void main(){
      // Wear moves with the block, including on the moving lifts.
      vec3 grain = floor(local*18.);
      vec3 p = fract(grain*.1031);
      p+=dot(p,p.yzx+33.33);
      float noise = fract((p.x+p.y)*p.z);
      vec2 edge=min(face,1.-face);
      float margin=min(edge.x,edge.y);
      vec3 texel=tint*(.8+.4*noise);
      bool rock=palette.b>=palette.r*.9 && palette.r>.039;
      if(rock){
        float chip=step(margin,.07*noise);
        texel*=mix(1.,noise>.7?1.43:.37,chip);
        float seam=step(margin,.014);
        texel*=1.-seam*.54;
        float lichen=sin(local.x*7.+noise)*cos(local.y*12.+local.x*3.);
        if(lichen>.72 && noise>.41)texel*=vec3(.88,1.24,.42);
      } else {
        texel*=.8+.2*step(.24,noise);
      }
      gl_FragColor=vec4(texel,1.);
      #include <colorspace_fragment>
    }`,
});
export function illuminate(p, t) {
  mat.uniforms.ember.value.set(p.x, p.y + 1.42, 0.1);
  mat.uniforms.flameColor.value.setHex(p.slot ? 0x38ceff : 0xffa42e);
  mat.uniforms.flicker.value = 1 + 0.07 * Math.sin(t * 11) + 0.04 * Math.sin(t * 15);
}

const masonry = ["#4d4547", "#4b4f55", "#595253", "#494449", "#514e52"];
const leaves = ["#385128", "#6f762d", "#536039", "#34432d", "#728140"];
function batch(scene) {
  const matrices = [],
    colors = [],
    object = new T.Object3D();
  function add(x, y, z, w, h, d, color, rz = 0, ry = 0) {
    object.position.set(x, y, z);
    object.scale.set(w, h, d);
    object.rotation.set(0, ry, rz);
    object.updateMatrix();
    matrices.push(object.matrix.clone());
    colors.push(new T.Color(color));
  }
  function ivy(x, y, z, h) {
    for (let j = 0; j < h; j += 0.11) {
      add(x + 0.04 * Math.sin(j * 6), y - j, z, 0.046, 0.15, 0.05, "#354220");
      if (rnd() < 0.57)
        add(x + rnd() * 0.15 - 0.075, y - j, z + 0.03, 0.1, 0.15, 0.07, pick(leaves), rnd() - 0.5);
    }
  }
  function finish() {
    const m = new T.InstancedMesh(cube, mat, colors.length);
    matrices.forEach((matrix, i) => {
      m.setMatrixAt(i, matrix);
      m.setColorAt(i, colors[i]);
    });
    scene.add(m);
    return m;
  }
  return { add, ivy, finish };
}
export function aqueduct(scene) {
  // Unevenly weathered piers support a vaulted arcade. Its course bends in depth.
  for (let k = -4; k <= 25; k++) {
    const { add, ivy, finish } = batch(scene);
    const x = k * 9 + 5.8,
      z = -12 + Math.sin(k * 0.62) * 5,
      slope = Math.cos(k * 0.62) * 0.34;
    const y = 2.6 + Math.sin(k * 0.48) * 1.4;
    for (let j = 0; j < 15; j++) {
      for (let i = 0; i < 3; i++) {
        add(-0.79 + i * 0.79, y - j * 0.71, 0, 0.78, 0.697, 2 + rnd() * 0.3, pick(masonry));
      }
      if (j === 1 || j === 9) {
        add(0, y - j * 0.71, 0, 2.83, 0.43, 2.75, "#424248");
        for (let i = 0; i < 27; i++)
          add(rnd() * 2.8 - 1.4, y - j * 0.71 + 0.25, 1.32, 0.22, rnd() * 0.26, 0.24, pick(leaves));
        for (let i = 0; i < 6; i++) ivy(rnd() * 2.6 - 1.3, y - j * 0.71, 1.42, rnd() * 2.2);
      }
    }
    for (let i = 0; i < 23; i++) {
      const a = ((i + 0.5) * Math.PI) / 23;
      add(
        4.5 + 3.85 * Math.cos(a),
        y + 3.85 * Math.sin(a),
        0,
        0.57,
        1.13,
        2.08 + rnd() * 0.11,
        pick(masonry),
        a - Math.PI / 2,
      );
    }
    for (let i = 0; i < 18; i++) {
      const u = i * 0.52,
        h = 4.73 - Math.sqrt(Math.max(0, 4.27 ** 2 - (u - 4.5) ** 2));
      add(u, y + 4.73 - h / 2, 0, 0.54, h, 1.92, "#363840");
      add(u, y + 4.73, 0, 0.51, 0.25, 2.37, pick(masonry));
      for (let j = 0; j < 3; j++)
        add(u + rnd() * 0.4, y + 4.91, 1.15, 0.33, rnd() * 0.32, 0.31, pick(leaves));
      if (rnd() < 0.6) ivy(u, y + 4.9, 1.25, rnd() * 2.1);
    }
    const m = finish();
    m.position.set(x, y * 0.02, z);
    m.rotation.y = -slope;
    m.rotation.z = 0.071 * Math.cos(k * 0.48);
  }
}
export function platform(scene, s) {
  const { add, ivy, finish } = batch(scene);
  const length = s.end - s.x,
    lift = s.kind === "lift";
  for (let i = 0; i < (lift ? 2 : 7); i++) {
    let x = 0;
    while (x < length) {
      const w = Math.min(length - x, 0.48 + rnd() * 0.58);
      const z = 1.21 + rnd() * 0.17;
      add(x + w / 2, -0.32 - i * 0.64, 0, Math.max(0.01, w - 0.018), 0.615, z * 2, pick(masonry));
      if (x === 0 || x + w === length) {
        for (let k = 0; k < 4; k++) {
          const side = x === 0 ? 0 : length;
          add(
            side,
            -0.32 - i * 0.64,
            -0.95 + 0.64 * k,
            0.03 + rnd() * 0.12,
            0.6,
            0.623,
            pick(masonry),
          );
        }
      }
      for (let j = 0; j < 3; j++)
        add(
          x + rnd() * w,
          -i * 0.64 - rnd() * 0.56,
          z,
          0.04 + rnd() * 0.15,
          0.05 + rnd() * 0.07,
          0.02,
          pick(masonry),
        );
      if (i === 0) {
        for (let j = 0; j < 4; j++)
          add(
            x + w / 2,
            -0.035,
            -0.99 + j * 0.66,
            Math.max(0.01, w - 0.02),
            0.12 + rnd() * 0.044,
            0.64,
            pick(masonry),
          );
        add(x + w / 2, -0.135, z, w - 0.01, 0.16, 0.12, lift ? "#39e6f9" : pick(masonry));
        if (!lift && rnd() < 0.72) ivy(x + w / 2, -0.18, z + 0.08, 0.6 + rnd() * 2.52);
      }
      x += w;
    }
  }
  if (!lift) {
    for (let j = 0; j < length * 19; j++) {
      const x = rnd() * length,
        z = rnd() < 0.7 ? 1.32 : -1.11;
      add(
        x,
        -rnd() * 0.13,
        z + rnd() * 0.12,
        0.05 + rnd() * 0.18,
        0.12 + rnd() * 0.22,
        0.18,
        pick(leaves),
        rnd() - 0.5,
      );
    }
    for (let j = 0; j < length * 0.64; j++) {
      const x = rnd() * length;
      for (let k = 0; k < 5; k++) {
        const u = x + rnd() * 0.47 - 0.24;
        add(
          u,
          0.035,
          rnd() * 1.97 - 0.99,
          0.045 + rnd() * 0.12,
          0.054 + rnd() * 0.07,
          0.12,
          pick(masonry),
          rnd() * 0.5,
        );
      }
    }
    for (let j = 0; j < length * 1.12; j++) {
      const x = rnd() * length;
      for (let k = -3; k <= 3; k++) {
        const h = (0.36 + rnd() * 0.58) * (1 - Math.abs(k) * 0.12);
        const bend = -k * 0.34;
        const z = -1.13 + rnd() * 0.25;
        add(x + k * 0.071, h * 0.37, z, 0.05, h, 0.06, pick(leaves), bend);
        for (let j = 1; j <= 3; j++)
          add(
            x + k * 0.071 - Math.sin(bend) * h * 0.12 * j,
            h * 0.37 + Math.cos(bend) * h * 0.12 * j,
            z,
            0.12,
            h * 0.13,
            0.1,
            pick(leaves),
            bend - 0.38,
          );
      }
    }
  }
  return finish();
}
export function woods(scene) {
  // A tree is a small collection of angular branches and clustered leaf voxels.
  const bark = ["#261b1b", "#2f2421", "#342924", "#251c1d"];
  for (let i = 0; i < 11; i++) {
    const { add, finish } = batch(scene);
    function branch(x, y, z, a, w, len, depth) {
      for (let j = 0; j < 6; j++) {
        const h = len / 6;
        x -= Math.sin(a) * h;
        y += Math.cos(a) * h;
        add(x, y, z, w, h * 1.7, w, pick(bark), a);
        for (let k = 0; k < 5; k++)
          add(x + (rnd() - 0.5) * w, y, z + w / 2, w * 0.17, h * rnd(), w * 0.09, pick(bark), a);
        a += rnd() * 0.34 - 0.17;
        w *= 0.945;
      }
      if (depth) {
        branch(x, y, z, a - 0.62, w * 0.83, len * 0.81, depth - 1);
        branch(x, y, z + 0.25, a + 0.57, w * 0.72, len * 0.75, depth - 1);
      } else {
        for (let k = 0; k < 62; k++) {
          const dx = rnd() * 4.8 - 2.4,
            dy = rnd() * 2 + dx * dx * 0.19;
          add(
            x + dx,
            y + dy,
            z + rnd(),
            0.16 + rnd() * 0.26,
            0.11 + rnd() * 0.21,
            0.28,
            pick(["#243321", "#16291b", "#243626", "#3a4723"]),
            rnd() - 0.5,
          );
        }
      }
    }
    add(0, -7.5, 0, 2.18, 12.1, 2.04, pick(bark), -0.09);
    branch(0, -3, 0, -0.24, 2.05, 4.75, 2);
    const tree = finish();
    tree.position.set(i * 22 - 3, 2.68, -3 - rnd() * 3);
    tree.scale.x = i % 2 ? -1 : 1;
  }
}
