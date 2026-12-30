import * as T from "three";
import { lighting } from "./lanterns.js";

const vertexShader = `
varying vec2 st;
void main(){ st=uv; gl_Position=vec4(position.xy,0.,1.); }
`;

// Accumulate scattering only up to the first solid surface. Translucent
// dust near the camera contributes less than the fog behind the runner.
const atmosphere = `
uniform sampler2D depthMap;
uniform sampler2D colorMap;
uniform sampler2D haze;
uniform vec3 lamps[4];
uniform vec3 heroes[2];
uniform mat4 invProjection;
uniform mat4 cameraWorld;
uniform float beat;
varying vec2 st;
float windowLight(float d, float radius){
  return 1.-smoothstep(radius*.26,radius,abs(d));
}
vec3 halo(vec3 origin,vec3 direction,float dist,vec3 center,vec3 light){
  vec3 toLight=center-origin;
  float depth=dot(toLight,direction);
  vec3 delta=toLight-direction*depth;
  float radius=dot(delta,delta);
  float occlusion=smoothstep(-.68,.78,dist-depth);
  return occlusion*light*(.17/(radius+.19)+.24/(radius+1.26))*max(0.,1.-radius*.065);
}
void main(){
  vec4 v=invProjection*vec4(st*2.-1.,texture2D(depthMap,st).r*2.-1.,1.);
  vec3 origin=cameraWorld[3].xyz;
  vec3 end=(cameraWorld*vec4(v.xyz/v.w,1.)).xyz;
  vec3 ray=normalize(end-origin);
  float dist=length(end-origin);
  float farD=min(dist,34.);
  float spacing=max(0.,farD-8.)*.1;
  float drift=sin(beat*.24)*.009;
  float mist=0.;
  float violet=0.;
  for(int i=0;i<10;i++){
    vec3 pos=origin+ray*(8.+(float(i)+.5)*spacing);
    // Shafts widen in the lower mist. Their separation varies with depth.
    float band=st.x-.52*st.y+.041*sin(origin.x*.11)+pos.z*.0023+drift;
    float density=.72+.23*sin(pos.y*1.42+pos.x+beat*.27)+.05*cos(pos.z*3.6-beat);
    float warm=.25*windowLight(band-.218,.18)+1.35*windowLight(band-.19,.037)+
        1.15*windowLight(band-.255,.009)+.75*windowLight(band-.31,.028)+.65*windowLight(band-.088,.012);
    float cool=.41*windowLight(band+.196,.095)+.83*windowLight(band+.12,.017);
    float weight=spacing*density*smoothstep(8.,13.,origin.z-pos.z);
    mist+=warm*weight;
    violet+=cool*weight;
  }
  vec3 sky=mix(vec3(1.,.4,.127),vec3(1.,.7,.43),st.y);
  vec3 scattering=(mist*sky+violet*vec3(.33,.54,1.))*.036*smoothstep(.08,.98,st.y);
  vec3 base=texture2D(colorMap,st).rgb;
  vec3 bloom=texture2D(haze,st).rgb;
  for(int i=0;i<4;i++)bloom+=halo(origin,ray,dist,lamps[i],vec3(.83,.265,.014));
  bloom+=halo(origin,ray,dist,heroes[0],vec3(.87,.19,.015));
  bloom+=halo(origin,ray,dist,heroes[1],vec3(.009,.37,1.));
  float border=1.-.58*pow(length(st-.5)*1.32,2.);
  vec3 result=(base+scattering+bloom*.61)*border;
  gl_FragColor=vec4(result,1.);
  #include <colorspace_fragment>
}
`;

const blur = `
varying vec2 st;
uniform sampler2D image;
uniform vec2 stepUV;
uniform bool first;
void main(){
  vec3 sum=vec3(0.);
  float weight=0.;
  for(int i=-6;i<=6;i++){
    float offset=float(i);
    vec3 c=texture2D(image,st+stepUV*offset).rgb;
    if(first)c=max(c-.28,0.);
    float w=exp(-offset*offset*.059);
    sum+=w*c;
    weight+=w;
  }
  gl_FragColor=vec4(sum/weight,1.);
}
`;
export function duskPass(renderer, scene, camera, sky, w, h) {
  const background = new T.CanvasTexture(sky);
  background.colorSpace = T.SRGBColorSpace;
  background.generateMipmaps = false;
  background.minFilter = background.magFilter = T.NearestFilter;
  scene.background = background;
  const type = renderer.extensions.has("EXT_color_buffer_float")
    ? T.HalfFloatType
    : T.UnsignedByteType;
  const frame = new T.WebGLRenderTarget(w, h, { type, depthTexture: new T.DepthTexture(w, h) });
  const small = () => new T.WebGLRenderTarget(w / 4, h / 4, { type, depthBuffer: false });
  const horizontal = small(),
    vertical = small();
  const plane = new T.PlaneGeometry(2, 2);
  const orthographic = new T.OrthographicCamera();
  function quad(uniforms, fragmentShader) {
    const mesh = new T.Mesh(
      plane,
      new T.ShaderMaterial({
        uniforms,
        fragmentShader,
        vertexShader,
        depthTest: false,
        depthWrite: false,
      }),
    );
    mesh.frustumCulled = false;
    return mesh;
  }
  const spread = quad(
    {
      image: { value: frame.texture },
      stepUV: { value: new T.Vector2(4 / w, 0) },
      first: { value: true },
    },
    blur,
  );
  const soften = quad(
    {
      image: { value: horizontal.texture },
      stepUV: { value: new T.Vector2(0, 4 / h) },
      first: { value: false },
    },
    blur,
  );
  const addLight = quad(
    {
      ...lighting,
      colorMap: { value: frame.texture },
      depthMap: { value: frame.depthTexture },
      haze: { value: vertical.texture },
      invProjection: { value: camera.projectionMatrixInverse },
      cameraWorld: { value: camera.matrixWorld },
    },
    atmosphere,
  );
  return () => {
    background.needsUpdate = true;
    renderer.setRenderTarget(frame);
    renderer.render(scene, camera);
    renderer.setRenderTarget(horizontal);
    renderer.render(spread, orthographic);
    renderer.setRenderTarget(vertical);
    renderer.render(soften, orthographic);
    renderer.setRenderTarget(null);
    renderer.render(addLight, orthographic);
  };
}
