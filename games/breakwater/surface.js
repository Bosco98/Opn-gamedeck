import * as THREE from "three";

const size = 128;
const maps = new Map();

// A fixed tile keeps surface grain stable on restarts and independent of game RNG.
function tile(key, sample) {
  if (maps.has(key)) return maps.get(key);
  let seed = 75273;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const field = Float32Array.from({ length: size * size }, random);
  function noise(x, y, nx, ny = nx) {
    x *= nx;
    y *= ny;
    const i = Math.floor(x),
      j = Math.floor(y);
    const at = (u, v) => field[(((v % ny) + ny) % ny) * size + (((u % nx) + nx) % nx)];
    const ease = (t) => t * t * (3 - 2 * t);
    const a = ease(x - i),
      b = ease(y - j);
    return (
      (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
      (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
    );
  }
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const values = sample((i % size) / size, Math.floor(i / size) / size, noise, random());
    data.set([...values, 255], i * 4);
  }
  const map = new THREE.DataTexture(new Uint8Array(data.buffer), size, size);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  maps.set(key, map);
  return map;
}

const finishes = {
  wood: [0.69, 0, 0.007],
  grass: [0.97, 0, 0.015],
  sand: [0.91, 0, 0.009],
  clay: [0.79, 0, 0.004],
  steel: [0.36, 0.56, 0],
  rubber: [0.83, 0, 0.003],
  concrete: [0.88, 0, 0.011],
};

export function material(kind, color) {
  if (!Object.hasOwn(finishes, kind)) return new THREE.MeshStandardMaterial({ color });
  const [roughness, metalness, bumpScale] = finishes[kind];
  const map = tile(kind, (x, y, noise, grain) => {
    const patch = noise(x, y, 5);
    let v;
    switch (kind) {
      case "wood": {
        const ring = y + 0.055 * patch + 0.011 * noise(x, y, 9);
        v = 186 + 48 * noise(x, ring, 4, 72) + 14 * Math.sin(ring * Math.PI * 32) + 12 * grain;
        break;
      }
      case "grass":
        v = 147 + 50 * patch + 65 * noise(x, y, 96, 37) + 20 * grain;
        return [v + 29 * patch, v + 8, v];
      case "sand":
        v = 192 + 24 * patch + 39 * grain;
        break;
      case "clay":
        v = 210 + 33 * patch + 12 * grain;
        break;
      case "steel":
        v = 234 + 21 * noise(x, y, 3, 120);
        break;
      case "rubber":
        v = 227 + 28 * grain;
        break;
      case "concrete":
        v = 170 + 38 * patch + 24 * noise(x, y, 19) + 28 * grain;
        break;
    }
    return [v, v, v];
  });
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    map,
    bumpMap: bumpScale ? map : null,
    bumpScale,
  });
}

export function sea(scene) {
  // Concentrate vertices near the player, leaving a wide apron to reach the horizon.
  const geometry = new THREE.PlaneGeometry(2, 2, 160, 160).rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const expand = (x) => x * (32 + 608 * x * x);
  for (let i = 0; i < positions.count; i++) {
    positions.setXYZ(i, expand(positions.getX(i)), 0, expand(positions.getZ(i)));
  }

  // Two independent wind fields, longer ripples and a coarse seabed tint.
  const wind = tile("wind", (x, y, noise) => [
    255 * noise(x, y, 18, 39),
    255 * noise(x + 0.36, y + 0.21, 13, 31),
    255 * noise(x, y, 7, 12),
  ]);
  const uniforms = THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
  uniforms.wind = { value: wind };
  uniforms.time = { value: 0 };
  const water = new THREE.ShaderMaterial({
    fog: true,
    uniforms,
    vertexShader: /* glsl */ `
      #include <fog_pars_vertex>
      uniform float time;
      varying vec3 point;
      varying vec2 swell;
      void main() {
        point = (modelMatrix * vec4(position, 1.)).xyz;
        vec2 p = point.xz;
        vec2 a = vec2(0.53, 1.24);
        vec2 b = vec2(-1.63, 0.92);
        float u = dot(p, a) + 1.47 * time;
        float v = dot(p, b) + 1.81 * time;
        float fade = 1. - smoothstep(18., 80., length(p - cameraPosition.xz));
        point.y += fade * (0.042 * sin(u) + 0.023 * sin(v));
        swell = fade * (0.042 * a * cos(u) + 0.023 * b * cos(v));
        vec4 mvPosition = viewMatrix * vec4(point, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform sampler2D wind;
      uniform float time;
      varying vec3 point;
      varying vec2 swell;
      void main() {
        vec2 p = point.xz;
        vec3 eye = normalize(cameraPosition - point);
        vec3 sun = normalize(vec3(-0.5, 0.19, -1.));
        vec3 broad = texture2D(wind, p * 0.075 + time * vec2(0.012, 0.029)).rgb - 0.5;
        vec2 crossWind = mat2(0.8, 0.6, -0.6, 0.8) * p;
        vec3 fine = texture2D(wind, crossWind * 0.23 + time * vec2(-0.024, 0.052)).rgb - 0.5;
        vec2 slope = swell + broad.rg * vec2(0.19, 0.29) + fine.rg * 0.16;
        vec3 normal = normalize(vec3(-slope.x, 1., -slope.y));
        vec3 ray = reflect(-eye, normal);
        float grazing = 1. - clamp(dot(eye, normal), 0., 1.);
        float shelf = texture2D(wind, p * 0.007).b;
        vec3 ocean = mix(vec3(0.009, 0.093, 0.18), vec3(0.019, 0.36, 0.35),
                         smoothstep(0.15, 0.86, shelf + broad.b * 0.16));
        ocean *= 1. + broad.b * 0.22 + fine.b * 0.14;
        float towardsSun = max(0., dot(ray, sun));
        vec3 sky = mix(vec3(0.32, 0.46, 0.62), vec3(0.065, 0.16, 0.34),
                       smoothstep(0., 0.65, ray.y));
        sky = mix(sky, vec3(1., 0.51, 0.31), pow(towardsSun, 9.));
        vec3 color = mix(ocean, sky, 0.08 + 0.82 * pow(grazing, 3.));
        // Wide amber path with narrow, broken highlights along the wave crests.
        color += vec3(1., 0.46, 0.16) * (0.32 * pow(towardsSun, 48.)
                + 1.45 * pow(towardsSun, 460.));
        color += vec3(3.1, 2.5, 1.6) * smoothstep(0.9988, 0.9999, towardsSun);
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geometry, water);
  mesh.name = "Adriatic";
  mesh.position.y = -0.08;
  scene.add(mesh);
  return (timeSeconds, camera) => {
    uniforms.time.value = timeSeconds;
    mesh.position.x = camera.position.x;
    mesh.position.z = camera.position.z;
  };
}
