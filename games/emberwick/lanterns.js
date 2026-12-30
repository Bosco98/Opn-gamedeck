import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import lampURL from "./lantern.glb?url";

const sources = [];
import { lighting } from "./light-state.js";
export { lighting };
export const castLight = `
  uniform vec3 heroes[2];
  uniform vec3 lamps[4];
  uniform float beat;
  vec3 fireLight(vec3 here,vec3 n){
    vec3 light=vec3(0.);
    for(int i=0;i<4;i++){
      vec3 ray=lamps[i]-here;
      float d2=dot(ray,ray);
      float diffuse=max(0.,dot(n,normalize(ray)));
      float glow=(.18+diffuse)*max(0.,1.-d2*.022)/(1.+d2);
      light+=vec3(1.,.326,.055)*glow*(56.+7.*sin(beat*5.+lamps[i].x));
    }
    for(int i=0;i<2;i++){
      vec3 ray=heroes[i]-here;
      ray.z+=1.4;
      float d2=dot(ray,ray);
      float diffuse=max(0.,dot(n,normalize(ray)));
      float glow=(.2+diffuse)*max(0.,1.-d2*.014)/(.6+d2);
      light+=(i==0?vec3(1.,.243,.021):vec3(.17,.62,1.))*glow*(79.+8.*sin(7.*beat));
    }
    return light;
  }
`;
export function installLanterns(stones, meshes) {
  const positions = [];
  for (const s of stones) {
    if (s.kind === "fire" || s.kind === "goal") {
      sources.push({ id: s.id, f: 0.5, v: new T.Vector3(0, 0, -0.34) });
    } else if (!s.kind && s.id % 3 !== 2) {
      const x = s.id === 0 ? s.end - 3.2 : s.end - 0.92;
      positions.push({ id: s.id, x: x - s.x });
      sources.push({ id: s.id, f: (x - s.x) / (s.end - s.x), v: new T.Vector3(0, 0, -0.96) });
    }
  }
  new GLTFLoader().load(lampURL, ({ scene: model }) => {
    const pieces = [];
    model.updateMatrixWorld();
    model.traverse((part) => {
      if (!part.isMesh) return;
      const geometry = part.geometry.applyMatrix4(part.matrixWorld);
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      const tint = part.material.color.clone().convertLinearToSRGB();
      for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
      geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
      pieces.push(geometry);
    });
    const material = new T.ShaderMaterial({
      uniforms: lighting,
      vertexColors: true,
      vertexShader: `
        ${castLight}
        varying vec3 tint;
        void main(){
          vec4 p=modelMatrix*vec4(position,1.);
          float ambient=.23+.58*max(0.,normal.y);
          tint=color*(vec3(.52,.61,1.)*ambient+.094*fireLight(p.xyz,normal));
          if(color.r>.9)tint=vec3(4.,1.53,.27)*(.91+.09*sin(p.x+beat*7.));
          gl_Position=projectionMatrix*viewMatrix*p;
        }
      `,
      fragmentShader: `
        varying vec3 tint;
        void main(){
          gl_FragColor=vec4(tint,1.);
          #include <colorspace_fragment>
        }
      `,
    });
    const geometry = mergeGeometries(pieces);
    for (const pos of positions) {
      const lamp = new T.Mesh(geometry, material);
      lamp.position.set(pos.x, 0, -0.96);
      meshes[pos.id].add(lamp);
    }
  });
}
export function updateLights(players, center, t, stones) {
  for (const { id, f, v } of sources) {
    const s = stones[id];
    v.x = s.x + (s.end - s.x) * f;
    v.y = s.y + 2;
  }
  sources.sort((a, b) => Math.abs(a.v.x - center) - Math.abs(b.v.x - center));
  lighting.lamps.value.forEach((point, i) => point.copy(sources[i].v));
  lighting.heroes.value.forEach((point, i) => {
    const p = players[i];
    if (p) point.set(p.x, p.y + 1.48, 0.1);
    else point.set(-999, -999, -999);
  });
  lighting.beat.value = t;
}
