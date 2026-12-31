// Draw new atlas panels using the car mesh's UV contract.
export function paintCar(livery, full) {
  const { primary, secondary, accent, number } = livery;
  const key = JSON.stringify([livery, full]);
  if (maps.has(key)) return maps.get(key);
  const canvas = document.createElement("canvas"),
    s = full ? 1 : 0.375;
  canvas.width = 1024 * s;
  canvas.height = 2048 * s;
  const c = canvas.getContext("2d");
  c.scale(s, s);
  c.fillStyle = primary;
  c.fillRect(0, 0, 1024, 2048);
  const paint = { body: primary, secondary, accent, ink, alloy, black: "#111218", white };
  for (const [panel, [x, y, w, h]] of Object.entries(panels)) {
    if (paint[panel]) {
      c.fillStyle = paint[panel];
      c.fillRect(x - 20, y - 8, w + 40, h + 16);
      continue;
    }
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.fillStyle = panel === "wing" ? livery.spoiler : primary;
    c.fillRect(0, 0, w, h);
    c.save();
    c.transform(1, 0, -0.48, 1, 0, 0);
    c.fillStyle = secondary;
    c.fillRect(w * 0.23, 0, w * 0.28, h);
    c.fillStyle = accent;
    c.fillRect(w * 0.54, 0, w * 0.05, h);
    c.restore();
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = h * 0.049;
    c.strokeStyle = ink;
    c.fillStyle = white;
    const label = ["roof", "side", "right", "quarter"].includes(panel) ? number : "OPENDECK";
    c.font = "italic 1000 " + (label === number ? h * 0.84 : h * 0.44) + "px system-ui";
    c.strokeText(label, w * 0.52, h * 0.54, w * 0.83);
    c.fillText(label, w * 0.52, h * 0.54, w * 0.83);
    if (panel === "tail" || panel === "nose") {
      for (const i of [0, 1]) {
        c.fillStyle = ink;
        c.fillRect(i * w * 0.79, h * 0.18, w * 0.22, h * 0.37);
        c.fillStyle = panel === "tail" ? "#ff492c" : "#effcff";
        for (let n = 0; n < 3; n++)
          c.fillRect(i * w * 0.79 + n * w * 0.067 + w * 0.01, h * 0.22, w * 0.058, h * 0.27);
      }
      c.fillStyle = ink;
      c.fillRect(0, h * 0.78, w, h * 0.23);
    }
    c.restore();
  }
  const map = texture(canvas);
  maps.set(key, map);
  return map;
}
export function tyreMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d");
  c.fillStyle = "#32343e";
  c.fillRect(0, 0, 512, 512);
  for (const r of [78, 98, 190, 231]) {
    c.beginPath();
    c.arc(256, 256, r, 0, 2 * Math.PI);
    c.lineWidth = 7;
    c.strokeStyle = r === 190 ? "#f2e599" : "#17191f";
    c.stroke();
  }
  return texture(canvas);
}
