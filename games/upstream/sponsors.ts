const palette = [
  "#293475",
  "#a71945",
  "#fa7116",
  "#1c564b",
  "#38435b",
  "#4c309c",
  "#238fab",
  "#c93720",
];
export const brands = new Proxy(
  {},
  {
    get(_, name) {
      const n = Array.from(String(name)).reduce((n, c) => n + c.charCodeAt(0), 0);
      return { ground: palette[n % palette.length], ink: "#ffffff", spot: "#a1ffef" };
    },
  },
);
export function wordmark(c, name, x, y, w, h) {
  const b = brands[name];
  c.save();
  c.translate(x, y);
  c.fillStyle = b.ground;
  c.fillRect(-w / 2, -h / 2, w, h);
  c.fillStyle = b.ink;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "italic 900 " + h * 0.74 + "px system-ui";
  c.fillText("OPENDECK", 0, 0, w * 0.9);
  c.restore();
}
export function emblem(c, name, x, y, size) {
  wordmark(c, name, x, y, size, size * 0.46);
}
export function sponsorBoard(c, name) {
  wordmark(c, name, 512, 128, 1024, 256);
}
export function redlineLettering(c, x, y, w, h) {
  wordmark(c, "race", x, y, w, h);
}
export function flashBolt(c, x, y, size) {
  emblem(c, "race", x, y, size);
}
