import { Color, DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial, ShaderChunk, Vector3 } from 'three';

// Skin and cloth without a single image. Patterns, threads, pores and stitches
// are computed per pixel from the place a point has on the body at rest, so
// they never blur, stretch or show a seam.
const NOISE = /* glsl */ `
float hash31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z);}
// Tilts the normal by the slope of a height in metres.
vec3 raised(vec3 n,float h){vec3 a=dFdx(vViewPosition),b=dFdy(vViewPosition);vec3 r=cross(b,n),s=cross(n,a);float d=dot(a,r);
  vec3 g=sign(d)*(dFdx(h)*r+dFdy(h)*s);return normalize(abs(d)*n-g);}
`;
const VARY = 'varying vec3 vRest;varying vec3 vRestN;varying float vEdge;varying float vSeam;\n';

// Both sides are drawn and the normal of the mesh counts on both.
const FLIP = 'float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;';
function steady(fragment) {
  if (!ShaderChunk.normal_fragment_begin.includes(FLIP)) throw new Error('three.js changed its normals, adapt materials.js');
  return fragment.replace('#include <normal_fragment_begin>', ShaderChunk.normal_fragment_begin.replace(FLIP, 'float faceDirection = 1.;'));
}

function patch(material, { both = false, seam = false, head = '', color = '', normal = '', rough = '', direct = null, uniforms = {}, key }) {
  material.customProgramCacheKey = () => 'people-' + key;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = ('attribute float edge;' + (seam ? 'attribute float seam;' : '') + VARY + shader.vertexShader).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;vRestN=normal;vEdge=edge;vSeam=' + (seam ? 'seam' : '-1.') + ';');
    let f = VARY + shader.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + head);
    f = f.replace('#include <map_fragment>', '#include <map_fragment>\n' + color).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal);
    if (direct) f = f.replace('#include <lights_physical_pars_fragment>', direct(ShaderChunk.lights_physical_pars_fragment));
    shader.fragmentShader = both ? steady(f) : f;
  };
  return material;
}

const LIGHT = 'vec3 irradiance = dotNL * directLight.color;';
// Light that enters skin leaves it a little further on, red the furthest. The
// edge of a shadow glows instead of turning grey.
const bleed = (chunk) => {
  if (!chunk.includes(LIGHT)) throw new Error('three.js changed its light code, adapt materials.js');
  return chunk.replace(LIGHT, 'float turned = dot( geometryNormal, directLight.direction );\nvec3 wrap = vec3( .26, .09, .045 );\nvec3 irradiance = clamp( ( turned + wrap ) / ( 1. + wrap ), 0., 1. ) * directLight.color;');
};

export function skinMaterial({ freckles = 0, face = [0, 0, 0] } = {}) {
  return patch(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.52, vertexColors: true, side: DoubleSide }), {
    key: 'skin',
    both: true,
    uniforms: { freckles: { value: freckles }, face: { value: new Vector3(...face) } },
    head: 'uniform float freckles;uniform vec3 face;',
    color: /* glsl */ `
      float blot=noise3(vRest*46.)*.6+noise3(vRest*130.)*.4;
      diffuseColor.rgb*=mix(vec3(.95,.92,.91),vec3(1.04,1.045,1.045),blot);
      float fine=smoothstep(2.6,.9,length(vViewPosition));
      float pore=noise3(vRest*1500.);
      diffuseColor.rgb*=1.-fine*.05*(pore-.5);
      // Freckles: round dots of different sizes over the nose and the cheeks.
      vec3 f=(vRest-face)*1000.;
      float where=exp(-pow((f.y-46.)/16.,2.))*smoothstep(62.,26.,abs(f.x))*smoothstep(35.,60.,f.z);
      if(freckles*where>.02){
        float spot=0.;
        for(int k=0;k<2;k++){
          vec3 q=f/(k==0?3.1:4.7)+float(k)*17.3,c=floor(q+.5);
          vec3 h=fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)),dot(c,vec3(269.5,183.3,246.1)),dot(c,vec3(113.5,271.9,124.6))))*43758.5453);
          float r=.13+.15*h.x;
          spot=max(spot,step(h.z,where)*(.45+.55*h.y)*(1.-smoothstep(r*.45,r,length(q-c-(h-.5)*.45))));
        }
        diffuseColor.rgb*=mix(vec3(1.),vec3(.8,.6,.48),freckles*spot*smoothstep(3.4,1.4,length(vViewPosition)));
      }`,
    // Under the hair (the edge is negative there) nothing shines.
    rough: 'roughnessFactor=mix(clamp(roughnessFactor+.14*(noise3(vRest*210.)-.5),.3,.9),1.,clamp(-vEdge,0.,1.));',
    normal: 'normal=raised(normal,(noise3(vRest*1100.)*.00005+noise3(vRest*340.)*.00009)*smoothstep(3.2,.8,length(vViewPosition)));',
    direct: bleed,
  });
}

