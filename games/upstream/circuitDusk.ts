import * as THREE from "three";
import type { SpeedwayTrack } from "./track";

// Sky stops run from the zenith to the horizon. Keep some blue in the
// indirect light so the racing line remains legible in deep shadow.
const skies = {
  park: {
    stops: ["#111942", "#303b80", "#8264a3", "#ed8197", "#ffa679", "#ffda9e"],
    key: 0xffb179,
    strength: 3.44,
    fill: 0xadc6ff,
    ground: 0xb7879e,
    fog: 0xb393af,
    elevation: 0.25,
  },
  cairn: {
    stops: ["#121937", "#394680", "#976c99", "#ed8686", "#ffae68", "#ffe6a9"],
    key: 0xffb267,
    strength: 3.85,
    fill: 0xb1c4ff,
    ground: 0xbf899e,
    fog: 0xcf9e9c,
    elevation: 0.28,
  },
  canyon: {
    stops: ["#1c1642", "#493775", "#995789", "#ef7371", "#ff9d5e", "#ffd891"],
    key: 0xff9866,
    strength: 3.48,
    fill: 0xbabfff,
    ground: 0xd28379,
    fog: 0xc88b8c,
    elevation: 0.22,
  },
  bay: {
    stops: ["#091b47", "#284e92", "#726fa6", "#df87ad", "#ffac89", "#ffe2b6"],
    key: 0xffbb88,
    strength: 3.42,
    fill: 0x9dcfff,
    ground: 0xb389ab,
    fog: 0xbd9ab5,
    elevation: 0.16,
  },
  harbour: {
    stops: ["#040819", "#0d1c42", "#233968", "#484675", "#7b517c", "#ba687d"],
    key: 0xffcedf,
    strength: 1.78,
    fill: 0xa6caff,
    ground: 0xaf80ce,
    fog: 0x464466,
    elevation: 0.23,
  },
};

export function twilight(track: SpeedwayTrack) {
  return track.harbour
    ? skies.harbour
    : track.coast
      ? skies.bay
      : track.canyon
        ? skies.canyon
        : track.highland
          ? skies.cairn
          : skies.park;
}

export function duskLighting(
  track: SpeedwayTrack,
  sun: THREE.DirectionalLight,
  fill: THREE.HemisphereLight,
) {
  const sky = twilight(track);
  sun.color.setHex(sky.key);
  sun.intensity = sky.strength;
  sun.shadow.intensity = track.harbour ? 0.68 : 0.85;
  fill.color.setHex(sky.fill);
  fill.groundColor.setHex(sky.ground);
  fill.intensity = track.harbour ? 1.81 : 1.68;
}

export function paintDusk(track: SpeedwayTrack, gradient: CanvasGradient) {
  const levels = track.harbour
    ? [0, 0.53, 0.76, 0.86, 0.94, 1]
    : [0, 0.42, 0.62, 0.76, 0.9, 1];
  twilight(track).stops.forEach((colour, i) =>
    gradient.addColorStop(levels[i], colour),
  );
}

// Keep the disc aligned with the shadow map on mirrored layouts. Twilight
// at the port is late enough for just the afterglow to remain.
export const solarGlow = `
  float halo = pow(angle, 13.);
  float aureole = pow(angle, 158.);
  outgoingLight = mix(outgoingLight, vec3(1.,.395,.121), halo*.45);
  outgoingLight += vec3(1.,.38,.078)*(.32*halo+.71*aureole);
  outgoingLight += vec3(1.,.69,.23)*.45*pow(angle, 780.);
  float edge = max(.000025, fwidth(angle));
  float disc = smoothstep(.99948-edge,.99948+edge,angle);
  outgoingLight = mix(outgoingLight,vec3(1.,.98,.76),disc);
`;

// A pair of recessed lamps in each barrier panel. Measure both materials
// in panel lengths to put the spill directly beneath each lamp, including
// on courses whose total length isn't an integral number of panels.
export function railLights(
  material: THREE.MeshLambertMaterial,
  track: SpeedwayTrack,
  curb: boolean,
) {
  const ratio =
    Math.round(track.totalLength / 18) / Math.round(track.totalLength / 12);
  const coord = curb ? "vMapUv.y * " + ratio.toFixed(9) : "vMapUv.x";
  const key = material.customProgramCacheKey();
  const compile = material.onBeforeCompile;
  material.customProgramCacheKey = () =>
    key + "-dusk-" + coord + "-" + track.harbour;
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float panel = ${coord};
      float lampX = abs(fract(panel)-.5);
      float extent = max(.001,fwidth(panel));
      vec3 lampTint = ${track.harbour ? "vec3(.06,.79,1.)" : "vec3(1.,.43,.085)"};
      float spill = 1.-smoothstep(.025,.195,lampX);
      float fade = 1.-smoothstep(.045,.27,extent);
      ${
        curb
          ? `
        float edge = smoothstep(.05,1.,vMapUv.x);
        outgoingLight += lampTint * spill * edge * edge * fade * (.04+.21*surface.g);
      `
          : `
        float h = abs(vMapUv.y-.87);
        float dh = max(.004,fwidth(vMapUv.y));
        float lens = (1.-smoothstep(.043-extent,.043+extent,lampX))
                   * (1.-smoothstep(.048-dh,.048+dh,h));
        float core = 1.-smoothstep(.003,.012,lampX);
        outgoingLight += fade * (lampTint * (.23*spill*exp(-h*5.) + 1.8*lens*(1.-core))
                                     + vec3(.32,.24,.19)*lens*(1.-core));
      `
      }
      #include <opaque_fragment>
    `,
    );
  };
}
