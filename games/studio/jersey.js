import * as T from "three";

// Use a constant screen-space stroke so the far wing stays legible.
const outline = new T.ShaderMaterial({
  side: T.BackSide,
  vertexShader: `
    void main(){
      vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
      vec3 n=normalize(normalMatrix*normal);
      p.xy+=n.xy*vec2(.00094,.00168)*p.w;
      p.z+=.000035*p.w;
      gl_Position=p;
    }`,
  fragmentShader: `void main(){gl_FragColor=vec4(.052,.035,.124,1.);}`,
});
export function inkAthlete(body, cool) {
  const paint = new T.ShaderMaterial({
    vertexColors: true,
    uniforms: { rim: { value: new T.Color(cool ? 0x9afaff : 0xffbd90) } },
    vertexShader: `
      varying vec3 n,viewDir,base;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        viewDir=-p.xyz;
        n=normalMatrix*normal;
        base=color;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform vec3 rim;
      varying vec3 n,viewDir,base;
      void main(){
        vec3 N=normalize(n);
        float light=dot(N,vec3(-.443,.815,.374));
        float edge=dot(N,normalize(viewDir));
        vec3 tint=mix(vec3(.45,.37,.66),vec3(.96,.88,1.),smoothstep(-.08,.005,light));
        tint+=vec3(.36,.31,.24)*smoothstep(.56,.61,light);
        vec3 pixels=base*tint+vec3(.005,.003,.013);
        pixels+=rim*(1.-smoothstep(.22,.32,edge))*smoothstep(-.41,.23,N.y+.43*N.x)*.69;
        gl_FragColor=vec4(pixels,1.);
        #include <colorspace_fragment>
      }`,
  });
  const strokes = [];
  body.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.geometry.attributes.color) return;
    mesh.material = paint;
    strokes.push([mesh.parent, new T.Mesh(mesh.geometry, outline)]);
  });
  for (const [part, line] of strokes) part.add(line);
}
