import * as T from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import slab from "./bazaar/slabs.webp";
import normals from "./bazaar/normals.webp";

// Live reflections follow moving fighters. Break them into small puddles using
// the actual stone relief, with long streaks along the line of sight.
export function wetStreet(scene) {
  const shader = Reflector.ReflectorShader;
  const surface = new Reflector(new T.PlaneGeometry(44, 58), {
    textureWidth: 768,
    textureHeight: 384,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      ...shader,
      vertexShader: shader.vertexShader.replace(
        "void main() {",
        "varying vec2 pavement; void main() { pavement=position.xy;",
      ),
      fragmentShader: `
      uniform sampler2D tDiffuse,albedo,relief;
      uniform vec4 waves[6];
      varying vec4 vUv;
      varying vec2 pavement;
      void main(){
        vec2 p=pavement;
        vec2 tile=p*vec2(.23,.312);
        vec3 rock=texture2D(albedo,tile).rgb;
        vec2 slope=texture2D(relief,tile).rg-.5;
        float low=texture2D(albedo,tile*.421).r;
        float wet=smoothstep(.024,.126,low+.33*slope.x-.11*slope.y);
        float damp=1.-smoothstep(.18,.28,low);
        wet=max(wet,.48*damp);
        float shine=0.;
        for(int i=0;i<6;i++){
          float age=waves[i].z;
          if(age>=1.2)continue;
          float power=sqrt(waves[i].w);
          vec2 delta=p-waves[i].xy;
          float dist=length(delta);
          float crest=dist-age*(1.78+1.55*power)-.136;
          float envelope=1.-smoothstep(.031,.22+.158*power,abs(crest));
          float strength=envelope*power*(1.-smoothstep(.053,.45+.75*power,age));
          float rise=cos(crest*43.+1.87*slope.y);
          slope+=delta/max(.002,dist)*rise*strength*.83;
          shine+=strength*max(0.,rise)*max(0.,rise);
        }
        vec2 variation=texture2D(relief,p*vec2(.86,2.5)).xy-.5;
        vec2 uv=vUv.xy/vUv.w;
        uv+=(slope*.67+variation*.267)*vec2(.11,.39)*(1.13-.44*wet);
        vec3 light=texture2D(tDiffuse,uv).rgb*.54;
        light+=texture2D(tDiffuse,uv+vec2(.003,.022)).rgb*.23;
        light+=texture2D(tDiffuse,uv-vec2(.003,.022)).rgb*.23;
        float ring=1.-smoothstep(.014,.036,abs(length(p*vec2(.73,1.)) - 2.42));
        float chips=smoothstep(.025,.124,rock.g);
        ring*=chips*(.57+.424*wet);
        float radiusMark=length(p*vec2(.73,1.));
        float edge=1.-smoothstep(.006,.019,abs(radiusMark-2.337));
        ring+=edge*chips*.55;
        vec3 floorColor=mix(vec3(.28,.275,.36),vec3(3.1,1.09,.36),ring)*rock;
        vec3 col=floorColor+light*(.398+wet*1.29)*smoothstep(.01,.154,rock.r);
        float lanterns=pow(.5+.5*sin(p.x*6.2+p.y*.25+variation.x*3.),9.);
        float lamps=pow(max(0.,cos((p.x-.13)*1.56+variation.y*.57)),5.);
        col+=rock*(.17+.4*wet)*vec3(.85,.22,.037)*lanterns;
        col+=rock*lamps*vec3(.03,.067,.117);
                // Light pools and long glints are anchored to the two pagoda lamps,
        // the spot fixtures under the awnings and the moonlit alley.
        vec2 q=vec2(abs(p.x),p.y);
        vec2 around=q-vec2(2.93,1.34);
        float radius=length(around);
        float spill=exp(-1.6*radius*radius);
        float ribs=pow(abs(sin(2.*atan(around.y,around.x)+.91)),.36);
        float lamp=exp(-abs(around.x+.48*around.y+.3*variation.x)*6.1)*
          exp(-.48*abs(around.y));
        vec2 pool=(q-vec2(2.18,.49))*vec2(.84,.66);
        float amber=1.-smoothstep(.22,1.24,length(pool)+.17*variation.y);
        float sheen=smoothstep(.01,.155,rock.g)*(.7+wet*.6);
        float caustic=pow(max(0.,1.-abs(slope.y+.086)*5.3),3.);
        vec3 poolColor=vec3(1.,.355,.057);
        col+=poolColor*sheen*(spill*(.61+1.74*ribs)+amber*(.18+.421*caustic)+lamp*.95);
        float reflection=exp(-abs(around.x+.22*around.y)*17.);
        col+=vec3(1.6,.79,.202)*sheen*reflection*exp(-.78*abs(around.y));
        float blueGap=exp(-.85*p.x*p.x);
        col+=vec3(.05,.305,.63)*blueGap*sheen*(.136+caustic*.38);
        // Dirty mortar and chips interrupt the reflected strip at slab edges.
        col*=.71+.37*chips;
        col+=shine*mix(vec3(.56,.874,1.422),vec3(1.291,.854,.43),wet)*(.69+.63*chips);

        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    },
  });
  const loader = new T.TextureLoader();
  for (const [name, url] of [
    ["albedo", slab],
    ["relief", normals],
  ]) {
    const texture = loader.load(url);
    if (name === "albedo") texture.colorSpace = T.SRGBColorSpace;
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.anisotropy = 4;
    surface.material.uniforms[name] = { value: texture };
  }
  surface.rotation.x = -Math.PI / 2;
  scene.add(surface);
  // Each event owns a slot. A flurry of steps replaces only the oldest
  // waves. The two cameras see exactly the same state during reflection.
  const waves = Array.from({ length: 6 }, () => new T.Vector4(0, 0, 3, 0));
  surface.material.uniforms.waves = { value: waves };
  const count = 256;
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.84,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    count,
  );
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  drops.count = 0;
  scene.add(drops);
  const particles = Array.from({ length: count }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    size: 0,
  }));
  const shape = new T.Object3D(),
    axis = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  const amber = new T.Color(0xe2c397),
    blue = new T.Color(0x84eafa);
  let wave = 0,
    slot = 0,
    seed = 127;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function hit(x, power) {
    if (!Number.isFinite(x + power)) return;
    const f = T.MathUtils.clamp(power, 0.1, 1);
    const z = (wave % 2 ? -0.14 : 0.14) * (1 - f);
    waves[wave++ % waves.length].set(x, -z, 0, f);
    for (let j = 0; j < Math.ceil(18 + 77 * f); j++) {
      const p = particles[slot++ % count];
      const a = j * 2.399 + rand() * 0.41;
      p.p.set(x + 0.089 * Math.sin(a), 0.013, z + 0.09 * Math.cos(a));
      p.v.set(Math.sin(a), 0.45 + rand(), Math.cos(a) * 0.77);
      p.v.multiplyScalar((0.53 + rand() * 0.94) * (1.42 + f * 1.73));
      p.size = 0.0045 + rand() * (0.008 + 0.005 * f);
    }
  }
  function update(dt) {
    for (const wave of waves) wave.z = Math.min(3, wave.z + dt);
    let n = 0;
    for (const p of particles) {
      if (!p.size) continue;
      p.p.addScaledVector(p.v, dt);
      p.p.y -= 6.5 * dt * dt;
      p.v.y -= 13 * dt;
      if (p.p.y < 0) {
        p.size = 0;
        continue;
      }
      shape.position.copy(p.p);
      shape.quaternion.setFromUnitVectors(up, axis.copy(p.v).normalize());
      shape.scale.set(p.size, p.size * (1 + 0.54 * p.v.length()), p.size);
      shape.updateMatrix();
      drops.setMatrixAt(n, shape.matrix);
      drops.setColorAt(n++, p.v.z < 0 ? amber : blue);
    }
    drops.count = n;
    if (n) {
      drops.instanceMatrix.needsUpdate = true;
      drops.instanceColor.needsUpdate = true;
    }
  }
  return { hit, update };
}
