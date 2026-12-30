import * as T from "three";
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function put(parent, o, x = 0, y = 0, z = 0) {
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
export function group(parent, ...pos) {
  return put(parent, new T.Group(), ...pos);
}
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 24, 16),
  cylinder = new T.CylinderGeometry(1, 1, 1, 12);
const up = new T.Vector3(0, 1, 0);
function mesh(parent, color, geo, ...pos) {
  const m = new T.Mesh(
    geo,
    color?.isMaterial ? color : new T.MeshStandardMaterial({ color, roughness: 0.62 }),
  );
  m.castShadow = m.receiveShadow = true;
  return put(parent, m, ...pos);
}
export function box(parent, color, w, h, d, ...pos) {
  const o = mesh(parent, color, cube, ...pos);
  o.scale.set(w, h, d);
  return o;
}
export function ball(parent, color, r, ...pos) {
  const o = mesh(parent, color, sphere, ...pos);
  o.scale.setScalar(r);
  return o;
}
export function rod(parent, color, r, from, to) {
  const a = new T.Vector3(...from),
    b = new T.Vector3(...to),
    dir = b.clone().sub(a);
  const o = mesh(parent, color, cylinder);
  o.position.lerpVectors(a, b, 0.5);
  o.scale.set(r, dir.length(), r);
  o.quaternion.setFromUnitVectors(up, dir.normalize());
  return o;
}
export function ring(parent, color, r, tube, ...pos) {
  return mesh(parent, color, new T.TorusGeometry(r, tube, 8, 56), ...pos);
}
export function line(parent, color, points) {
  const o = new T.Line(
    new T.BufferGeometry().setFromPoints(points.map((p) => new T.Vector3(...p))),
    new T.LineBasicMaterial({ color }),
  );
  parent.add(o);
  return o;
}
export function label(parent, text, x, y, z, h = 0.5, color = "#ffffff") {
  const mat = new T.SpriteMaterial({ transparent: true, depthWrite: false });
  let ratio = 3;
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas"),
      ctx = c.getContext("2d");
    const font = "900 84px sans-serif";
    ctx.font = font;
    c.width = Math.ceil(ctx.measureText(text).width + 32);
    c.height = 120;
    ctx.font = font;
    ctx.lineWidth = 11;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#102038cc";
    ctx.fillStyle = color;
    ctx.strokeText(text, 16, 90);
    ctx.fillText(text, 16, 90);
    ratio = c.width / c.height;
    mat.map = new T.CanvasTexture(c);
    mat.map.colorSpace = T.SRGBColorSpace;
  }
  const o = new T.Sprite(mat);
  o.scale.set(h * ratio, h, 1);
  return put(parent, o, x, y, z);
}
