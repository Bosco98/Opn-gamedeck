import * as T from "three";
import { colors, paper, ink } from "./palette.js";
import { line, post, bar, touch } from "./football.js";

export function turf(paint, random) {
  return paint(3072, 1792, (c, w, h) => {
    c.translate(w / 2, h / 2);
    c.scale(128, 128);
    c.fillStyle = "#183638";
    c.fillRect(-12, -7, 24, 14);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 ? "#246259" : "#285a55";
      c.fillRect(-line + (i * line) / 6, -touch, line / 6 + 0.01, 2 * touch);
    }
    c.lineWidth = 0.068;
    c.strokeStyle = paper;
    c.strokeRect(-line, -touch, line * 2, touch * 2);
    function arc(x, z, r, fill = false) {
      c.beginPath();
      c.arc(x, z, r, 0, Math.PI * 2);
      if (fill) c.fill();
      else c.stroke();
    }
    c.fillStyle = paper;
    c.fillRect(-0.035, -touch, 0.07, touch * 2);
    c.fillStyle = "#133e40";
    arc(0, 0, 2.3, true);
    arc(0, 0, 2.3);
    for (const k of [-1, 1]) {
      c.save();
      c.scale(k, 1);
      const tint = colors[+(k > 0)];
      c.fillStyle = tint + "55";
      c.fillRect(line - 3.45, -3.9, 3.45, 7.8);
      c.strokeRect(line - 3.45, -3.9, 3.45, 7.8);
      c.strokeRect(line - 1.38, -2.65, 1.38, 5.3);
      c.fillStyle = paper;
      arc(line - 2.7, 0, 0.095, true);
      c.beginPath();
      c.arc(line - 2.7, 0, 1.85, 1.99, 4.29);
      c.stroke();
      c.fillStyle = tint;
      for (let j = -7; j <= 7; j++) {
        c.save();
        c.translate(line + 0.5, j * 0.86);
        c.rotate(0.49);
        c.fillRect(-0.16, -0.31, 0.32, 0.62);
        c.restore();
      }
      c.beginPath();
      c.arc(0, 0, 1.97, -1.43, 1.43);
      c.strokeStyle = tint;
      c.lineWidth = 0.11;
      c.stroke();
      c.restore();
    }
    c.fillStyle = "#ffcb60";
    c.textAlign = "center";
    c.font = "italic 1000 1.38px sans-serif";
    c.fillText("GG", 0, 0.48, 3.25);
    for (let i = 0; i < 110000; i++) {
      c.fillStyle = i % 2 ? "#b0efba25" : "#0f142d2f";
      c.fillRect(
        random() * 24 - 12,
        random() * 14 - 7,
        0.008 + random() * 0.037,
        0.018,
      );
    }
  });
}

export function goalFrame(side, block, piece, scene, paint) {
  const x = line * side,
    back = side * (line + 1),
    tint = colors[+(side > 0)];
  const white = new T.MeshBasicMaterial({ color: paper });
  const map = paint(512, 256, (c, w, h) => {
    c.strokeStyle = "#fbffff";
    c.lineWidth = 2.6;
    c.beginPath();
    for (let i = 0; i <= w; i += 23) {
      c.moveTo(i, 0);
      c.lineTo(i, h);
      c.moveTo(0, i);
      c.lineTo(w, i);
    }
    c.stroke();
  });
  const mat = new T.MeshBasicMaterial({
    map,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  const plane = new T.PlaneGeometry();
  for (const z of [-post, post]) {
    block(white, x, bar / 2, z, 0.105, bar, 0.105);
    block(tint, back, bar / 2, z, 0.074, bar, 0.074);
    for (const y of [0.05, bar])
      block(tint, (x + back) / 2, y, z, 1, 0.072, 0.072);
    const wall = mat.clone();
    wall.map = map.clone();
    wall.map.repeat.x = 0.25;
    piece(scene, wall, (x + back) / 2, bar / 2, z, 1, bar, 1, plane);
  }
  block(white, x, bar, 0, 0.11, 0.11, 2 * post + 0.11);
  block(tint, back, bar, 0, 0.07, 0.07, 2 * post);
  const roof = mat.clone();
  roof.map = map.clone();
  roof.map.repeat.y = 0.5;
  const top = piece(scene, roof, (x + back) / 2, bar, 0, post * 2, 1, 1, plane);
  top.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  const net = piece(
    scene,
    mat,
    back,
    bar / 2,
    0,
    post * 2,
    bar,
    1,
    new T.PlaneGeometry(1, 1, 12, 8),
  );
  net.rotation.y = (side * Math.PI) / 2;
  return net;
}

export function footballMesh(ball, piece) {
  const geo = new T.IcosahedronGeometry(1),
    v = new T.Vector3(),
    points = [];
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (!points.some((p) => p.distanceTo(v) < 0.01)) points.push(v.clone());
  }
  geo.dispose();
  const skin = new T.SphereGeometry(0.22, 32, 24);
  piece(ball, "#fffce6", 0, 0, 0, 1, 1, 1, skin);
  piece(
    ball,
    new T.MeshBasicMaterial({ color: ink, side: T.BackSide }),
    0,
    0,
    0,
    1.065,
    1.065,
    1.065,
    skin,
  );
  const panel = new T.CircleGeometry(0.082, 5);
  for (const p of points) {
    const tile = piece(
      ball,
      ink,
      p.x * 0.221,
      p.y * 0.221,
      p.z * 0.221,
      1,
      1,
      1,
      panel,
    );
    tile.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), p);
  }
}

export function pitchCamera(camera) {
  let x = 0,
    z = 0;
  return (s, dt) => {
    const blend = 1 - Math.exp(-dt * 3.4);
    x += (s.ball.x * 0.39 - x) * blend;
    z += (s.ball.z * 0.26 - z) * blend;
    const zoom = Math.max(1, 1.78 / camera.aspect);
    camera.fov = 40.5;
    camera.position.set(x * 0.54, 10.8 * zoom, 16.8 * zoom + z);
    camera.lookAt(x, 0.54, z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
}
