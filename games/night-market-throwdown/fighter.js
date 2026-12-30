import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { scene, glow, groundHit } from "./arena.js";
import { movement } from "./motion.js";
import { forms, hinge } from "./anatomy.js";
import { segment } from "./limbs.js";
import { createHead } from "./heads.js";
import meiCoat from "./mei-coat.glb?url";
import meiBoot from "./mei-boot.glb?url";
import meiHand from "./mei-hand.glb?url";
import kaiCoat from "./kai-coat.glb?url";
import kaiBoot from "./kai-boot.glb?url";
import kaiHand from "./kai-hand.glb?url";

const v = (...args) => new T.Vector3(...args);
const { lerp, smoothstep, clamp } = T.MathUtils;
const loader = new GLTFLoader();
const assets = [
  [meiCoat, meiBoot, meiHand],
  [kaiCoat, kaiBoot, kaiHand],
];
// Bake each rigid garment once. Repeated boots and gloves share the
// finished geometry but have independent wrist and ankle transforms.
async function garment(url) {
  const { scene: model } = await loader.loadAsync(url);
  model.updateMatrixWorld(true);
  const layers = [[], []];
  model.traverse((part) => {
    if (!part.isMesh) return;
    const g = part.geometry.clone().applyMatrix4(part.matrixWorld);
    const count = g.attributes.position.count;
    const tint = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) part.material.color.toArray(tint, 3 * i);
    g.setAttribute("color", new T.BufferAttribute(tint, 3));
    layers[part.material.metalness > 0.2 ? 1 : 0].push(g);
  });
  const group = new T.Group();
  for (const [metal, pieces] of layers.entries()) {
    if (!pieces.length) continue;
    const finish = new T.MeshPhongMaterial({
      vertexColors: true,
      shininess: metal ? 56 : 15,
      specular: metal ? 0x997357 : 0x231914,
    });
    group.add(new T.Mesh(mergeGeometries(pieces), finish));
    pieces.forEach((piece) => piece.dispose());
  }
  return group;
}
function surface(group, color, center, size) {
  const part = new T.Mesh(
    new T.SphereGeometry(1, 24, 16),
    new T.MeshPhongMaterial({ color, shininess: 18 }),
  );
  part.position.copy(center);
  part.scale.copy(size);
  group.add(part);
}
// Warm key toward the opponent and cold back light toward the street.
// Only the fighters receive this light, keeping the stalls in the background.
function shade(group) {
  const materials = new Map();
  group.traverse((piece) => {
    if (!piece.isMesh) return;
    piece.layers.enable(1);
    const source = piece.material;
    if (!materials.has(source)) {
      const mat = source.clone();
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
     float edge=1.-max(0.,dot(normal,normalize(vViewPosition)));
     float sky=smoothstep(-.35,.7,normal.y);
     float up=clamp(normal.y+.3,0.,1.);
     vec3 rim=mix(vec3(.042,.22,.40),vec3(1.,.39,.043),sky);
     float reflectivity=smoothstep(.006,.075,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
     outgoingLight+=rim*pow(edge,2.68)*(.93+up)*mix(.21,1.,reflectivity);
     outgoingLight+=diffuseColor.rgb*vec3(.7,.46,.29)*max(0.,dot(normal,normalize(vec3(-.15,.3,1.))));
     #include <opaque_fragment>`,
        );
      };
      materials.set(source, mat);
    }
    piece.material = materials.get(source);
  });
}
export function fighter(style) {
  const id = style % 2;
  const form = forms[id],
    root = new T.Group(),
    chest = new T.Group(),
    hips = new T.Group();
  const head = createHead(id, style);
  scene.add(root);
  root.visible = false;
  root.add(chest, hips);
  chest.add(head.group);
  head.group.position.set(id ? 0.114 : 0.094, form.neck, 0);
  surface(
    chest,
    id ? 0x995237 : 0xc67748,
    v(0.036, form.neck - 0.182, 0),
    v(id ? 0.128 : 0.103, 0.201, id ? 0.128 : 0.1),
  );
  surface(
    hips,
    id ? 0x0d3342 : 0x15182d,
    v(0, -0.028, 0),
    v(id ? 0.216 : 0.173, 0.169, id ? 0.276 : 0.236),
  );
  const shadow = glow(0, 0.012, 0, 0, 2.75, 1.09, 0.85, true);
  const strikePoint = v();
  const limbs = [];
  for (const leg of [true, false])
    for (const side of [-1, 1]) {
      const end = new T.Group();
      root.add(end);
      limbs.push({
        leg,
        side,
        end,
        first: segment(root, id, leg ? 0 : 2, side, style),
        second: segment(root, id, leg ? 1 : 3, side, style),
        shade: leg ? glow(0, 0.018, 0, 0, 0.84, 0.39, 0.84, true) : null,
      });
    }
  let active = false,
    loaded = false;
  function show(value) {
    active = value;
    root.visible = shadow.visible = active && loaded;
    for (const limb of limbs) if (limb.leg) limb.shade.visible = active && loaded;
  }
  show(false);
  const ready = Promise.all([...assets[id].map(garment), head.ready]).then(([coat, boot, hand]) => {
    if (style >= 2) {
      for (const garment of [coat, hand, boot])
        garment.traverse((piece) => {
          if (!piece.isMesh) return;
          const colors = piece.geometry.attributes.color;
          for (let i = 0; i < colors.count; i++) {
            const r = colors.getX(i),
              g = colors.getY(i),
              b = colors.getZ(i);
            if (style === 2 && r > 0.52 && b < 0.1) colors.setXYZ(i, 0.68, 0.026, 0.16);
            if (style === 3 && g > r * 3 && g > 0.05) colors.setXYZ(i, g * 0.91, g, 0.023);
          }
        });
      if (style === 3) {
        root.scale.z = 1.15;
        for (const side of [-1, 1]) {
          surface(chest, 0x455628, v(0, 0.786, 0.306 * side), v(0.207, 0.156, 0.136));
          surface(chest, 0xc5ad54, v(0.015, 0.816, 0.308 * side), v(0.212, 0.148, 0.136));
        }
      } else surface(chest, 0x981830, v(0, 0.878, 0), v(0.221, 0.104, 0.224));
    }
    chest.add(coat);
    for (const limb of limbs) {
      const part = (limb.leg ? boot : hand).clone();
      if (!limb.leg) part.scale.z *= limb.side;
      limb.end.add(part);
    }
    shade(root);
    loaded = true;
    show(active);
  });
  const move = movement(form.stance);
  let state, owner;
  function advance(f, dt) {
    const same = owner === f,
      wasUp = same && state.airborne;
    const old = same ? state.feet.map((foot) => foot.lift) : null;
    owner = f;
    state = move(f, dt);
    state.airborne = f.y > 0;
    if (!old || !f.hp || f.y) return;
    if (wasUp) groundHit(f.x, 0.6);
    else
      for (const [i, foot] of state.feet.entries())
        if (old[i] > 0.001 && foot.lift < 0.001) groundHit(foot.anchor, 0.23);
  }
  function pose(f, time, gap) {
    if (owner !== f) advance(f, 1 / 120);
    const { feet, attack, guard, dodge, land, hurt, stride, velocity, action } = state;
    const { load, hip, chest: turn, extension, chamber } = action;
    const { recoil, follow } = state;
    const jab = attack && !attack.kick && attack.side < 0;
    const upper = attack?.kind === "uppercut",
      hook = attack?.kind === "hook";
    const sweep = attack?.kind === "sweep",
      body = attack?.kind === "body";
    const fold = f.reaction === "body" || f.reaction === "sweep";
    const contact = attack?.contactGap ?? gap;
    const salute = f.salute || 0;
    const mirrored = f.face,
      sideOfStrike = attack?.side ?? 1;
    const kick = attack?.kick ? extension : 0;
    const punch = attack?.kick ? 0 : extension;
    const fall = f.fall || smoothstep(f.rise || 0, 0, 1),
      air = smoothstep(f.y, 0, 0.63);
    const rhythm = time * [5.46, 3.92, 6.2, 3.22][style] + id * 1.72;
    const rise = Math.sin(rhythm) * (id ? 0.019 : 0.028);
    root.position.set(f.x, f.y, -0.72 * Math.sin((Math.PI * f.dodge) / 0.32));
    shadow.position.z = root.position.z;
    root.scale.x = mirrored;
    shadow.position.x = f.x;
    shadow.material.opacity = 0.86 / (1 + 2.8 * f.y);
    const shift =
      0.042 * Math.cos(rhythm) +
      0.17 * stride +
      0.056 * velocity +
      (jab ? 0.058 : 0.114) * hip -
      (sweep ? 0.16 : 0.09) * load +
      0.063 -
      0.112 * recoil -
      0.12 * dodge -
      0.088 * kick;
    let height =
      form.waist +
      rise -
      0.042 * guard -
      0.38 * f.duck -
      0.27 * dodge -
      (upper ? 0.33 : sweep ? 0.24 : 0.09) * load -
      0.135 * land -
      (f.reaction === "sweep" ? 0.36 : 0.067) * recoil +
      (sweep ? -0.35 : body ? 0.04 : 0.17) * chamber -
      0.204 * Math.abs(stride);
    hips.rotation.set(0, -0.39 + 0.51 * state.hipTurn, 0.19 * stride + 0.097 * chamber, "ZXY");
    const socket = (side) => v(0, 0, side * (id ? 0.128 : 0.107)).applyQuaternion(hips.quaternion);
    // Sink the pelvis if an extended stride would otherwise pull a shoe upward.
    for (const foot of feet) {
      if ((foot.side === sideOfStrike && chamber > 0.01) || air) continue;
      const p = socket(foot.side);
      const dx = shift + p.x - foot.x,
        dz = p.z - foot.side * 0.209;
      height = Math.min(
        height,
        form.shoe +
          foot.lift +
          Math.sqrt(Math.max(0.87, (form.thigh + form.shin - 0.008) ** 2 - dx * dx - dz * dz)),
      );
    }
    hips.position.set(shift, height, 0).lerp(v(0, 0.225, 0), fall);
    hips.rotation.z = lerp(hips.rotation.z, 1.5, fall);
    hips.updateMatrix();
    const wind = state.shoulderTurn;
    const twist =
      (id ? 0.49 : 0.62) -
      (jab ? 0.37 : hook ? 1.38 : 0.97) * wind +
      0.38 * chamber +
      0.23 * stride +
      0.18 * load +
      state.twist;
    const lean =
      -(id ? 0.184 : 0.14) -
      0.082 * velocity +
      0.13 * load -
      (jab ? 0.085 : 0.17) * Math.abs(wind) +
      (sweep ? -0.32 : body ? 0.29 : 0.663) * chamber +
      (upper ? 0.28 * punch : 0) +
      (fold ? -0.43 : 0.58) * recoil -
      0.226 * dodge -
      0.085 * guard -
      0.28 * f.duck +
      0.02 * Math.cos(rhythm);
    chest.position.copy(hips.position);
    chest.position.x += 0.045 * (velocity - follow) + 0.025 * turn;
    chest.rotation.set(
      0.073 * wind - 0.17 * stride,
      -lerp(twist, 1.09, salute) * (1 - fall),
      lerp(lerp(lean, 0, salute), 1.5, fall),
      "ZXY",
    );
    chest.updateMatrix();
    head.group.rotation.set(
      0.034 * stride,
      lerp(lerp(twist - 0.48, 0.52, salute), -0.52, fall),
      lerp(-0.62 * lean - 0.053 + 0.18 * hurt, -0.04, fall),
      "ZXY",
    );
    head.animate(time, Math.max(fall, hurt), extension, follow, chamber);
    for (const limb of limbs) {
      const { leg, side, end } = limb;
      const active = side === sideOfStrike;
      const start = leg
        ? socket(side).add(hips.position)
        : v(0.003, form.shoulder, side * form.width).applyMatrix4(chest.matrix);
      let target;
      if (leg) {
        const foot = feet[side > 0 ? 1 : 0],
          lift = active ? chamber : 0,
          drive = active ? kick : 0;
        target = v(foot.x, form.shoe + foot.lift + air * (side < 0 ? 0.48 : 0.22), side * 0.209);
        // The thigh leads. Bring the heel under the knee before extending the shin.
        target.lerp(
          v(id ? 0.63 : 0.69, sweep ? 0.46 : body ? 0.91 : id ? 1.03 : 1.145, side * 0.18),
          lift,
        );
        target.lerp(
          v(
            Math.min(1.77, contact - (sweep ? 0.66 : body ? 0.48 : 0.265)),
            sweep ? 0.34 : body ? 1.37 : id ? 2.126 : 2.203,
            side * 0.06,
          ),
          drive,
        );
        if (air && !fall) target.x -= air * side * 0.14 * (1 - lift);
        target.lerp(v(side > 0 ? 1.364 : 1.09, form.shoe, side * 0.36), fall);
        end.rotation.set(
          0,
          -side * 0.24 + (!active ? 0.58 * chamber : 0),
          lerp(
            -0.67 * foot.lift - 0.36 * lift + (sweep ? 0.31 : body ? 0.43 : 0.69) * drive - 0.18 * air,
            1.07,
            fall,
          ),
        );
      } else {
        const back = side > 0;
        // Mei holds a long lead guard. Kai fights from a narrower boxing shell.
        const offset = id ? (back ? 0.569 : 0.786) : back ? 0.549 : 0.827;
        target = v(
          shift + offset - 0.52 * stride * side + 0.064 * (follow - velocity),
          height +
            form.shoulder +
            (back ? (id ? 0.026 : 0.008) : id ? 0.039 : -0.047) +
            rise +
            0.21 * stride * side,
          side * 0.167,
        );
        target.lerp(v(shift + 0.578, height + form.shoulder + 0.17, side * 0.177), guard);
        if (active) {
          target.x -= (upper || hook ? 0.18 : 0.061) * load;
          if (upper) target.y -= 0.24 * load;
          const arc = Math.sin(Math.PI * punch);
          target.lerp(
            v(
              Math.min(contact - (upper ? 0.62 : jab ? 0.585 : 0.498), 1.59),
              upper
                ? 2.29 + 0.37 * smoothstep(attack.time - attack.start, 0, 0.083)
                : hook
                  ? 2.28
                  : jab
                    ? id
                      ? 2.24
                      : 2.365
                    : 2.126,
              side * 0.076,
            ),
            punch,
          );
          target.y +=
            arc *
            (upper ? (attack.time < attack.start ? -0.48 : 0.04) : hook ? 0.12 : jab ? 0.041 : -0.106);
          target.z += arc * side * (hook ? 0.54 : jab ? 0.054 : 0.19);
        } else
          target.lerp(v(shift + 0.46, height + form.shoulder + 0.156, side * 0.222), Math.abs(wind));
        if (sweep) target.lerp(back ? v(-0.52, 1.28, 0.38) : v(0.73, 1.56, -0.24), chamber);
        else if (body) target.lerp(back ? v(0.39, 2.18, 0.19) : v(-0.47, 1.39, -0.27), chamber);
        else target.lerp(back ? v(-0.97, 1.48, 0.29) : v(-0.027, 2.23, -0.24), chamber);
        // Leave the opposite glove high on a jab. A heavy hit opens
        // the guard and carries the elbows past the body.
        const launch = f.reaction === "launch" || fall > 0;
        const knocked = launch
          ? back
            ? v(-0.53, 1.13, 0.36)
            : v(0.29, 1.72, -0.26)
          : v(back ? 0.21 : 0.54, height + form.shoulder + (back ? 0.066 : -0.18), side * 0.26);
        target.lerp(knocked, Math.max(recoil, fall));
        target.x += 0.045 * (follow - velocity) * (1 - fall);
        if (salute) {
          const victory = id
            ? back
              ? v(0.28, 2.06, 0.19)
              : v(0.47, 2.05, -0.08)
            : back
              ? v(-0.38, 2.72, 0.31)
              : v(0.42, 1.44, -0.28);
          target.lerp(victory, salute);
        }
        target.lerp(v(back ? 0.028 : -1.24, 0.145, side * 0.685), fall);
      }
      // On a linked hit the new strike starts before the last one has
      // retracted. Bring the previous glove or boot back along a short arc.
      if (limb.owner === f && attack && limb.previous !== attack && limb.previous?.clean) {
        limb.release = end.position.clone();
      }
      limb.owner = f;
      limb.previous = attack;
      if (limb.release) {
        if (attack && attack.time < 0.08)
          target.lerp(limb.release, 1 - smoothstep(attack.time, 0, 0.08));
        else limb.release = null;
      }
      const mid = hinge(start, target, side, leg, form, fall);
      limb.first(start, mid);
      limb.second(mid, target);
      end.position.copy(target);
      if (leg) {
        limb.shade.position.set(f.x + mirrored * target.x, 0.018, target.z + root.position.z);
        limb.shade.material.opacity = clamp(1.38 - (target.y + f.y) * 4.1, 0, 1);
      } else {
        const wrist = target.clone().sub(mid).normalize();
        wrist.lerp(v(1, 0, 0), 0.21 * (1 - fall) * (1 - hurt) * (1 - chamber));
        end.quaternion.setFromUnitVectors(v(1, 0, 0), wrist.normalize());
      }
      if (active && attack && attack.kick === leg) {
        strikePoint
          .set(leg ? 0.22 : 0.2, 0, 0)
          .applyQuaternion(end.quaternion)
          .add(target);
        strikePoint.x = f.x + mirrored * strikePoint.x;
        strikePoint.y += f.y;
      }
    }
  }
  return { show, ready, pose, advance, strikePoint };
}
