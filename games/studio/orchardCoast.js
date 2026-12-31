import * as T from "three";

// Project the island surface to sea level. The depth below the waves is
// interpolated per triangle, keeping foam on the actual waterline.
export function lagoon(scene, ground) {
  const plane = new T.BufferGeometry();
  plane.setAttribute("position", ground.attributes.position);
  plane.setIndex(ground.index);
  const phase = scene.getObjectByName("Puddles")?.material.uniforms.time ?? {
    value: 0,
  };
  const water = new T.Mesh(
    plane,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      fog: true,
      uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), phase },
      vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      varying vec3 world;
      varying float depth;
      void main(){
        depth=-3.7-position.y;
        world=vec3(position.x,-3.7,position.z);
        vec4 mvPosition=modelViewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }
    `,
      fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      varying vec3 world;
      varying float depth;
      uniform float phase;
      void main(){
        vec3 view=normalize(cameraPosition-world);
        vec2 p=world.xz;
        float t=phase;
        float swell=sin(p.x*.65 + p.y*1.1 + t);
        float drift=sin(p.y*.71-p.x*.4-.72*t);
        float ripple=sin(p.y*5.3+p.x*.42+swell*3.+drift-2.4*t)
                    +.59*sin(p.x*2.3-p.y*10.+3.*drift-3.2*t)
                    +.26*sin(p.y*16.+p.x*8.+swell*4.+2.*t);
        float distanceToShore=depth+.26*swell+.13*ripple;
        float foam=1.-smoothstep(.24,.75,distanceToShore);
        foam+=.46*(1.-smoothstep(.025,.16,abs(distanceToShore-1.1-.25*drift)));
        float reflected=1.-smoothstep(.01,.34,view.y);
        float shafts=sin(p.x*.33-.18*p.y+.28*ripple);
        vec3 color=mix(vec3(.36,.97,.84),vec3(.015,.48,.77),smoothstep(.1,21.,depth+1.6*drift));
        color+=vec3(.04,.12,.09)*(.5*ripple+.34*drift+.55*swell);
        color=mix(color,vec3(.59,.92,1.),clamp(reflected*(.7+shafts*.23+.13*ripple),0.,1.));
        float beam=exp(-5.*abs(view.x+.33+.05*ripple));
        color+=beam*vec3(.18,.12,.06);
        float glint=smoothstep(1.52,1.86,ripple+.27*beam)*(.29+.45*beam);
        color=mix(color,vec3(.98,1.,.99),clamp(foam+glint,0.,1.));
        gl_FragColor=sRGBTransferEOTF(vec4(color,1.));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
    }),
  );
  scene.add(water);
}

// A central vein and two notched edges form a folded, curling palm leaf.
export function palmFrond() {
  const pts = [],
    indices = [],
    uv = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    for (let side = -1; side <= 1; side++) {
      const w = Math.sin(t * Math.PI) ** 0.62;
      pts.push(
        t * 4.45,
        4.8 * t - 6.4 * t * t - Math.abs(side) * w * 0.36,
        w * side * (i % 2 ? 0.95 : 0.57),
      );
      uv.push(t, side * 0.5 + 0.5);
      const k = i * 3 + side + 1;
      if (i && side > -1)
        indices.push(
          k - 4,
          k - 3,
          k,
          k,
          k - 1,
          k - 4,
          k,
          k - 3,
          k - 4,
          k - 4,
          k - 1,
          k,
        );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  const faces = g.toNonIndexed();
  faces.computeVertexNormals();
  return faces;
}

// The sheet curls away from the rim and widens into spray at sea level.
export function cascade(scene, x, z, height, side) {
  const phase = scene.getObjectByName("Puddles")?.material.uniforms.time ?? {
    value: 0,
  };
  const geo = new T.PlaneGeometry(1, 1, 16, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i),
      v = pos.getY(i) + 0.5;
    pos.setXYZ(
      i,
      u * (19 + (1 - v) ** 5 * 16),
      v * height,
      Math.sqrt(1 - v) * 10 + 0.3 * Math.sin(u * 35),
    );
  }
  const mat = new T.ShaderMaterial({
    fog: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), phase },
    vertexShader: /* glsl */ `
     #include <fog_pars_vertex>
     varying vec2 flow;
     void main(){
       flow=uv;
       vec4 mvPosition=modelViewMatrix*vec4(position,1.);
       gl_Position=projectionMatrix*mvPosition;
       #include <fog_vertex>
     }
   `,
    fragmentShader: /* glsl */ `
     #include <fog_pars_fragment>
     varying vec2 flow;
     uniform float phase;
     void main(){
       float y=flow.y, x=flow.x-.5;
       float a=y*10.+phase*6.;
       float streak=sin(x*83.+.63*sin(a))+sin(x*142.+a*.21)+.6*cos(x*285.+a*.54);
       float spray=1.-smoothstep(.03,.31,y+.025*streak);
       float width=.27+.09*spray+.018*streak;
       float edge=1.-smoothstep(width-.082,width,abs(x));
       float haze=spray*(1.-smoothstep(.19,.5,abs(x)));
       vec3 blue=mix(vec3(.19,.67,.96),vec3(.98,1.,1.),clamp(.67+.18*streak+.24*spray,0.,1.));
       gl_FragColor=sRGBTransferEOTF(vec4(blue,max(haze*.72,edge*.93)));
       #include <colorspace_fragment>
       #include <fog_fragment>
     }
   `,
  });
  const obj = new T.Mesh(geo, mat);
  obj.position.set(x, -3.85, z);
  obj.rotation.y = -side * 0.82;
  scene.add(obj);
}