// Designs share one shader. `a`, `b` and `c` are the colours, `kind` picks the cut.
const DESIGNS = { plain: 0, chest: 1, panel: 2, hoops: 3, split: 4, shorts: 5, sock: 6 };
export function clothMaterial({ seam = false, design = 'plain', a, b = a, c = b, thread = 0.0016, sheen = 0.5, band = 0.016 }) {
  const m = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.82, vertexColors: true, side: DoubleSide, sheen, sheenRoughness: 0.55, sheenColor: new Color(a).lerp(new Color(0xffffff), 0.35) });
  return patch(m, {
    seam,
    key: 'cloth' + (seam ? '-sewn' : ''),
    uniforms: { ca: { value: new Color(a) }, cb: { value: new Color(b) }, cc: { value: new Color(c) }, kind: { value: DESIGNS[design] }, thread: { value: thread }, band: { value: band } },
    head: /* glsl */ `
      uniform vec3 ca,cb,cc;uniform int kind;uniform float thread,band;
      float line(float d,float w){float f=fwidth(d);return 1.-smoothstep(w-f,w+f,abs(d));}
      float over(float d){float f=fwidth(d);return smoothstep(-f,f,d);}
      vec3 design(vec3 p,vec3 n){
        vec3 k=ca;float ax=abs(p.x);
        if(kind==1){float y=p.y-1.2-.04*sin(p.x*4.);k=mix(k,cb,over(y-.028)*over(.105-y));k=mix(k,cc,line(y-.014,.0045));k=mix(k,cc,line(y-.119,.0045));k=mix(k,ca,over(vSeam));}
        if(kind==2){float side=over(abs(p.z+.012)*-1.+.052+.1*(p.y-1.05))*over(ax-.07)*over(1.33-p.y-.35*(ax-.13));k=mix(k,cb,side);
          float yoke=p.y-1.375+.5*(ax-.1)*step(.1,ax)*0.;k=mix(k,cb,over(yoke-.02*cos(p.x*14.)));k=mix(k,cc,line(yoke-.02*cos(p.x*14.),.0022));}
        if(kind==3){float y=fract((p.y-.9)/.082);k=mix(k,cb,over(y-.5)*over(1.4-p.y));}
        if(kind==4){float d=p.y-1.17-.62*p.x;k=mix(k,cb,over(-d));k=mix(k,cc,line(d,.005));k=mix(k,cb,over(vSeam));}
        if(kind==5){float s=over(ax-.135-.16*(.96-p.y))*over(.035-abs(p.z+.01+.12*(.9-p.y)));k=mix(k,cb,s);}
        if(kind==6){float y=vEdge;k=mix(k,cb,over(y-.018)*over(.03-y));k=mix(k,cc,over(y-.036)*over(.042-y));}
        return k;}
      vec2 weaveAt(vec3 p,vec3 n){n=abs(n);return (n.z>n.x?p.xy:p.zy)/thread;}`,
    color: /* glsl */ `
      vec3 cloth=design(vRest,vRestN);
      vec2 knit=weaveAt(vRest,vRestN);
      float seen=1.-smoothstep(.12,.34,max(fwidth(knit.x),fwidth(knit.y)));
      float loop=sin(6.283*knit.x)*sin(6.283*(knit.y+.25*sin(6.283*knit.x)));
      cloth*=1.+seen*.16*loop;
      cloth*=.965+.07*noise3(vRest*22.);
      // The hem is folded over and sewn down with two rows of stitches.
      float inHem=step(.0005,vEdge)*over(band-vEdge);
      float rowA=line(vEdge-band+.0022,.0007),rowB=line(vEdge-band+.0052,.0007);
      float dash=smoothstep(.2,.35,abs(fract((vRest.x+vRest.z)*240.)-.5)*2.);
      float near=1.-smoothstep(.0006,.0022,fwidth(vEdge));
      cloth*=1.-.18*(rowA+rowB)*dash*near*step(.0005,vEdge);
      cloth*=1.-.28*line(vEdge-band,.0009)*step(.0005,vEdge);
      cloth*=1.-.35*line(vSeam,.0011);
      // Inside a sleeve or a trouser leg it is dark.
      if(!gl_FrontFacing)cloth*=.16;
      else if(vEdge<-.0005)cloth*=mix(.55,.22,smoothstep(0.,.02,-vEdge));
      diffuseColor.rgb*=cloth;`,
    normal: /* glsl */ `
      float rumple=noise3(vRest*vec3(70.,48.,70.))*.0011+noise3(vRest*vec3(150.,120.,150.))*.0004;
      normal=raised(normal,rumple-.0008*line(vSeam,.0022)+seen*thread*.09*loop+.0007*smoothstep(-.0008,.0012,band-vEdge));`,
  });
}

