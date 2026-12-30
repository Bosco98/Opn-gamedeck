import { asphalt as halfWidth, roadOffset } from "./road.js";
import {roadside} from "./roadside.js";
import { waterline } from "./drainage.js";
import * as T from "three";
import { track, length, pads,routeIndex } from "./circuit.js";
import panoramaUrl from "./alpine/alpine.webp";

import stoneUrl from "./alpine/marble_cliff_04.webp";
import grassUrl from "./alpine/aerial_grass_rock.webp";
import asphaltUrl from "./alpine/asphalt_02.webp";

const loader = new T.TextureLoader();
function map(url) {
  const t = loader.load(url);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// A single batch per surface, UVs in metres along the road rather than world XZ.
class Surface {
  constructor(texture) {
    this.texture = texture;
    this.points = [];
    this.uv = [];
    this.colors = [];
  }
  face(a, b, c, d, tint, u = 0, v = 0, w = 1, h = 1) {
    const col = new T.Color(tint);
    for (const p of [a, b, c, c, d, a]) {
      this.points.push(p.x, p.y, p.z);
      this.colors.push(col.r, col.g, col.b);
    }
    this.uv.push(u, v, u, h, w, h, w, h, w, v, u, v);
  }
  add(scene, options = {}) {
    const g = new T.BufferGeometry();
    for (const [key, arr, n] of [
      ["position", this.points, 3],
      ["color", this.colors, 3],
      ["uv", this.uv, 2],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(arr, n));
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({ map: this.texture, vertexColors: true, side: T.DoubleSide, ...options }),
    );
    m.material.forceSinglePass = true;
    scene.add(m);
    return m;
  }
}

// Generate a cutout atlas for crossed, shaded fir branches.
function foliage(rand) {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 512;
  const ctx = c.getContext("2d");
  for (let variant = 0; variant < 3; variant++) {
    const center = 128 + variant * 256;
    ctx.fillStyle = "#362620";
    ctx.beginPath();
    ctx.moveTo(center - 6, 512);
    ctx.lineTo(center + 6, 512);
    ctx.lineTo(center, 5);
    ctx.fill();
    const count = [96, 115, 148][variant];
    for (let i = 0; i < count; i++) {
      const a = i / count,
        y = 440 - a * 423 + rand() * 9;
      const r = (variant === 1 ? Math.pow(1 - a, 0.82) : 1 - a) * 95 + 6;
      const x = (i % 2 ? -1 : 1) * (0.32 + rand() * 0.78) * r;
      const light = rand() * 0.72 + 0.17 * a + (i % 2 ? 0 : 0.24);
      for (let layer = 0; layer < 2; layer++) {
        const shade = light * (layer ? 0.95 : 0.45);
        ctx.strokeStyle = "rgb(" + [10 + shade * 74, 24 + shade * 83, 19 + shade * 40].join(",") + ")";
        ctx.lineWidth = layer ? 1.7 : 2.5;
        ctx.beginPath();
        const stem = rand() * 23 - 7;
        for (let k = 0; k < 49; k++) {
          const t = k / 49,
            bx = center + x * t,
            by = y + stem * t + 32 * t * (1 - t) - layer * 5;
          ctx.moveTo(bx, by);
          const size = rand() * (10 + 15 * (1 - a)) * (1 - 0.6 * t);
          ctx.lineTo(bx + Math.sign(x) * (rand() - 0.2) * size, by + (layer ? -1 : 1) * size);
        }
        ctx.stroke();
      }
    }
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

export function scenery(scene) {
  const snow=routeIndex===1,port=routeIndex===2;
  if(snow||port)roadside(scene,port);
  let seed = 31;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const panorama = map(panoramaUrl);

  const asphalt = new Surface(map(asphaltUrl)),
    stone = new Surface(map(stoneUrl)),
    grass = new Surface(map(grassUrl)),
    pines = new Surface(foliage(rand));
  const road = new Surface(null),
    rubber = new Surface(null);
  const shadow = new Surface(pines.texture);

  // Project the same fir silhouettes onto the ribbon. Subdivide along its slope.
  function treeShade(s, x, h, variant) {
    const { dir, right } = track(s);
    const sun = new T.Vector3(-0.33, 0.25, -0.94).normalize();
    const lateral = right.dot(sun),
      longitudinal = dir.dot(sun);
    if (x * lateral < 0) return;
    const cast = (dx, t) => track(s - longitudinal * h * t * 1.8 + dx, roadOffset(x) - lateral * h * t * 1.8, 0.083).p;
    for (let i = 0; i < 6; i++) {
      const l = i / 6,
        r = l + 1 / 6;
      shadow.face(
        cast(-h * 0.23, l),
        cast(-h * 0.23, r),
        cast(h * 0.23, r),
        cast(h * 0.23, l),
        0x061521,
        variant / 3,
        l,
        (variant + 1) / 3,
        r,
      );
    }
  }
  // Terrain and rail locations are authored relative to the old verge.
  // Pad positions and tire marks stay in absolute road coordinates.
  const pt = (s, x, y = 0) => track(s, roadOffset(x), y).p;
  const onRoad = (s, x, y = 0) => track(s, x, y).p;
  const quad = (...args) => road.face(...args);
  const strip = (s, e, x, z, y, h, tint, batch = road, point = pt) =>
    batch.face(point(s, x, y), point(e, x, y), point(e, z, h), point(s, z, h), tint, x / 6, s / 6, z / 6, e / 6);
  const count = routeIndex?976:600,
    step = length / count;
  const offset = (j) => Math.sin(j * 0.041) * 1.2 + Math.pow(Math.sin(j * 0.021 + 0.43), 4) * 12;
  const cliff = (j, k) => {
    j = (j + count) % count;
    const v = k / 10;
    const rough =
      Math.sin(0.126 * j + v * 4) + 0.43 * Math.sin(0.44 * j - v * 7) + 0.2 * Math.sin(j * 3 + v * 26);
    const rise = snow?19+9*Math.cos(j*.049):6.3 + 4.6 * Math.cos(j * 0.032) + 2 * Math.sin(j * 0.15);
    return pt(
      j * step,
      10 + offset(j) + v * 7.5 + rough * 1.32,
      v * rise - 0.7 + 0.37 * Math.sin(j * 2 + k * 8),
    );
  };
  function pine(base, h, variant = Math.floor(rand() * 3)) {
    if(port)return;
    const side = h * (0.185 + rand() * 0.16);
    const angle = rand() * 3,
      brightness = 0.56 + rand() * 0.8,
      lean = (rand() - 0.5) * h * 0.12;
    for (let i = 0; i < 2; i++) {
      const t = angle + i * Math.PI * 0.5;
      const p = (x, y) =>
        base.clone().add(new T.Vector3(x * Math.cos(t) + (lean * y) / h, y, x * Math.sin(t)));
      pines.face(
        p(-side, 0),
        p(-side, h),
        p(side, h),
        p(side, 0),
        new T.Color(i ? 0xfff3ce : 0xbbc9ec).multiplyScalar(brightness),
        variant / 3,
        0,
        (variant + 1) / 3,
        1,
      );
    }
  }
  const baked = new T.Color();
  for (let j = 0; j < count; j++) {
    const s = j * step,
      e = s + step;
    const asphaltUV = (t) => t / 11 + 0.038 * Math.sin(t * 0.046);
    asphalt.face(
      pt(s, -6),
      pt(e, -6),
      pt(e, 6),
      pt(s, 6),
      0xc5cee7,
      -0.83 * halfWidth / 6,
      asphaltUV(s),
      0.83 * halfWidth / 6,
      asphaltUV(e),
    );
    for (const sign of [-1, 1]) {
      const side = (x, z, y, h, t, b) => strip(s, e, x * sign, z * sign, y, h, t, b);
      side(5.72, 5.89, 0.026, 0.026, 0xf7efe0);
      side(6, 7, 0.016, 0.075, j % 4 < 2 ? 0xd53635 : 0xf4e9d9);
      side(7, 7.08, 0.066, 0, 0x777776);
      side(7, 10, 0, -0.24, 0xb4c88f, grass);
      if (sign === 1) side(10, 28, -0.24, -0.55, 0xb1c599, grass);
      else {
        side(10, 12, -0.24, -3, 0x637e60, grass);
        side(12, 23, -3, -22, 0x495d5a, stone);
        if (rand() < 0.33) pine(pt(s, -10.9 - rand(), -4.8), 3.7 + rand() * 2);
        // Break up the retaining slope with shrubs below the driver's sight line.
        const bankLevel = 0.55 + 0.45 * Math.sin(j * 0.17);
        pine(pt(s, -13 - bankLevel, -8 + bankLevel), 3.5 + bankLevel * 2.6);
        pine(pt(s, -11, -4.25), 2.5 + bankLevel * 1.7);
      }
      // Layered brushed steel, posts and reflectors.
      if (sign === -1) {
        // Lake-side concrete jersey barriers, wire fence and vertical stanchions.
        const paint = j % 6 < 3 ? 0xad3834 : 0xd4d6cf;
        side(7.14, 7.22, 0.01, 0.13, 0x26262b);
        side(7.22, 7.33, 0.13, 0.54, paint);
        side(7.33, 7.53, 0.54, 0.54, 0xe2ded3);
        side(7.41, 7.41, 0.9, 0.93, 0x657278);
        side(7.41, 7.41, 0.71, 0.73, 0x454b4d);
        side(7.41, 7.41, 1.1, 1.14, 0x95a1a9);
        if (j % 2 === 0) strip(s, s + 0.085, -7.39, -7.39, 0.52, 1.19, 0x38464a);
      } else if (Math.cos(j * 0.041) < -0.48) {
        side(7.21, 7.13, 0.22, 0.31, 0x59616c);
        side(7.13, 7.17, 0.31, 0.42, 0x99a5ac);
        side(7.17, 7.1, 0.42, 0.52, 0x606c79);
        side(7.1, 7.19, 0.52, 0.65, 0xc8d1d5);
        side(7.19, 7.33, 0.65, 0.65, 0xf7f5ef);
        if (j % 2 === 0) strip(s, s + 0.14, sign * 7.23, sign * 7.23, -0.1, 0.87, 0x434f5b);
        if (j % 8 === 0) strip(s, s + 0.14, sign * 7.18, sign * 7.18, 0.68, 0.81, 0xff932f);
        side(5.9, 7, 0.094, 0.094, 0x0f1c27, rubber);
      }
      for (let i = 0; i < 3; i++) {
        const x = 0.8 + 3.5 * i - 2.8 - Math.sin(s * 0.018 + i * 0.17) * 0.48;
        strip(s, e, x + sign * 0.81, x + sign * 1.1, 0.027, 0.027, 0x041022, rubber, onRoad);
      }
    }
    if(port)continue;
    for (let k = 0; k < 10; k++) {
      const a = cliff(j, k),
        b = cliff(j + 1, k),
        c = cliff(j + 1, k + 1),
        d = cliff(j, k + 1);
      const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
      const l =
        (0.26 + 0.56 * Math.max(0, n.dot(new T.Vector3(-0.63, -0.7, 0.3)))) *
        (0.64 + 0.36 * Math.sin(j * 0.164 + k * 0.112) ** 2);
      baked.set(0xc1d5ed).multiplyScalar(l);
      const patch =
        k > 7 || (k < 3 && Math.sin(j * 0.4 + k) > 0.12) || Math.cos(j * 0.133 + k * 0.48) > 0.86;
      const surface = patch ? grass : stone;
      surface.face(a, b, c, d, snow?0xf2faff:patch ? 0x8b995b : baked, k / 11, s / 17, (k + 1) / 11, e / 17);
    }
    const density = 0.63 + 0.37 * Math.sin(j * 0.071);
    if (rand() < density) pine(cliff(j, 8), 3 + rand() * 10);
    if (rand() < density) pine(cliff(j, 7), 1 + rand() * 4);
    if (rand() < density * 0.65) pine(pt(s, 9 + rand() * 2, -0.88), 1 + rand() * 2.5);
    if (rand() < density * 0.31 || j === 2 || j === 11) {
      const h = 6 + rand() * 11,
        x = 8.9 + rand() * 1.6,
        variant = Math.floor(rand() * 3);
      pine(pt(s, x, -0.68), h, variant);
      treeShade(s, x, h, variant);
    }
    if (rand() < 0.63) pine(pt(s, 20 + offset(j), -2), 9 + rand() * 14);
  }
  for (const [s, x] of pads) {
    strip(s - 4, s + 4, x - 1.65, x + 1.65, 0.05, 0.05, 0x00b9df, road, onRoad);
    for (let j = -4; j < 3; j += 2)
      for (const side of [-1, 1]) {
        const a = x + side * 1.45;
        quad(
          onRoad(s + j, a, 0.075),
          onRoad(s + j + 1, x, 0.075),
          onRoad(s + j + 1.7, x, 0.075),
          onRoad(s + j + 0.7, a, 0.075),
          0xe2ffff,
        );
      }
  }
  for (let i = 0; i < 4 * (halfWidth + 1); i++)
    for (let j = 0; j < 3; j++)
      strip(
        j * 0.5,
        j * 0.5 + 0.5,
        i * 0.5 - halfWidth - 1,
        i * 0.5 - halfWidth - 0.5,
        0.045,
        0.045,
        (i + j) % 2 ? 0x151718 : 0xffffff,
        road, onRoad,
      );
  const pavement = asphalt.add(scene, { color: 0xababc6 });
  const boundary = [];
  for (let j = 0; j < count; j++) {
    // Vertex order comes from Surface.face. Interpolate along each side independently.
    for (const index of [j, j + 1, j + 1, j + 1, j, j]) {
      boundary.push(waterline(index * step, -1), waterline(index * step, 1));
    }
  }
  pavement.geometry.setAttribute("shore", new T.Float32BufferAttribute(boundary, 2));
  const vehicle = Array.from({ length: 6 }, () => new T.Vector4());
  const brakes = Array(6).fill(0);
  pavement.material.onBeforeCompile = (shader) => {
    shader.uniforms.vehicle = { value: vehicle };
    shader.uniforms.braking = { value: brakes };
    shader.uniforms.lakeTime = waveTime;
    shader.vertexShader =
      "varying vec3 world; attribute vec2 shore; varying vec2 edge;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nworld=position;edge=shore;",
      );
    shader.fragmentShader =
      "varying vec3 world;varying vec2 edge;uniform vec4 vehicle[6]; uniform float braking[6],lakeTime;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
   vec3 view=normalize(world-cameraPosition);
   float lane=vMapUv.x*7.22891566;
   float grit=texture2D(map,vMapUv*.47).r;
   float mask=abs(lane)-(lane<0.?edge.x:edge.y)+.29*sin(world.x*5.+world.z*2.)+(grit-.135)*4.;
   float wet=smoothstep(-.18,.05,mask)*(1.-smoothstep(${halfWidth - .53},${halfWidth - .2},abs(lane)));
   float grain=texture2D(map,vMapUv*2.5).r-.12;
   vec3 glint=normalize(vec3(-.33,-.25,-.94));
   float incidence=max(0.,dot(view,glint));
   float glare=pow(incidence,17.);
   float fresnel=pow(clamp(1.+view.y,0.,1.),2.);
   vec3 tarmac=diffuseColor.rgb;
   tarmac+=vec3(.66,.205,.066)*glare*pow(tarmac.r,.64);
   float waves=.027*sin(dot(world.xz,vec2(7.,14.))+lakeTime*3.)+grain*.39;
   vec3 reflectedSky=mix(vec3(.075,.131,.24),vec3(.69,.282,.153),pow(incidence,3.));
   float skyEdge=smoothstep(.03,.11,-view.y+waves);
   reflectedSky*=.23+.71*skyEdge;
   vec3 puddle=reflectedSky*(.22+.76*fresnel)+vec3(1.,.43,.118)*pow(incidence,92.)*(1.4+waves);
   diffuseColor.rgb=mix(tarmac,puddle,wet*.86);
   // Road-space lamp reflections attenuate across the rubber grooves.
   for(int i=0;i<6;i++){
     vec2 r=world.xz-vehicle[i].xy;
     if(dot(r,r)>112.)continue;
     vec2 backward=vehicle[i].zw;
     float depth=dot(r,backward);
     float offset=abs(dot(r,vec2(backward.y,-backward.x)));
     float trail=max(0.,depth-2.27);
     float streak=exp(-pow(abs(offset-.658+grain*.45)/(.205+.15*trail),2.))*smoothstep(1.8,2.48,depth)*exp(-trail*.91);
     vec3 tail=vec3(1.,.035,.006)*(.27+.75*braking[i]);
     diffuseColor.rgb+=tail*streak*(wet*1.41+.5+grain*2.);
     float wake=abs(offset-.96)-max(0.,depth-1.5)*.12;
     float ripples=cos(wake*48.+lakeTime*4.);
     diffuseColor.rgb+=vec3(.23,.182,.168)*max(0.,ripples)*exp(-abs(wake)*4.)*exp(-trail*.76)*wet*smoothstep(1.1,2.36,depth);
   }`,
      );
  };
  stone.add(scene, { color: snow?0xf9ffff:0xc6b8c8 });
  if(snow||port){
    grass.texture=null;
    grass.colors.fill(1);
  }
  grass.add(scene, { color: snow?0xd2e4fa:port?0x25334a:0xbbb2c6 });
  road.add(scene, { color: 0xe9cdbe });
  pines.add(scene, { color: 0xb0acc9, alphaTest: 0.31 });
  shadow.add(scene, { transparent: true, opacity: 0.32, depthWrite: false, alphaTest: 0.01 });
  rubber.add(scene, { transparent: true, opacity: 0.13, depthWrite: false });
  scene.fog = new T.FogExp2(snow?0xadd0ef:port?0x192c51:0xd9968b, snow?.007:.0038);
  const alps = `
 uniform sampler2D landscape;
 vec3 ridge(vec3 d){
   float u=atan(d.z,d.x)*.159155;
   float v=.513+asin(clamp(d.y,-1.,1.))*.367;
   vec3 rgb=texture2D(landscape,vec2(.662+.329*abs(fract(u+.646)*2.-1.),v)).rgb;
   vec3 sun=normalize(vec3(-.33,.25,-.94));
   float alignment=max(0.,dot(sun,d));
   float altitude=smoothstep(.092,.506,d.y);
   float brightness=dot(rgb,vec3(.28,.57,.15));
   vec3 tint=mix(vec3(1.44,.56,.33),vec3(.26,.37,.91),altitude);
   vec3 base=mix(vec3(.012,.025,.068),tint*brightness,smoothstep(.014,.195,brightness));
   float haze=exp(-abs(d.y-.14)*4.);
   base+=vec3(.32,.115,.068)*haze*(.21+.58*alignment);
   base+=vec3(1.,.32,.06)*(pow(alignment,45.)*.47+pow(alignment,1200.)*.57);
   // Scattering from the sun's disc into the dense mountain air.
   float radius=sqrt(max(0.,2.-2.*alignment));
   vec2 delta=d.xy-sun.xy;
   float fringe=exp(-radius*22.);
   float shaft=exp(-abs(delta.y)*105.-abs(delta.x)*4.)*alignment;
   base+=vec3(1.,.54,.18)*(fringe*2.32+shaft*.39);
   base+=vec3(1.,.74,.48)*(1.-smoothstep(.009,.023,radius))*3.6;
   ${snow?"base=mix(vec3(.17,.32,.56),base.bgr,.62)+vec3(.11,.18,.22);":port?"base=vec3(.009,.013,.047)+vec3(.14,.053,.15)*haze+base.bgr*.095;":""}
   return base;
 }
 `;
  const sky = new T.Mesh(
    new T.SphereGeometry(850, 48, 24),
    new T.ShaderMaterial({
      uniforms: { landscape: { value: panorama } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        alps +
        `varying vec3 dir;void main(){
   gl_FragColor=vec4(ridge(normalize(dir)),1.);
   #include <colorspace_fragment>
  }`,
    }),
  );
  sky.userData.updateCars = (models, braking) => {
    models.forEach((m, i) => {
      if(!m.visible){vehicle[i].set(9999,9999,0,0);brakes[i]=0;return}
      vehicle[i].set(m.position.x, m.position.z, Math.sin(m.rotation.y), Math.cos(m.rotation.y));
      brakes[i] = braking[i] ? 1 : 0;
    });
  };
  sky.userData.panorama = panorama;
  scene.add(sky);
  const waveTime = { value: 0 };
  sky.userData.waveTime = waveTime;
  const water = new T.Mesh(
    new T.PlaneGeometry(1400, 1400),
    new T.ShaderMaterial({
      uniforms: { landscape: { value: panorama }, waveTime },
      vertexShader:
        "varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
      fragmentShader:
        alps +
        `varying vec3 p; uniform float waveTime;
  void main(){
   vec3 d=normalize(p-cameraPosition);
   // Three travelling wave trains. Calculate the slope before reflection.
   vec2 q=p.xz;
   vec2 slope=vec2(.014,.037)*cos(dot(q,vec2(1.3,3.6))-waveTime*2.12)
    +vec2(-.023,.009)*cos(dot(q,vec2(-6.9,2.7))-waveTime*3.1)
    +vec2(.019,.024)*cos(dot(q,vec2(12.,15.))+waveTime*4.9);
   vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
   vec3 direction=reflect(d,normal);
   float fresnel=.07+.93*pow(1.-clamp(-dot(normal,d),0.,1.),4.);
   vec3 lake=mix(vec3(.013,.068,.106),ridge(direction),fresnel);
   float sun=pow(max(0.,dot(direction,normalize(vec3(-.33,.25,-.94)))),888.);
   gl_FragColor=vec4(lake+vec3(1.,.47,.18)*sun,1.);
   #include <colorspace_fragment>
  }`,
    }),
  );
  water.rotation.x = -Math.PI * 0.5;
  water.position.y = -4;
  scene.add(water);
  return sky;
}
