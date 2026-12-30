// Hand-tapered rays converge on the projected strike, even during camera movement.
export function ink() {
  const sheet = document.createElement("canvas");
  sheet.style.cssText = "pointer-events:none;z-index:2;width:100%;height:100%";
  sheet.hidden = true;
  document.body.append(sheet);
  const ctx = sheet.getContext("2d");
  const lines = Array.from({ length: 124 }, (_, i) => ({
    angle: i * 2.39996,
    width: i % 7 === 0 ? 0.029 : 0.0015 + (i % 5) * 0.001,
    length: 0.29 + 0.29 * Math.sin(i * 133) ** 2,
  }));
  return (ko, camera, contact, reduce) => {
    sheet.hidden = !ko || ko.age > 1.32;
    if (sheet.hidden) return;
    if (sheet.width !== innerWidth || sheet.height !== innerHeight) {
      sheet.width = innerWidth;
      sheet.height = innerHeight;
    }
    const w = sheet.width,
      h = sheet.height,
      t = ko.age;
    ctx.clearRect(0, 0, w, h);
    if (t < 0.56 && !reduce) {
      const p = contact.clone().project(camera);
      ctx.save();
      ctx.translate(((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2);
      const k = Math.min(1, (0.56 - t) * 3);
      for (const { angle, width, length } of lines) {
        ctx.save();
        ctx.rotate(angle);
        ctx.globalAlpha = k * 0.83;
        ctx.fillStyle = width > 0.02 ? "#160d1c" : width > 0.004 ? "#ffaf3f" : "#fff6cd";
        ctx.beginPath();
        ctx.moveTo(h * (length + t * 0.91), 0);
        ctx.lineTo(w + h, width * h * 2);
        ctx.lineTo(w + h, -width * h);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    if (t < 0.18 && !reduce) {
      const p = contact.clone().project(camera);
      ctx.save();
      ctx.translate(((1 + p.x) * w) / 2, ((1 - p.y) * h) / 2);
      ctx.rotate(-0.32);
      ctx.beginPath();
      for (let i = 0; i < 80; i++) {
        const a = (i * Math.PI) / 40;
        const r = h * (i % 2 ? 0.031 : i % 8 === 0 ? 0.34 : 0.065 + 0.07 * Math.sin(i * 12) ** 2);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.75);
      }
      ctx.fillStyle = "#fff9bb";
      ctx.fill();
      ctx.restore();
    }
    if (t < 0.22) return;
    ctx.save();
    ctx.translate(w * 0.5, h * (0.7 - 0.49 * Math.min(1, (t - 0.22) * 2.1)));
    const size = Math.min(w, h) * 0.205;
    const scale = reduce ? 1 : 1 + 0.6 * Math.exp(-19 * (t - 0.22));
    ctx.scale(size * scale, size * scale);
    ctx.rotate(-0.11);
    ctx.globalAlpha = Math.min(1, (1.32 - t) * 6);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "100px Marker";
    ctx.scale(0.01, 0.01);
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#130f24";
    ctx.lineWidth = 12;
    ctx.strokeText("K.O.", 0, 0);
    ctx.fillStyle = "#ce270d";
    ctx.fillText("K.O.", 0, 5);
    const paint = ctx.createLinearGradient(0, -32, 0, 31);
    paint.addColorStop(0, "#fffce4");
    paint.addColorStop(0.52, "#ffdc6c");
    paint.addColorStop(1, "#ff6516");
    ctx.fillStyle = paint;
    ctx.fillText("K.O.", 0, 0);
    ctx.restore();
  };
}

// The last hit gets one graphic cut. Render the actual rig normals on layer 1,
// retaining the camera and the exact strike pose from the color frame.
import * as T from "three";
const paper = new T.Color(0xff5823);
const silhouette = new T.ShaderMaterial({
  vertexShader: `
 varying vec3 n;
 void main(){
  n=normalMatrix*normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
  fragmentShader: `
 varying vec3 n;
 void main(){
  vec3 N=normalize(n);
  float light=dot(N,normalize(vec3(-.48,.79,.16)));
  vec3 ink=mix(vec3(.003,.001,.009),vec3(.29,.017,.003),step(.42,light));
  if(light>.75 || abs(N.z)<.16)ink=vec3(1.,.82,.44);
  gl_FragColor=vec4(ink,1.);
  #include <colorspace_fragment>
 }`,
});
export function impactCut(renderer, scene, camera) {
  const sky = scene.background,
    mask = camera.layers.mask;
  camera.layers.set(1);
  scene.background = paper;
  scene.overrideMaterial = silhouette;
  try {
    renderer.render(scene, camera);
  } finally {
    scene.overrideMaterial = null;
    scene.background = sky;
    camera.layers.mask = mask;
  }
}

// Short noise crack and pitched body thump. The landing has a lower, softer tail.
export function thump(audio, landing = false) {
  if (audio?.state !== "running") return;
  const now = audio.currentTime;
  const osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.frequency.setValueAtTime(landing ? 89 : 164, now);
  osc.frequency.exponentialRampToValueAtTime(37, now + 0.19);
  gain.gain.setValueAtTime(landing ? 0.23 : 0.35, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.39);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(now + 0.4);
  const noise = audio.createBuffer(1, Math.floor(audio.sampleRate * 0.17), audio.sampleRate);
  const wave = noise.getChannelData(0);
  for (let i = 0; i < wave.length; i++)
    wave[i] = (Math.random() - 0.5) * 0.52 * (1 - i / wave.length) ** 4;
  const source = audio.createBufferSource(),
    filter = audio.createBiquadFilter();
  source.buffer = noise;
  filter.frequency.value = landing ? 670 : 3650;
  source.connect(filter).connect(audio.destination);
  source.start();
}
