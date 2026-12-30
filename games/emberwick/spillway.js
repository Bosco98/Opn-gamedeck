import { lighting, castLight } from "./lanterns.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import guardian from "./spillway.glb?url";

// Bake the Sculta parts into one vertex-colored guardian. The jade parts
// retain their own light when the runner moves away from the spillway.
export function installSpillways(stones, platforms) {
  const fall = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        vec3 p=position;
        p.z+=.35*sqrt(1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec2 st;
      void main(){
        float stream=floor(st.x*13.);
        float band=fract(sin(stream*54.3)*983.3);
        float d=fract(st.y*1.4+band*8.+time*(.9+.45*band));
        float wet=.1+band*.38+.35*step(.83,d);
        vec3 water=vec3(.07,.54,.74)*wet*(.26+st.y*.74);
        gl_FragColor=vec4(water,1.);
        #include <colorspace_fragment>
      }`,
  });
  const chute = new T.PlaneGeometry(0.39, 3.4, 1, 16);
  new GLTFLoader().load(guardian, ({ scene: model }) => {
    const parts = [];
    model.updateMatrixWorld();
    model.traverse((part) => {
      if (!part.isMesh) return;
      const geo = part.geometry.applyMatrix4(part.matrixWorld);
      const colors = new Float32Array(geo.attributes.position.count * 3);
      const color = part.material.color.clone().convertLinearToSRGB();
      for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
      geo.setAttribute("color", new T.BufferAttribute(colors, 3));
      parts.push(geo);
    });
    const mesh = mergeGeometries(parts);
    const stone = new T.ShaderMaterial({
      uniforms: lighting,
      vertexColors: true,
      vertexShader: `
        ${castLight}
        varying vec3 tint;
        void main(){
          float light=max(0.,dot(normal,normalize(vec3(-.7,1.,.33))));
          tint=color*(vec3(.084,.17,.31)+light*vec3(.91,.86,.76));
          tint+=color*.42*fireLight((modelMatrix*vec4(position,1.)).xyz,normal);
          if(color.g>0.4 && color.r<.1)tint=vec3(.12,1.9,2.9);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 tint;
        void main(){
          gl_FragColor=vec4(tint,1.);
          #include <colorspace_fragment>
        }`,
    });
    for (const s of stones) {
      if (s.kind === "lift" || s.id % 3 === 2) continue;
      const idol = new T.Mesh(mesh, stone);
      idol.position.set(s.id % 2 ? 1.85 : s.end - s.x - 2.06, 0, 1.45);
      const stream = new T.Mesh(chute, fall);
      stream.position.set(0, -3.07, 0.65);
      idol.add(stream);
      platforms[s.id].add(idol);
    }
  });
  return (t) => (fall.uniforms.time.value = t);
}
