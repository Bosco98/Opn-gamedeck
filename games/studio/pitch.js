import * as T from "three";
import { clubColors as colors, paper, ink } from "./palette.js";
import { line, post, bar, touch } from "./football.js";

export function hardcourt(paint, random) {
  return paint(3072, 1792, (c, w, h) => {
    c.translate(w / 2, h / 2);
    c.scale(128, 128);
    c.fillStyle = "#cc654a";
    c.fillRect(-12, -7, 24, 14);
    c.fillStyle = "#19798c";
    c.fillRect(-line, -touch, line * 2, touch * 2);
    c.lineWidth = 0.075;
    c.strokeStyle = "#fff6d2";
    function circle(x, z, r, color) {
      c.beginPath();
      c.arc(x, z, r, 0, Math.PI * 2);
      if (color) {
        c.fillStyle = color;
        c.fill();
      } else c.stroke();
    }
    for (const k of [-1, 1]) {
      c.save();
      c.scale(k, 1);
      c.beginPath();
      c.moveTo(line, -post - 3.1);
      c.arc(line, -post, 3.1, -Math.PI / 2, -Math.PI, true);
      c.lineTo(line - 3.1, post);
      c.arc(line, post, 3.1, Math.PI, Math.PI / 2, true);
      c.fillStyle = "#174984";
      c.fill();
      c.stroke();
      circle(line - 3.1, 0, 0.125, "#fff9d7");
      circle(line - 5.5, 0, 0.08, "#fff9d7");
      for (const edge of [-1, 1]) {
        c.beginPath();
        c.arc(
          line,
          edge * touch,
          0.44,
          edge > 0 ? Math.PI : Math.PI / 2,
          edge > 0 ? 1.5 * Math.PI : Math.PI,
        );
        c.stroke();
      }
      c.restore();
    }
    c.strokeRect(-line, -touch, line * 2, touch * 2);
    circle(0, 0, 2.05, "#058969");
    circle(0, 0, 2.05);
    c.fillStyle = "#ffcc35";
    c.beginPath();
    c.moveTo(-1.89, 0);
    c.lineTo(0, -1.32);
    c.lineTo(1.89, 0);
    c.lineTo(0, 1.32);
    c.fill();
    circle(0, 0, 0.83, "#154589");
    c.fillStyle = "#fff6d2";
    c.fillRect(-0.034, -touch, 0.068, touch * 2);
    circle(0, 0, 0.125, "#fff6d2");
    for (let i = 0; i < 65000; i++) {
      c.fillStyle = i % 2 ? "#ffe4cb19" : "#1511441c";
      c.fillRect(
        random() * 24 - 12,
        random() * 14 - 7,
        0.026 + random() * 0.045,
        0.024,
      );
    }
    c.strokeStyle = "#f2d6bd37";
    c.lineWidth = 0.015;
    for (let i = 0; i < 420; i++) {
      c.beginPath();
      const a = random() * 6.28;
      c.arc(
        random() * 21 - 10.5,
        random() * 12 - 6,
        0.26 + random() * 0.42,
        a,
        a + 0.1 + random() * 0.55,
      );
      c.stroke();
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
