import { lighting } from "./light-state.js";
import * as T from "three";

// Each ripple stores its world position and age. A shared shader means
// both players can disturb the same pool without duplicating the water.
const ripples = Array.from({ length: 6 }, () => new T.Vector3(0, 0, 2));
const feet = [new T.Vector2(), new T.Vector2()];
const water = new T.ShaderMaterial({
  uniforms: {
    lamps: lighting.lamps,
    time: { value: 0 },
    rings: { value: ripples },
    fire: { value: feet },
  },
  vertexShader: `
    varying vec2 st;
    varying vec2 world;
    void main(){
      st=uv*2.-1.;
      vec4 p=modelMatrix*vec4(position,1.);
      world=p.xz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
  fragmentShader: `
    uniform vec3 rings[6];
    uniform vec3 lamps[4];
    uniform vec2 fire[2];
    uniform float time;
    varying vec2 st;
    varying vec2 world;
    void main(){
      vec2 cell=floor(world*18.)/18.;
      float edge=length(st)+.052*sin(cell.x*11.+cell.y*13.)+.076*cos(cell.y*7.-cell.x*5.);
      if(edge>.98)discard;
      float waves=0.;
      for(int i=0;i<6;i++){
        float r=length(cell-rings[i].xy)-rings[i].z*2.25;
        float crest=1.-smoothstep(.015,.128,abs(r));
        float echo=1.-smoothstep(.01,.074,abs(r+.38));
        waves+=(crest+.6*echo)*(1.-smoothstep(.26,1.02,rings[i].z));
      }
      float shimmer=sin(cell.y*26.+time*2.7+waves*1.7)+cos(cell.x*3.+cell.y*23.-time*2.);
      vec3 color=mix(vec3(.008,.042,.076),vec3(.076,.242,.38),.5+shimmer*.24);
      for(int i=0;i<2;i++){
        float dx=cell.x-fire[i].x+shimmer*.25;
        float glow=.72/(.4+dx*dx+.34*fire[i].y);
        color+=glow*(i==0?vec3(1.,.29,.03):vec3(.02,.57,.98))*(.76+shimmer*.3);
      }
      for(int i=0;i<4;i++){
        float lampDistance=world.x-lamps[i].x+shimmer*.26;
        float glint=.73/(.68+lampDistance*lampDistance*2.2);
        color+=vec3(1.,.34,.067)*glint*(.9+shimmer*.42);
      }
      color+=vec3(.25,.63,.82)*.48*step(.88,edge);
      color=mix(color,vec3(.59,1.9,2.6),min(1.,waves));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
});
const poolShape = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const pools = [];
const debris = [];
const lastStep = [0, 0];
let ring = 0;
export function addPools(stones, meshes) {
  for (const s of stones) {
    if (s.kind || s.id % 3 === 2) continue;
    const length = Math.min(4.1, s.end - s.x - 0.6);
    const x = s.id === 0 ? s.end - 2.3 : s.center;
    const pool = new T.Mesh(poolShape, water);
    pool.position.set(x - s.x, 0.071, 0);
    pool.scale.set(length, 1, 2.08);
    meshes[s.id].add(pool);
    pools.push({
      id: s.id,
      f: (x - s.x) / (s.end - s.x),
      ratio: (length * 0.47) / (s.end - s.x),
      x,
      y: s.y,
      r: length * 0.47,
    });
  }
}
export function disturb(p, action) {
  const pool = pools.find((s) => Math.abs(s.x - p.x) < s.r && Math.abs(s.y - p.y) < 0.24);
  const hard = action !== "step";
  const amount = hard ? 30 : 6;
  if (pool) {
    ripples[ring].set(p.x, 0, 0);
    ring = (ring + 1) % ripples.length;
  }
  if (debris.length > 180) return;
  for (let i = 0; i < amount; i++) {
    const speed = Math.random();
    debris.push({
      x: p.x,
      y: p.y + 0.05,
      floor: p.y,
      vx: (Math.random() - 0.5) * (hard ? 7 : 3) - p.vx * 0.22,
      vy: (0.35 + 0.65 * speed) * (pool ? 4.85 : 2.35) * (hard ? 1 : 0.55),
      wet: !!pool,
      life: 0.45 + 0.44 * speed,
      size: pool ? 1 + speed * 1.6 : 2 + speed * 4,
    });
  }
}
export function updateSurface(run, t, dt) {
  for (const pool of pools) {
    const s = run.stones[pool.id],
      w = s.end - s.x;
    pool.x = s.x + w * pool.f;
    pool.y = s.y;
    pool.r = w * pool.ratio;
  }
  water.uniforms.time.value = t;
  for (const pulse of ripples) pulse.z = Math.min(2, pulse.z + dt);
  run.players.forEach((p, i) => {
    if (!p) {
      feet[i].set(999, 999);
      return;
    }
    feet[i].set(p.x, Math.max(0, p.y));
    if (p.floor && Math.abs(p.vx) > 3 && lastStep[i] !== Math.floor(run.time * 6)) {
      disturb(p, "step");
      lastStep[i] = Math.floor(run.time * 6);
    }
  });
}
export function drawDebris(ctx, X, Y, dt) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = debris.length - 1; i >= 0; i--) {
    const p = debris[i];
    p.life -= dt;
    p.vy -= (p.wet ? 12 : 3.76) * dt;
    p.vx *= Math.exp(-dt * (p.wet ? 1.4 : 2));
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life < 0 || p.y < p.floor) {
      debris.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = p.wet ? 0.91 : p.life * 0.69;
    ctx.fillStyle = p.wet ? "#71caff" : "#c48454";
    if (p.wet) {
      ctx.shadowColor = "#6fcaff";
      ctx.shadowBlur = 4;
    } else {
      ctx.shadowColor = "#ffaf50";
      ctx.shadowBlur = 7;
    }
    ctx.fillRect(
      Math.round(X(p.x, p.y)),
      Math.round(Y(p.y)),
      Math.ceil(p.size),
      Math.ceil(p.wet ? 2 + Math.abs(p.vy) : p.size),
    );
  }
  ctx.restore();
}
