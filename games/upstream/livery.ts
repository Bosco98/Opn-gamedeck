// Draw new atlas panels using the car mesh's UV contract.
export function paintCar(livery: CarLivery, full: boolean) {
  const { primary, secondary, accent, number } = livery;
  const key = JSON.stringify([livery, full]);
  const cached = maps.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas"),
    s = full ? 1 : 0.375;
  canvas.width = 1024 * s;
  canvas.height = 2048 * s;
  const c = canvas.getContext("2d")!;
  c.scale(s, s);
  c.fillStyle = primary;
  c.fillRect(0, 0, 1024, 2048);
  const paint: Record<string, string> = { body: primary, secondary, accent, ink, alloy, black: "#111218", white };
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
    // Specify panel artwork in normalised coordinates. The side charts use
    // opposite viewing directions and have different pixel densities.
    c.scale(w, h);
    if (panel === "right") c.transform(-1, 0, 0, 1, 1, 0);
    const rect = (color: string | CanvasGradient, x: number, y: number, width: number, height: number) => {
      c.fillStyle = color;
      c.fillRect(x, y, width, height);
    };
    const slash = (color: string, x: number, width: number, lean: number) => {
      c.save();
      c.transform(1, 0, lean, 1, 0, 0);
      rect(color, x, 0, width, 1);
      c.restore();
    };
    const label = (text: string, x: number, y: number, width: number, height: number) => {
      c.save();
      c.translate(x, y);
      if (panel === "right") c.scale(-1, 1);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "italic 1000 100px system-ui";
      c.scale(width / c.measureText(text).width, height / 74);
      c.lineJoin = "round";
      c.lineWidth = 9;
      c.strokeStyle = ink;
      c.strokeText(text, 0, 4);
      c.fillStyle = white;
      c.fillText(text, 0, 4);
      c.restore();
    };
    if (["back", "front", "quarter"].includes(panel)) {
      const glass = c.createLinearGradient(0, 0, 0, 1);
      glass.addColorStop(0, "#243955");
      glass.addColorStop(.54, "#091021");
      glass.addColorStop(1, "#050813");
      rect("#050813", 0, 0, 1, 1);
      rect(glass, .012, .055, .976, .89);
      if (panel === "quarter") {
        slash(ink, .54, .05, .08);
        label(number, .79, .5, .19, .5);
      } else if (panel === "front") {
        rect(ink, 0, 0, 1, .22);
        label("OPENDECK", .5, .1, .49, .14);
      } else {
        for (let i = 1; i < 9; i++) rect("#b8cde326", .02, i * .1, .96, .007);
      }
    } else if (panel === "wing") {
      rect(ink, 0, 0, 1, 1);
      for (const x of [.018, .81]) {
        slash(livery.spoiler, x, .112, -.04);
        slash(primary, x + .129, .044, -.04);
      }
      label("OPENDECK", .48, .48, .54, .67);
    } else if (panel === "tail") {
      rect(ink, 0, .1, 1, .29);
      label("OPENDECK", .5, .235, .331, .151);
      rect(accent, 0, .427, 1, .022);
      rect(ink, .457, .465, .086, .18);
      label(number, .5, .551, .059, .115);
    } else if (panel === "nose") {
      rect(ink, .22, .28, .56, .56);
      for (const x of [0,.795]) {
        rect(ink, x, .1, .205, .34);
        rect("#effcff", x, .16, .205, .112);
        rect("#a2ddff", x, .32, .205, .04);
      }
      label("OPENDECK", .5, .52, .368, .2);
    } else if (panel === "side" || panel === "right") {
      slash(secondary, .57, .32, -.248);
      slash(accent, .509, .044, -.248);
      rect(ink, 0, .869, 1, .132);
      rect(accent, 0, .833, 1, .033);
      label(number, .51, .415, .219, .613);
      label("OPENDECK", .51, .774, .191, .078);
    } else {
      slash(secondary, .233, .168, 0);
      slash(accent, .417, .035, 0);
      if (panel === "roof") label(number, .52, .511, .645, .704);
      if (panel === "hood") {
        c.translate(1, 1);
        c.rotate(Math.PI);
        label("OPENDECK", .5, .5, .774, .196);
      }
    }
    c.restore();
  }
  const map = texture(canvas);
  maps.set(key, map);
  return map;
}
