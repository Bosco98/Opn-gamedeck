import * as T from "three";
import { modelBatches } from "./model-batches.js";
const shades = [0xe50b11, 0x169cdf, 0xffb218, 0x676589, 0x0ba588, 0xe4e6e8];
// Taper the contact shadow at the tires so it reads clearly on painted curbs.
const shadowMap = new T.DataTexture(new Uint8Array(64 * 64 * 4), 64, 64);
for (let i = 0; i < 4096; i++) {
  const x = Math.abs((i % 64) - 31.5) / 32,
    z = Math.abs(Math.floor(i / 64) - 31.5) / 32;
  const edge = Math.hypot(Math.max(0, x - 0.52), Math.max(0, z - 0.64));
  const alpha = 255 * (1 - T.MathUtils.smoothstep(edge, 0, 0.35));
  shadowMap.image.data.set([255, 255, 255, alpha], i * 4);
}
shadowMap.magFilter = T.LinearFilter;
shadowMap.needsUpdate = true;
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import shellURL from "./alta.glb?url";
import wheelURL from "./wheel.glb?url";

const loader = new GLTFLoader();
const assets = Promise.all([shellURL, wheelURL].map((url) => loader.loadAsync(url)));
const finish = {
  glass: [0x21263f, 0.63, 0.115],
  carbon: [0x101014, 0.38, 0.35],
  chrome: [0x989fa6, 0.83, 0.24],
  rubber: [0x0d0d10, 0.025, 0.79],
  gunmetal: [0x79828e, 0.78, 0.255],
  steel: [0x858888, 0.74, 0.35],
  gold: [0xfcb547, 0.7, 0.29],
  ice: [0xeaeeff, 0.1, 0.2],
  garnet: [0x3f0308, 0.3, 0.21],
  led: [0xf60d04, 0.05, 0.16],
  lens: [0x8e0400, 0.14, 0.22],
};
function batch(model, paint, id) {
  const group = new T.Group();
  for (const [key, geo] of modelBatches(model)) {
    const [color, metalness, roughness] = finish[key] || [paint, 0.29, 0.205];
    const mat =
      key === "paint" || key === "glass"
        ? new T.MeshPhysicalMaterial({
            color,
            metalness,
            roughness,
            clearcoat: 1,
            clearcoatRoughness: 0.105,
          })
        : new T.MeshStandardMaterial({ color, metalness, roughness });
    if (key === "led") mat.emissive.setHex(0xff3216);
    if (key === "lens") mat.emissive.setHex(0x3b0304);

    if (key === "paint" || key === "glass") {
      mat.customProgramCacheKey = () => key;

      mat.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying vec3 carPosition;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\ncarPosition=position;",
          );
        shader.uniforms.livery = { value: id };
        shader.fragmentShader =
          "varying vec3 carPosition;uniform float livery;\n" +
          shader.fragmentShader.replace(
            "#include <color_fragment>",
            `#include <color_fragment>
    float x=abs(carPosition.x);
    float z=carPosition.z;
    float h=carPosition.y;
    ${
      key === "paint"
        ? `
    float stripe=abs(carPosition.x-(livery>0.5?.234:0.));
    float edge=1.-smoothstep(.005,.008,abs(stripe-.16));
    if(livery<2. && h>.38 && (stripe<.129 || edge>.5)) diffuseColor.rgb=vec3(.83,.89,.94);
    // Specks and stone strikes accumulate below the boot and aft of the wheels.
    vec2 chip=floor(vec2(carPosition.x+z*.83,h)*226.);
    float dust=fract(sin(dot(chip,vec2(.6342,.0125)))*12138.);
    float dirt=1.-smoothstep(.32,.82,h);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.21,.128),dirt*pow(dust,4.)*.84);
    if(livery>1.5 && h>1.31) diffuseColor.rgb*=.095;
    if(x>.89 && abs(z)<1.99 && h<.354+.045*z) diffuseColor.rgb*=.23;
    if(x>.91 && abs(h-.37-.045*z)<.016) diffuseColor.rgb=vec3(.925);
    if(x>.947 && abs(z)<.91 && h>.37 && h<.67) {
      vec2 uv=vec2(z,h-.511);
      if(length(uv)<.149) diffuseColor.rgb=vec3(.87);
      if(abs(uv.y)<.093 && abs(abs(uv.x+.28*uv.y)-.038)<.022) diffuseColor.rgb=vec3(.009);
    }
    `
        : `
    // Warm highlights sweep across the convex rear glass and fade under the roof.
    float sweep=pow(max(0.,1.-abs(h-1.09+.24*x+.095*carPosition.x)*4.),2.);
    diffuseColor.rgb+=vec3(.19,.09,.042)*sweep;
    `
    }`,
          );
        // Darken lower panels and the area under the spoiler. Keep the sky reflections on the shoulders.
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
    outgoingLight *= mix(.18,1.,smoothstep(.13,.95,h));
    outgoingLight *= 1.-.42*smoothstep(1.49,2.10,z)*(1.-smoothstep(.8,.98,x));
    vec3 N=inverseTransformDirection(normal,viewMatrix);
    vec3 V=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
    vec3 dusk=normalize(vec3(-.33,.25,-.94));
    float grazing=pow(1.-clamp(dot(N,V),0.,1.),2.);
    float alpenglow=pow(max(0.,dot(reflect(-V,N),dusk)),15.);
    float silhouette=smoothstep(.0,.62,dot(N,dusk));
    outgoingLight+=vec3(1.,.42,.12)*(grazing*(.06+1.9*silhouette)+alpenglow*.62);
    ${
      key === "paint"
        ? `
      // Directional gravel scuffs, concentrated on the wheel arches and bumper.
      vec2 coord=vec2(carPosition.x+z*1.1,h+sin(z*14.+x*9.)*.007);
      vec2 cell=floor(coord*vec2(39.,136.));
      float scratch=fract(sin(dot(cell,vec2(3.356,13.12)))*12783.);
      float wear=max(1.-smoothstep(.31,.61,h),smoothstep(.71,1.02,x)*(1.-smoothstep(.78,.99,h)));
      float scar=smoothstep(.82,.985,scratch)*wear;
      outgoingLight=mix(outgoingLight,vec3(.38,.223,.12),scar*.56);
      outgoingLight+=vec3(.36,.21,.115)*pow(dust,6.)*wear;
      outgoingLight+=vec3(.11,.006,.001)*smoothstep(.82,1.04,x);
    `
        : `
      vec3 reflected=reflect(-V,N);
      float skyline=smoothstep(.23,.26,reflected.y+.051*sin(reflected.x*19.));
      outgoingLight+=mix(vec3(.006,.01,.032),vec3(.16,.073,.051),skyline);
    `
    }
    #include <opaque_fragment>`,
        );
      };
    }
    const mesh = new T.Mesh(geo, mat);
    mesh.name = key;
    group.add(mesh);
  }
  return group;
}

function glowMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d"),
    gradient = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, "white");
  gradient.addColorStop(0.26, "#ffffff5c");
  gradient.addColorStop(1, "#ffffff00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 96, 96);
  return new T.CanvasTexture(canvas);
}
const glow = glowMap();
function flare(group, x, y, z, color, w, h) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({ map: glow, color, blending: T.AdditiveBlending, depthWrite: false }),
  );
  sprite.position.set(x, y, z);
  sprite.scale.set(w, h, 1);
  group.add(sprite);
  return sprite;
}
let wheelModel;
export function coupe(id) {
  const group = new T.Group(),
    jets = new T.Group();
  group.add(jets);
  group.userData.jets = jets;
  const wheels = [];
  const spill = [],
    halos = [];
  for (const side of [-1, 1]) {
    const lamp = new T.Mesh(
      new T.PlaneGeometry(1.39, 3.4),
      new T.MeshBasicMaterial({
        map: glow,
        color: 0xff280e,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.27,
      }),
    );
    lamp.rotation.x = -Math.PI * 0.5;
    lamp.position.set(side * 0.66, 0.056, 2.9);
    spill.push(lamp);
    group.add(lamp);
    const headlamp = lamp.clone();
    headlamp.material = lamp.material.clone();
    headlamp.material.color.setHex(0xffe1b0);
    headlamp.material.opacity = 0.42;
    headlamp.scale.set(2.03, 2.73, 1);
    headlamp.position.set(side * 0.74, 0.044, -4.7);
    group.add(headlamp);
  }
  const contact = new T.Mesh(
    new T.PlaneGeometry(2.69, 5.55),
    new T.MeshBasicMaterial({
      map: shadowMap,
      color: 0x000000,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = 0.018;
  group.add(contact);
  group.userData.drive = (distance, steer, brake) => {
    for (const wheel of wheels) {
      wheel.rotation.x = ((wheel.position.x > 0 ? -1 : 1) * distance) / 0.369;
      wheel.rotation.y = (wheel.position.x > 0 ? 0 : Math.PI) - (wheel.position.z < 0 ? steer * 0.27 : 0);
    }
    for (const light of spill) light.material.opacity = brake ? 0.93 : 0.55;
    for (const halo of halos) halo.material.opacity = brake ? 0.96 : 0.54;
    if (group.userData.lamp) group.userData.lamp.emissiveIntensity = brake ? 4.7 : 1.63;
  };
  group.userData.ready = assets.then(([shell, rim]) => {
    const body = batch(shell.scene, shades[id], id);
    group.userData.lamp = body.getObjectByName("led").material;
    group.add(body);
    wheelModel ??= batch(rim.scene, 0x484849);
    for (const side of [-1, 1]) {
      for (const axle of [-1, 1]) {
        const wheel = wheelModel.clone();
        wheel.rotation.z = -Math.PI / 2;
        wheel.position.set(side * (axle > 0 ? 0.932 : 0.873), 0.37, axle * 1.43);
        wheel.rotation.order = "YXZ";
        wheels.push(wheel);
        group.add(wheel);
      }
      for (const x of [0.505, 0.798]) {
        halos.push(flare(group, side * x, 0.612, 2.354, 0xff1004, 0.87, 0.67));
        flare(group, side * x, 0.612, 2.358, 0xff3309, 0.22, 0.19).material.opacity = 0.72;
      }
      halos.push(flare(group, side * 0.65, 0.612, 2.36, 0xff2305, 1.67, 0.064));
      halos.push(flare(group, side * 0.598, 0.811, 2.286, 0xf51b01, 0.79, 0.134));
      for (const x of [0.622, 0.802]) {
        flare(jets, side * x, 0.259, 2.42, 0x339aff, 0.28, 0.31);
        flare(jets, side * x, 0.259, 2.49, 0xb6eaff, 0.13, 0.13);
      }
    }
  });
  const shadow = new T.Mesh(
    new T.PlaneGeometry(4.1, 6.42),
    new T.MeshBasicMaterial({
      map: shadowMap,
      color: 0x00040a,
      transparent: true,
      opacity: 0.81,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  group.add(shadow);
  return group;
}
