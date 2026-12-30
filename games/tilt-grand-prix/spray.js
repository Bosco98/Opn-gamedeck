import { onWater } from "./drainage.js";
import { asphalt } from "./road.js";
import * as T from "three";

// World-space tire particles. Each wheel sheds dust along its path, so an
// abrupt turn or variable frame time does not drag the plume with the car.
export function tireSpray(scene) {
  const count = 400;
  let cursor = 0;
  const pool = Array.from({ length: count }, () => ({
    age: 1,
    pos: new T.Vector3(),
    vel: new T.Vector3(),
  }));
  const quad = new T.PlaneGeometry();
  const geom = new T.InstancedBufferGeometry();
  geom.setIndex(quad.index);
  geom.setAttribute("position", quad.attributes.position);
  geom.setAttribute("uv", quad.attributes.uv);
  const attributes = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  const shade = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  geom.setAttribute("offsetAge", attributes);
  geom.setAttribute("smoke", shade);
  geom.instanceCount = 0;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
   attribute vec4 offsetAge;
   attribute vec2 smoke;
   varying vec2 local;
   varying vec2 style;
   void main(){
    float t=offsetAge.w;
    vec4 point=modelViewMatrix*vec4(offsetAge.xyz,1.);
    point.xy+=position.xy*(.62+t*2.72)*smoke.x;
    gl_Position=projectionMatrix*point;
    local=uv-.5;
    style=vec2(1.-t,smoke.y);
   }`,
    fragmentShader: `
   varying vec2 local;
   varying vec2 style;
   void main(){
    float alpha=(1.-smoothstep(.05,.5,length(local)))*style.x*style.x;
    float water=step(1.1,style.y);
    vec3 color=mix(vec3(.55,.56,.65),vec3(.92,.52,.254),min(1.,style.y));
    float grain=fract(sin(dot(floor(local*69.),vec2(.571,4.32)))*6734.);
    alpha*=.6+.65*grain;
    color=mix(color,vec3(.74,.855,.99)+vec3(.65,.347,.08)*smoothstep(.77,1.,grain),water);

    gl_FragColor=vec4(color,alpha*.64);
    #include <colorspace_fragment>
   }`,
  });
  const plume = new T.Mesh(geom, material);
  plume.frustumCulled = false;
  scene.add(plume);
  const previous = new Map();
  return (cars, models, dt, time, brakes) => {
    if (time <= 0) {
      previous.clear();
      for (const p of pool) p.age = 1;
    }
    let visible = 0;
    for (const c of cars) {
      const car = models[c.id],
        last = previous.get(c);
      if (!last) {
        previous.set(c, car.position.clone());
        continue;
      }
      const skid = c.speed > 13 && (brakes[c.id] || c.drifting || Math.abs(c.steer) > 0.7 || c.flash > 0);
      if (c.speed > 5) {
        const samples = Math.min(20, Math.ceil(last.distanceTo(car.position) * 2.75));
        for (const s of [-1, 1]) {
          const x = c.lane + s * 0.96;
          for (let i = 0; i < samples; i++) {
            const a = (i + Math.random()) / samples;
            const water = onWater(c.distance - 1.43 - (1 - a) * c.speed * dt, x);
            const dirt = Math.abs(x) > asphalt - 0.2;
            if (!dirt && !water && !skid) continue;
            const p = pool[cursor++ % count];
            p.pos
              .set(s * 1.08, 0.155, 1.73)
              .applyQuaternion(car.quaternion)
              .add(car.position);
            p.pos.addScaledVector(last, 1 - a).addScaledVector(car.position, a - 1);
            p.vel
              .set(
                s * (water ? 2.45 : 1.52) * (1.1 + Math.random()),
                (0.26 + Math.random()) * (water ? 4.4 : 3.41),
                -c.speed * (water ? 0.43 : 0.38),
              )
              .applyQuaternion(car.quaternion);
            p.age = 0;
            p.initial = dt * (1 - a);
            p.duration = water ? 0.4 : dirt ? 0.76 : 0.45;
            p.scale = (water ? 0.61 : dirt ? 1.04 : 0.67) * (0.75 + Math.random() * 0.65);
            p.tint = water ? 1.28 : dirt ? 0.96 : 0.08;
          }
        }
      }
      last.copy(car.position);
    }
    for (const p of pool) {
      if (p.age >= 1) continue;
      const elapsed = p.initial ?? dt;
      p.initial = null;
      p.pos.addScaledVector(p.vel, elapsed);
      if (p.tint > 1.1) p.vel.y -= 9.81 * elapsed;

      p.vel.multiplyScalar(Math.exp(-elapsed * 2.7));
      attributes.setXYZW(visible, p.pos.x, p.pos.y, p.pos.z, p.age);
      shade.setXY(visible, p.scale, p.tint);
      visible++;
      p.age += elapsed / p.duration;
    }
    attributes.needsUpdate = shade.needsUpdate = true;
    geom.instanceCount = visible;
    plume.visible = visible > 0;
  };
}
