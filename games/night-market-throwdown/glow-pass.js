import * as T from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// Extract light in linear space before the browser clamps highlights. Blur only
// the bright quarter-resolution buffer. The DOM and KO ink stay sharp.
export function marketLight(renderer) {
  const hdr = renderer.extensions.has("EXT_color_buffer_float");
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType;
  const base = new T.WebGLRenderTarget(1, 1, { type, samples: 0 });
  const target = () => new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
  const small = target(),
    ping = target(),
    wide = target();
  const resolution = new T.Vector2();
  const quad = new FullScreenQuad(null);
  function shader(uniforms, frag) {
    return new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: "varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: "varying vec2 v;\n" + frag,
    });
  }
  const bright = shader(
    { source: { value: base.texture } },
    `
 uniform sampler2D source;
 vec3 extract(vec2 p){
  vec3 c=texture2D(source,p).rgb;
  float peak=max(c.r,max(c.g,c.b));
  float luma=dot(c,vec3(.24,.65,.11));
  return min(c,vec3(3.6))*smoothstep(.59,1.04,peak*.57+luma*.43);
 }
 void main(){
  vec2 d=1./vec2(textureSize(source,0));
  gl_FragColor=vec4(.25*(extract(v+d)+extract(v-d)+extract(v+vec2(d.x,-d.y))+extract(v+vec2(-d.x,d.y))),1.);
 }`,
  );
  const blur = shader(
    { source: { value: null }, axis: { value: new T.Vector2() } },
    `
 uniform sampler2D source; uniform vec2 axis;
 void main(){
  vec3 c=texture2D(source,v).rgb*.227027;
  c+=(texture2D(source,v+axis*1.384615).rgb+texture2D(source,v-axis*1.384615).rgb)*.316216;
  c+=(texture2D(source,v+axis*3.230769).rgb+texture2D(source,v-axis*3.230769).rgb)*.070270;
  gl_FragColor=vec4(c,1.);
 }`,
  );
  const finish = shader(
    {
      base: { value: base.texture },
      closeLight: { value: small.texture },
      haze: { value: wide.texture },
    },
    `
 uniform sampler2D base,closeLight,haze;
 void main(){
  vec3 c=texture2D(base,v).rgb;
  vec2 px=.48/vec2(textureSize(base,0));
  vec3 neighbors=.25*(texture2D(base,v+px).rgb+texture2D(base,v-px).rgb+texture2D(base,v+vec2(px.x,-px.y)).rgb+texture2D(base,v+vec2(-px.x,px.y)).rgb);
  c=mix(c,neighbors,.57*smoothstep(.09,.39,length(c-neighbors)));
  vec3 light=texture2D(closeLight,v).rgb*.32+texture2D(haze,v).rgb*.37;
  c=c*vec3(1.06,1.01,1.04)+light*vec3(1.07,.86,.74);
  c*=1.-.23*dot(v-.5,v-.5);
  // Soft highlight rolloff retains the warm color at the core of a lantern.
  vec3 top=max(c-.63,0.);
  c=min(c,vec3(.63))+.37*top/(top+.37);
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
 }`,
  );
  function draw(material, dest) {
    renderer.setRenderTarget(dest);
    quad.material = material;
    quad.render(renderer);
  }
  function spread(source, dest, radius) {
    const { source: input, axis } = blur.uniforms;
    input.value = source.texture;
    axis.value.set(radius / small.width, 0);
    draw(blur, ping);
    input.value = ping.texture;
    axis.value.set(0, radius / small.height);
    draw(blur, dest);
  }
  return (scene, camera) => {
    renderer.getDrawingBufferSize(resolution);
    if (resolution.x < 1 || resolution.y < 1) return;
    const { x: w, y: h } = resolution;
    if (w !== base.width || h !== base.height) {
      base.setSize(w, h);
      for (const rt of [small, ping, wide]) rt.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    }
    renderer.setRenderTarget(base);
    renderer.render(scene, camera);
    draw(bright, small);
    spread(small, small, Math.max(1, h / 510));
    spread(small, wide, Math.max(3, h / 145));
    draw(finish, null);
  };
}