// Iris, pupil and the white of the eye from the angle to the middle of the eye.
export function eyeMaterial(color = 0x5a3a22) {
  const m = new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.05, envMapIntensity: 0.6 });
  m.customProgramCacheKey = () => 'people-eye';
  m.onBeforeCompile = (shader) => {
    shader.uniforms.iris = { value: new Color(color) };
    shader.vertexShader = 'varying vec3 vRest;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest=position;');
    shader.fragmentShader =
      'varying vec3 vRest;uniform vec3 iris;\n' +
      shader.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE).replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 e=normalize(vRest);float r=length(e.xy)*(e.z>0.?1.:9.),a=atan(e.y,e.x),w=fwidth(r)+.004;
        vec3 white=mix(vec3(.74,.7,.66),vec3(.66,.47,.42),smoothstep(.5,1.,abs(e.x))*.8);
        float ray=noise3(vec3(a*9.,r*7.,1.))*.6+noise3(vec3(a*24.,r*14.,4.))*.4;
        vec3 ring=iris*(.55+.95*ray)*mix(1.5,.75,smoothstep(.2,.45,r));
        ring=mix(ring,iris*.18,smoothstep(.4,.49,r));
        vec3 k=mix(ring,white,smoothstep(.49-w,.505+w,r));
        k=mix(vec3(.012),k,smoothstep(.185-w,.195+w,r));
        // The upper lid shades the top of the eye.
        k*=mix(1.,.4,smoothstep(.0,.36,e.y));k*=mix(1.,.72,smoothstep(.2,.5,-e.y));
        diffuseColor.rgb*=k*vec3(.94,.93,.92);`,
      );
  };
  return m;
}

// Hair shines in a band across the strands.
export function hairMaterial() {
  const m = new MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.56, side: DoubleSide, anisotropy: 0.6, anisotropyRotation: Math.PI / 2, specularIntensity: 0.3 });
  m.customProgramCacheKey = () => 'people-hair';
  // A strand is lit as a round one from both sides.
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying float vAcross;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAcross=uv.x;');
    // Strands thinner than a pixel would glitter, so far away they do not shine.
    shader.fragmentShader = 'varying float vAcross;\n' + steady(shader.fragmentShader).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nfloat close=1.-smoothstep(.15,.6,fwidth(vAcross));material.specularColor*=close;material.specularF90*=close;');
  };
  return m;
}
