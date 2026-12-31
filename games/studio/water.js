import * as T from "three";

// The shader and contact test use the same shoreline in local ellipse space.
function level(x, y) {
  return (
    1 -
    x * x -
    y * y +
    0.17 * Math.sin(6 * x + 4 * y) +
    0.11 * Math.cos(9 * y - 3 * x) +
    0.07 * Math.sin(14 * x - 7 * y) +
    0.045 * Math.cos(21 * y + 13 * x)
  );
}

const vertexShader = /* glsl */ `
  varying vec2 local;
  varying vec3 world;
  #include <fog_pars_vertex>
  void main(){
    local = uv;
    world = position;
    vec4 mvPosition = modelViewMatrix * vec4(position,1.);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragmentShader = /* glsl */ `
  uniform float time;
  uniform vec3 cool, warm;
  uniform vec4 wakes[12];
  varying vec2 local;
  varying vec3 world;
  #include <fog_pars_fragment>

  // Wave fronts break into short streaks where the two swells intersect.
  float waves(vec2 p){
    return sin(p.y + 1.7*sin(.31*p.x+.18*p.y+time) - 1.6*time)
      + .52*sin(1.78*p.y-.54*p.x+2.2*time)
      + .24*sin(.9*p.x+3.53*p.y-time);
  }
  void main(){
    vec3 eye = normalize(cameraPosition-world);
    vec2 p = world.xz;
    float crest = waves(p*vec2(2.4,8.)+vec2(0.,.88*sin(4.4*p.x+.86*p.y)));
    float fine = waves(p*vec2(6.,23.));
    float chop = crest+.36*fine;
    #ifndef HARBOR
    // The thin film under the wheels catches scattered highlights.
    // Keep the long parallel wave trains on the open water.
    crest = waves(vec2(p.x*5.7+p.y*2.1,p.y*2.4+2.35*sin(p.x*1.88+.3*time)));
    chop = crest*.39 + fine*.15;
    #endif
    float alpha = 1.;
    vec3 tint;
    #ifdef HARBOR
      float haze = 1.-smoothstep(.0,.31,eye.y);
      tint = mix(cool,warm,.19+.43*haze+.095*chop);
      // Reflected lights from the waterfront, broken up by wind.
      float stripe = sin(23.*eye.z+.21*chop+sin(10.*eye.z));
      tint += warm*smoothstep(.86,1.,stripe)*(.2+.12*chop);
      tint *= .68+.32*smoothstep(0.,2.6,local.x);
      tint += vec3(.49,.73,.91)*(1.-smoothstep(.08,.43,local.x+.08*chop));
    #else
      float x=local.x, y=local.y;
      float h=1.-dot(local,local)+.17*sin(6.*x+4.*y)+.11*cos(9.*y-3.*x)
        +.07*sin(14.*x-7.*y)+.045*cos(21.*y+13.*x);
      if(h<=0.) discard;
      float ripple=0.;
      for(int i=0;i<12;i++){
        vec4 w=wakes[i];
        vec2 delta=p-w.xy;
        if(w.w>0. && dot(delta,delta)<4.){
          float r=length(delta)-w.z;
          ripple+=w.w*cos(r*32.)*(1.-smoothstep(.0,.28,abs(r)));
        }
      }
      float fresnel=1.-smoothstep(.12,.85,eye.y);
      float reflection=.15+.39*fresnel+.14*chop+.22*ripple;
      #ifdef COURT
        reflection+=.27*sin(world.x*2.6+.32*chop);
      #endif
      tint=mix(cool,warm,clamp(reflection,.0,1.));
      tint+=vec3(.22,.38,.52)*max(0.,ripple);
      chop+=ripple*1.12;
      float rim=1.-smoothstep(.025,.093,h);
      tint=mix(tint,vec3(.12,.15,.25),rim*.78);
      tint+=vec3(.76,.88,1.)*rim*smoothstep(.05,.92,crest);
      alpha=smoothstep(.0,.045,h)*(.26+.17*fresnel);
    #endif
    float sun=exp(-6.*abs(eye.x+.305+.053*chop));
    float glint=smoothstep(1.18,1.57,chop+.58*sun);
    tint+=vec3(1.,.79,.52)*sun*(.32+.18*crest);
    tint=mix(tint,vec3(1.,.97,.9),glint*(.36+.39*sun));
    gl_FragColor=sRGBTransferEOTF(vec4(clamp(tint,0.,1.),alpha));
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

const reflections = {
  rally: [0x29558e, 0xffdf9c],
  timber: [0x343759, 0xffad66],
  pass: [0x285686, 0xffdaba],
  terrace: [0x442278, 0xff98a0],
  nightshift: [0x228edd, 0xff63b3],
};

export function water({ scene, game, cx, cy, width, finish }) {
  const court = game === "nightshift";
  const time = { value: 0 };
  const wakes = Array.from({ length: 12 }, () => new T.Vector4(0, 0, 0, 0));
  const pools = [];
  let seed = 273;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  if (court) {
    for (const side of [-1, 1]) {
      pools.push(
        [side * 6.7, side * 5.56, 2.18, 0.78],
        [-side * 3.9, side * 5.25, 1.53, 0.67],
        [side * 10.68, -side * 2.4, 0.79, 1.39],
        [side * 9.4, side * 4.42, 0.62, 0.29],
      );
    }
  } else {
    pools.push(
      [-0.27 * width, 3, 0.34 * width, 1.68],
      [0.53 * width, 8, 0.3 * width, 2.3],
      [0.04 * width, 15, 0.46 * width, 2.1],
      [-0.56 * width, 23, 0.28 * width, 2.7],
      [0.49 * width, 29, 0.33 * width, 1.33],
    );
    for (let s = 39; s < finish; s += 9 + random() * 13) {
      const rx = width * (0.17 + 0.23 * random());
      const x = (2 * random() - 1) * (width - 1.22 * rx);
      pools.push([x, s, rx, 1.12 + random() * 2.22]);
      if (random() < 0.62)
        pools.push([
          x * 0.64,
          s + 4.95,
          0.36 + random() * 0.68,
          0.38 + random() * 0.47,
        ]);
    }
  }

  // Follow each one-metre segment of the road exactly, including steep descents.
  function surface(harbor) {
    const points = [],
      uv = [],
      indices = [];
    function strip(left, right, start, end, u, v) {
      for (let s = start; ; s = Math.min(end, Math.floor(s) + 1)) {
        const i = points.length / 3;
        const center = court ? 0 : cx(s);
        const y = (court ? 0 : cy(s)) + (harbor ? -0.68 : 0.012);
        points.push(center + left, y, -s, center + right, y, -s);
        uv.push(harbor ? 0 : -u, v(s), harbor ? right - left : u, v(s));
        if (s > start) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
        if (s === end) break;
      }
    }
    if (harbor) strip(width + 0.25, 100, -30, finish + 200, 0, (s) => s);
    else
      for (const [x, d, rx, rz] of pools) {
        const s = court ? -d : d;
        strip(
          x - rx * 1.24,
          x + rx * 1.24,
          Math.floor(s - rz * 1.24),
          Math.ceil(s + rz * 1.24),
          1.24,
          (t) => ((court ? -1 : 1) * (t - s)) / rz,
        );
      }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    const [cool, warm] = harbor ? [0x193475, 0xef81ac] : reflections[game];
    const material = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines: harbor ? { HARBOR: 1 } : court ? { COURT: 1 } : {},
      transparent: !harbor,
      depthWrite: harbor,
      fog: true,
      uniforms: {
        ...T.UniformsUtils.clone(T.UniformsLib.fog),
        time,
        wakes: { value: wakes },
        cool: { value: new T.Color(cool).convertLinearToSRGB() },
        warm: { value: new T.Color(warm).convertLinearToSRGB() },
      },
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.name = harbor ? "Harbor" : "Puddles";
    scene.add(mesh);
  }
  surface(false);
  if (game === "terrace") surface(true);

  function wetAt(x, s) {
    for (const [px, ps, rx, rz] of pools) {
      if (
        Math.abs(ps - s) < rz * 1.24 &&
        level((x - px) / rx, (s - ps) / rz) > 0
      )
        return true;
    }
    return false;
  }
  let cursor = 0;
  const last = new WeakMap();
  function update(dt, all) {
    time.value += dt;
    for (const w of wakes) {
      w.z += dt * 1.84;
      w.w = Math.max(0, w.w - dt * 1.26);
    }
    for (const p of all) {
      const s = court ? p.z : p.s;
      const prev = last.get(p);
      if (!prev) {
        last.set(p, { x: p.x, s });
        continue;
      }
      if (Math.hypot(prev.x - p.x, prev.s - s) < (court ? 0.42 : 0.64))
        continue;
      prev.x = p.x;
      prev.s = s;
      if (p.h > 0.08) continue;
      for (const dx of game === "rally" ? [-0.59, 0.59] : [0]) {
        if (!wetAt(p.x + dx, s)) continue;
        wakes[cursor].set(
          p.x + dx + (court ? 0 : cx(s)),
          court ? s : -s,
          0.045,
          1,
        );
        cursor = (cursor + 1) % wakes.length;
      }
    }
  }
  return { update, wetAt };
}
