import * as THREE from "three";
import type { PlayerCarPhysics } from "./physics";
import type { SpeedwayTrack, TrackSample } from "./track";

const { clamp, smoothstep } = THREE.MathUtils;
const capacity = 256;

// Birth position/time, planar velocity/lifetime, road normal/lift, appearance.
// The shader integrates drag along the bank and gravity normal to the road.
export class CircuitDust {
  private readonly geometry = new THREE.InstancedBufferGeometry();
  private readonly buffer = new THREE.InstancedInterleavedBuffer(
    new Float32Array(capacity * 16),
    16,
  ).setUsage(THREE.DynamicDrawUsage);
  private readonly clock = { value: 0 };
  readonly mesh: THREE.Mesh;
  private frame?: TrackSample;
  private readonly contact = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private readonly phase = [0, 0];
  private cursor = 0;
  private expires = 0;

  constructor() {
    const geo = this.geometry;
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0],
        3,
      ),
    );
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    ["birth", "travel", "normalLift", "style"].forEach((name, i) =>
      geo.setAttribute(
        name,
        new THREE.InterleavedBufferAttribute(this.buffer, 4, 4 * i),
      ),
    );
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { clock: this.clock },
        vertexShader: `
        uniform float clock;
        attribute vec4 birth, travel, normalLift, style;
        varying vec2 uvDust;
        varying vec4 tint;
        varying float height, grain;
        void main() {
          float age = clock - birth.w;
          float t = age / travel.w;
          if (t >= 1.) { gl_Position = vec4(2.,2.,2.,1.); return; }
          grain = step(style.x,0.);
          float lift = .045 + normalLift.w * 4. * t * (1.-t);
          vec3 center = birth.xyz + travel.xyz * (1.-exp(-4.*age)) * .25 + normalLift.xyz * lift;
          vec4 eye = modelViewMatrix * vec4(center,1.);
          if (eye.z > -.8) { gl_Position = vec4(2.,2.,2.,1.); return; }
          float radius = abs(style.x) * (1. + (1.-grain) * 2.8 * t);
          vec2 corner = position.xy * radius * vec2(1.,mix(.48,1.,grain));
          vec3 up = mat3(modelViewMatrix) * normalLift.xyz;
          vec2 axis = normalize(up.xy + vec2(.0001,0.));
          vec2 offset = mat2(axis.y,-axis.x,axis) * corner;
          eye.xy += offset;
          height = (lift + dot(up.xy,offset)) / (.023 + radius*.21);
          float angle = style.z + t*2.;
          float c = cos(angle), s = sin(angle);
          uvDust = mat2(c,s,-s,c) * position.xy;
          vec3 base = mix(vec3(.32,.18,.12),vec3(1.,.69,.39),.52+.32*position.y+.16*grain);
          tint = vec4(base * style.w,style.y * (1.-t) * smoothstep(.8,3.2,-eye.z));
          gl_Position = projectionMatrix * eye;
        }`,
        fragmentShader: `
        varying vec2 uvDust;
        varying vec4 tint;
        varying float height, grain;
        void main() {
          vec2 p = uvDust + (1.-grain) * (.086*sin(8.*uvDust.yx)+.045*sin(17.*uvDust));
          float a = 1.-smoothstep(.03+.35*grain,.88,dot(p,p));
          gl_FragColor = vec4(tint.rgb, tint.a * a * smoothstep(0.,1.,height));
          #include <colorspace_fragment>
        }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.reset();
  }

  reset() {
    this.phase.fill(0);
    this.geometry.instanceCount = this.cursor = this.expires = 0;
    this.mesh.visible = false;
  }

  update(now: number, dt: number, car: PlayerCarPhysics, track: SpeedwayTrack) {
    this.clock.value = now;
    if (this.mesh.visible && now >= this.expires) this.reset();
    if (car.crash.flying || car.speed < 5 || dt <= 0) {
      this.phase.fill(0);
      return;
    }

    const speed = smoothstep(car.speed, 5, 45);
    const slip = car.spinning ? 1 : car.isDrifting ? car.rearSlip : 0;
    const scrub = smoothstep(Math.abs(car.lateralVel), 4, 19);
    const frame = (this.frame = track.sampleAt(car.s, this.frame));
    const tangent = frame.tangent;
    const scale = 1 / (1 - frame.curvature * car.lateral);
    // Compute both offsets before reusing the sample for each rear wheel.
    const back = this.contact
      .set(0, 0, 1.45)
      .applyQuaternion(car.worldQuat)
      .dot(tangent);
    const across = this.contact
      .set(0.939, 0, 0)
      .applyQuaternion(car.worldQuat)
      .dot(tangent);
    for (let i = 0; i < 2; ++i) {
      const side = 2 * i - 1;
      const road = track.sampleAt(
        car.s + (back + side * across) * scale,
        frame,
      );
      const tyre = this.contact
        .set(side * 0.939, 0, 1.45)
        .applyQuaternion(car.worldQuat)
        .add(car.worldPos)
        .sub(road.pos);
      const x = tyre.dot(road.right);
      const edge = Math.abs(x) - track.halfWidthAt(road.s);
      const curb = clamp(edge / track.curbWidth, 0, 1);
      const load = Math.max(
        0.8 * slip,
        0.42 * scrub,
        smoothstep(edge, -0.65, 0.6),
      );
      const density = speed * (0.095 + 0.36 * load);
      const rate = Math.min(86, car.speed * (0.52 + 0.68 * load));
      this.phase[i] += dt * rate;
      const count = Math.floor(this.phase[i]);
      this.phase[i] -= count;
      if (!count) continue;
      tyre
        .copy(road.pos)
        .addScaledVector(road.right, x)
        .addScaledVector(road.up, 0.02 + 0.155 * curb);
      const light = 1 - 0.72 * track.tunnelShade(road.s);
      for (let j = Math.min(5, count) - 1; j >= 0; --j) {
        const lag = (this.phase[i] + j) / rate;
        const v = this.velocity
          .copy(road.tangent)
          .multiplyScalar(car.signedSpeed)
          .addScaledVector(road.right, car.lateralVel);
        tyre.addScaledVector(v, -lag);
        v.multiplyScalar(0.11 + 0.11 * Math.random()).addScaledVector(
          road.right,
          side * (2 + Math.random() * 3),
        );
        this.emit(
          now - lag,
          road,
          0.46 + 0.31 * load + 0.14 * Math.random(),
          0.15 + 0.23 * load,
          0.32 + 0.15 * Math.random(),
          density,
          light,
        );
        if (Math.random() < load * 0.58) {
          v.addScaledVector(road.right, 7 * (Math.random() - 0.5));
          const life = 0.21 + 0.34 * Math.random();
          this.emit(
            now - lag,
            road,
            life,
            1.23 * life * life,
            -0.018 - 0.03 * Math.random(),
            0.84,
            light,
          );
        }
        tyre
          .copy(road.pos)
          .addScaledVector(road.right, x)
          .addScaledVector(road.up, 0.02 + 0.155 * curb);
      }
    }
  }

  private emit(
    now: number,
    road: TrackSample,
    life: number,
    lift: number,
    size: number,
    alpha: number,
    light: number,
  ) {
    const k = this.cursor * 16;
    const data = this.buffer.array;
    this.contact.toArray(data, k);
    data[k + 3] = now;
    this.velocity.toArray(data, k + 4);
    data[k + 7] = life;
    road.up.toArray(data, k + 8);
    data[k + 11] = lift;
    data[k + 12] = size;
    data[k + 13] = alpha;
    data[k + 14] = 6.28 * Math.random();
    data[k + 15] = light;
    this.buffer.needsUpdate = true;
    this.cursor = (this.cursor + 1) % capacity;
    this.geometry.instanceCount = Math.min(
      capacity,
      this.geometry.instanceCount + 1,
    );
    this.mesh.visible = true;
    this.expires = Math.max(this.expires, now + life);
  }
}
