import * as T from "three";
export function wetGround({
  material,
  reflection,
  light,
  grid,
  pools,
  crossingGrade = false,
}) {
  if (
    !material?.isMeshStandardMaterial ||
    !reflection?.texture ||
    !light?.isTexture
  )
    throw new Error("Expected PBR material, reflection target and light atlas");
  if (
    !pools.length ||
    pools.some(
      (p) =>
        p.length !== 4 || !p.every(Number.isFinite) || p[2] <= 0 || p[3] <= 0,
    )
  )
    throw new Error("Expected puddles [x,z,radiusX,radiusZ]");
  if (
    grid.atlas.length !== 4 ||
    !grid.atlas.every(Number.isFinite) ||
    grid.atlas[2] <= 0 ||
    grid.atlas[3] <= 0 ||
    !(grid.range > 0)
  )
    throw new Error("Invalid atlas bounds or range");
  const base = material.clone();
  const basins = pools.map((p) => new T.Vector4(...p));
  const wet = (x, z) => {
    const edge =
      0.042 * Math.sin(x * 61 + Math.sin(z * 48)) +
      0.064 * Math.cos(z * 39 + Math.sin(x * 50));
    return basins.some(
      (p) => Math.hypot((x - p.x) / p.z, (z - p.y) / p.w) + edge < 0.99,
    );
  };
  const rings = Array.from({ length: 20 }, () => new T.Vector4(0, 0, -50, 0));
  const active = { value: 0 },
    packed = rings.map((v) => v.clone());
  let slot = 0;
  const clock = { value: 0 },
    res = { value: new T.Vector2() };
  base.customProgramCacheKey = () =>
    "wet-ground-v2-" + basins.length + "-" + crossingGrade;
  base.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      atlas: { value: light },
      mirrorMap: { value: reflection.texture },
      pools: { value: basins },
      atlasRect: { value: new T.Vector4(...grid.atlas) },
      atlasRange: { value: grid.range },
      rings: { value: packed },
      activeWaves: active,
      elapsed: clock,
      res,
    });
    s.vertexShader =
      "varying vec3 streetPos;\n" +
      s.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nstreetPos=(modelMatrix*vec4(transformed,1.)).xyz;",
      );
    s.fragmentShader =
      `
 varying vec3 streetPos;
 uniform sampler2D atlas,mirrorMap;
 uniform vec4 atlasRect;
 uniform float atlasRange;
 uniform vec4 pools[${basins.length}],rings[20];
 uniform float elapsed;
 uniform int activeWaves;
 uniform vec2 res;
 ` +
      s.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
 #include <map_fragment>
 vec2 pt=streetPos.xz;
 vec2 atlasUV=(pt-atlasRect.xy)*vec2(1.,-1.)/atlasRect.zw+.5;
 vec3 baked=texture2D(atlas,clamp(atlasUV,0.,1.)).rgb*atlasRange;
 ${crossingGrade ? "diffuseColor.rgb*=mix(vec3(.38,.52,.68),baked*1.11,.77);" : ""}
 float edge=9.;vec4 basin=pools[0];
 for(int i=0;i<${basins.length};i++){vec4 pool=pools[i];float e=length((pt-pool.xy)/pool.zw);if(e<edge){edge=e;basin=pool;}}
 edge+=.042*sin(pt.x*61.+sin(pt.y*48.))+.064*cos(pt.y*39.+sin(pt.x*50.));
 float wet=1.-smoothstep(.94,1.035,edge);
 ${crossingGrade ? "diffuseColor.rgb*=.65+.32*smoothstep(1.,1.6,edge);" : "diffuseColor.rgb*=1.0-.35*wet;"}
 `,
        )
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>
        ${crossingGrade ? "" : "reflectedLight.indirectDiffuse += material.diffuseColor * baked * RECIPROCAL_PI;"}`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `
 #include <roughnessmap_fragment>
 roughnessFactor=mix(max(.31,roughnessFactor),.18,wet);
 `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
 #include <normal_fragment_maps>
 // The two footfalls in each impulse share phase. Sum signed surface
 // gradients before lighting, so crests can reinforce or cancel.
 vec2 slope=vec2(0.);
 float footprint=max(length(dFdx(pt)),length(dFdy(pt)));
 if(wet>.001){
   vec2 flow=vec2(sin(pt.y*76.+pt.x*26.),cos(pt.x*58.-pt.y*31.));
   slope=.003*flow;
   for(int j=0;j<activeWaves;j++){
     vec4 wave=rings[j];float age=elapsed-wave.z;
     if(length((wave.xy-basin.xy)/basin.zw)<1.14){
       vec2 delta=pt-wave.xy;
       float r=length(delta);
       float radius=age*wave.w;
       if(r>radius+.054)continue;
       vec2 dir=delta/max(.0002,r);
       float dist=r*(1.+.057*dot(dir,flow)+.032*sin(dot(pt,vec2(99.,62.))));
       float front=dist-radius;
       float spread=.018+radius*.22;
       float u=(front+spread*.42)/spread;
       float k=wave.w>.3?251.:396.;
       float phase=k*front-1.3*u*u;
       float envelope=exp(-u*u*1.54-age*1.9)*(1.-smoothstep(.68,1.2,age));
       float amp=envelope*(1.-smoothstep(1.25,3.14,k*footprint));
       slope+=dir*amp*(.108*cos(phase)+.037*cos(phase*1.57-age*5.));
     }
   }
   slope*=1.-smoothstep(.76,1.05,edge);
 }
 vec3 surface=normalize(mat3(viewMatrix)*vec3(-slope.x,1.,-slope.y));
 normal=normalize(mix(normal,surface,.977*wet));
 `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
 if(wet>.001){
 vec2 distortion=vec2(slope.x,-slope.y)*.31;
 float glint=pow(min(1.,length(slope)*8.),2.);
 vec2 uv=gl_FragCoord.xy/res;
 vec3 reflected=texture2D(mirrorMap,vec2(uv.x,1.-uv.y)+distortion).rgb;
 float fresnel=pow(1.-normalize(cameraPosition-streetPos).y,3.);
 outgoingLight=mix(outgoingLight,outgoingLight*.24+reflected*(.23+.68*fresnel)+vec3(.23,.32,.4)*glint,wet);
 }
 #include <opaque_fragment>`,
        );
  };
  return {
    material: base,
    wet,
    update(t) {
      clock.value = t;
      res.value.set(reflection.width, reflection.height);
      active.value = 0;
      for (const ring of rings)
        if (ring.w > 0 && t >= ring.z && t - ring.z < 1.2)
          packed[active.value++].copy(ring);
    },
    splash(x, z, t, big = false, angle = 0, sole = 0.048) {
      const width = big ? sole : 0.013;
      for (const side of [-1, 1]) {
        rings[slot++ % rings.length].set(
          x + side * width * Math.cos(angle),
          z - side * width * Math.sin(angle),
          t,
          big ? 0.43 : 0.236,
        );
      }
    },
  };
}
