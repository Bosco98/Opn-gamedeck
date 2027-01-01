import * as T from "three";
type Rider = {
  x: number;
  s: number;
  y: number;
  v: number;
  lean: number;
  air: number;
  fall: number;
  skim?: boolean;
  finish: number | null;
};
export function powder(scene: T.Scene) {
  const count = 600,
    coords = new Float32Array(count * 3),
    sizes = new Float32Array(count),
    speed = new Float32Array(count * 3);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(coords, 3));
  g.setAttribute("life", new T.BufferAttribute(sizes, 1));
  const points = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute float life;varying float f;void main(){f=life;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp((1.-life*.7)*118./max(1.,-p.z),1.,58.);}`,
      fragmentShader: `varying float f;void main(){gl_FragColor=vec4(.91,.97,1.,f*(1.-smoothstep(.08,.5,length(gl_PointCoord-.5)))*.62);}`,
    }),
  );
  points.frustumCulled = false;
  scene.add(points);
  let last = 0,
    idx = 0;
  const airborne = [false, false],
    finished = [false, false];
  return (t: number, riders: Rider[]) => {
    if (t < last || !t) {
      sizes.fill(0);
      airborne.fill(false);
      finished.fill(false);
    }
    const dt = Math.min(0.12, Math.max(0, t - last));
    last = t;
    for (let j = 0; j < count; j++) {
      if (!sizes[j]) continue;
      sizes[j] = Math.max(0, sizes[j] - dt * 1.74);
      speed[j * 3 + 1] -= dt * 11;
      for (let a = 0; a < 3; a++) coords[j * 3 + a] += dt * speed[j * 3 + a];
    }
    riders.forEach((r, i) => {
      const splash = !finished[i] && r.finish !== null,
        land = airborne[i] && r.air < 0.01;
      airborne[i] = r.air > 0.17 || (airborne[i] && r.air > 0.01);
      finished[i] = r.finish !== null;
      const n = splash
        ? 130
        : land
          ? 58
          : r.air || !dt || finished[i]
            ? 0
            : Math.round(
                dt *
                  (75 + Math.abs(r.lean) * 250 + (r.fall || r.skim ? 440 : 0)),
              );
      for (let j = 0; j < n; j++) {
        const k = idx * 3,
          side = Math.random() < 0.5 ? 1 : -1;
        sizes[idx] = 0.6 + Math.random() * 0.4;
        coords.set([r.x + side * 0.26, r.y + 0.22, -r.s + 0.93], k);
        speed.set(
          [
            side * Math.random() * (land || splash ? 9 : 4),
            Math.random() * (splash ? 12 : land ? 6 : 3),
            -r.v * 0.53,
          ],
          k,
        );
        idx = (idx + 1) % count;
      }
    });
    g.attributes.position.needsUpdate = g.attributes.life.needsUpdate = true;
  };
}
