import test from "node:test";
import assert from "node:assert/strict";
import {
  Bone, BufferGeometry, Float32BufferAttribute, Group, Quaternion,
  Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3
} from "three";
import { createGrip, sampleContact } from "../assets/contact.js";

// Synthetic bilateral skeleton and two palm samples. No art or browser required.
function fixture() {
  const actor = new Group(), carrier = new Group(), prop = new Group();
  carrier.add(prop);
  const geometry = new BufferGeometry();
  const mesh = new SkinnedMesh(geometry);
  actor.add(mesh);
  const joints = [], positions = [];
  const hands = [1, -1].map((sign, vertex) => {
    const shoulder = new Bone(), elbow = new Bone(), wrist = new Bone();
    actor.add(shoulder);
    shoulder.add(elbow);
    elbow.add(wrist);
    shoulder.position.set(sign * .18, 1.42, 0);
    elbow.position.set(sign * .3, 0, 0);
    wrist.position.set(sign * .26, 0, 0);
    joints.push(shoulder, elbow, wrist);
    positions.push(sign * .74, 1.42, .055);
    return {
      mesh, vertex, shoulder, elbow, wrist,
      point: new Vector3(sign * .26, .04, 0),
      normal: new Vector3(sign, 0, 0),
      pole: new Vector3(sign, -.3, -.1),
      orientation: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -sign * .5)
    };
  });
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute([2,1,0,0, 5,4,0,0],4));
  geometry.setAttribute("skinWeight", new Float32BufferAttribute([1,0,0,0,.875,.125,0,0],4));
  actor.updateMatrixWorld(true);
  mesh.bind(new Skeleton(joints));
  prop.position.set(0, 1.19, .36);
  return { actor, carrier, prop, hands, joints, mesh };
}

test("two skinned palms follow a turning, lifting and translating prop", () => {
  const { actor, carrier, prop, hands, joints } = fixture();
  const grip = createGrip(hands);
  let worst = 0;
  for (let i = 0; i <= 240; i++) {
    grip.restore();
    const t = i / 240 * 2 * Math.PI;
    carrier.position.set(Math.cos(t), .1 * Math.sin(t), 2 * Math.sin(t));
    carrier.rotation.y = t;
    actor.position.copy(carrier.position);
    actor.rotation.copy(carrier.rotation);
    prop.rotation.z = .18 * Math.sin(t);
    prop.position.y = 1.19 + .1 * Math.sin(t);
    hands[0].shoulder.rotation.x = t / 5;
    const expected = joints.map(b => b.quaternion.clone());
    const result = grip.apply(prop);
    for (const sample of result) {
      worst = Math.max(worst, sample.offset);
      assert.equal(sample.clamp, 0);
      assert.ok(Math.abs(sample.offset - Math.hypot(sample.gap, sample.penetration, sample.slip)) < 1e-9);
    }
    grip.restore();
    joints.forEach((joint, j) => assert.ok(joint.quaternion.equals(expected[j])));
  }
  assert.ok(worst < .0001, "Worse than 0.1 mm: " + worst * 1000);
});

test("measurement separates world gap from slip at 2x scale", () => {
  const { prop, hands } = fixture();
  const hand = hands[0];
  prop.scale.setScalar(2);
  prop.position.set(.21, 1.34, .035);
  const before = sampleContact(prop, hand);
  assert.ok(Math.abs(before.gap - .01) < 1e-6);
  assert.ok(Math.abs(before.slip - .02) < 1e-6);
  prop.position.x += .03;
  const after = sampleContact(prop, hand);
  assert.equal(after.gap, 0);
  assert.ok(Math.abs(after.penetration - .02) < 1e-6);
});

test("interrupt and release from a partial reach without corrupting the clip", () => {
  const { prop, hands, joints } = fixture();
  const grip = createGrip(hands);
  const base = joints.map(joint => joint.quaternion.clone());
  const half = grip.apply(prop, .5);
  assert.ok(half[0].offset > .05);
  assert.throws(() => grip.apply(prop), /restore/);
  grip.restore();
  assert.deepEqual(grip.apply(null, 0), []);
  joints.forEach((joint, i) => assert.ok(joint.quaternion.equals(base[i])));
  assert.ok(grip.apply(prop).every(r => r.offset < .0001));
  grip.restore();
});

test("unreachable and collinear goals stay finite and preserve segment lengths", () => {
  const { prop, hands } = fixture();
  const hand = hands[0];
  const grip = createGrip([hand]);
  prop.position.set(0, 1.38, 3);
  hand.orientation.identity();
  hand.point.x = .18;
  hand.pole.set(0, 0, 1);
  const [far] = grip.apply(prop);
  assert.ok(far.clamp > 2 && far.offset > 2);
  grip.restore();
  prop.position.z = .055;
  const [near] = grip.apply(prop);
  assert.ok(near.clamp > .03 && Number.isFinite(near.offset));
  assert.equal(hand.elbow.position.length(), .3);
  assert.equal(hand.wrist.position.length(), .26);
});

test("invalid samples, circular targets and a failed second arm leave the first untouched", () => {
  const { prop, hands } = fixture();
  const [a, b] = hands;
  assert.throws(() => createGrip([a,a]), /independent/);
  assert.throws(() => createGrip([{...a,vertex:1}]), /wrist/);
  assert.throws(() => createGrip([{...a,vertex:-1}]), /vertex/);
  const grip = createGrip(hands);
  assert.throws(() => grip.apply(prop,NaN), /weight/);
  a.wrist.add(prop);
  assert.throws(() => grip.apply(prop), /independent/);
  prop.removeFromParent();
  prop.scale.y = 3;
  assert.throws(() => grip.apply(prop), /scale/);
  prop.scale.y = 1;
  b.wrist.position.setScalar(0);
  const start = a.shoulder.quaternion.clone();
  assert.throws(() => grip.apply(prop), /segment/);
  assert.ok(a.shoulder.quaternion.equals(start));
});
