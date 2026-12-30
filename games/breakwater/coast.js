import * as THREE from "three";

const sun = new THREE.Vector3(-0.5, 0.19, -1).normalize();

function sequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

// Tileable value noise. Filter a single map at several scales in the sky.
function cloudMap() {
  const random = sequence(719);
  const bytes = Uint8Array.from({ length: 128 * 128 }, () => random() * 256);
  const map = new THREE.DataTexture(bytes, 128, 128, THREE.RedFormat);
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

function skyDome() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      sun: { value: sun },
      cloud: { value: cloudMap() },
      drift: { value: 0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 sun;
      uniform sampler2D cloud;
      uniform float drift;

      float vapor(vec2 uv) {
        return texture2D(cloud, uv).r * .53
             + texture2D(cloud, uv * 2.43).r * .27
             + texture2D(cloud, uv * 5.61).r * .14
             + texture2D(cloud, uv * 13.).r * .06;
      }

      void main() {
        vec3 p = normalize(ray);
        float h = max(0., p.y);
        float d = length(p - sun);
        float west = exp(-2.3 * d);
        vec3 c = mix(vec3(1., .465, .29), vec3(.50, .285, .53), smoothstep(.015, .26, h));
        c = mix(c, vec3(.08, .195, .46), smoothstep(.13, .53, h));
        c = mix(c, vec3(.013, .039, .19), smoothstep(.43, .94, h));
        c += vec3(1.05, .31, .015) * west;

        // A high, wind-stretched cloud deck with sunset light on its lower edges.
        vec2 uv = p.xz * vec2(.015, .048) / (h + .13);
        uv.x += drift;
        float v = vapor(uv);
        float edge = vapor(uv * .965);
        float coverage = smoothstep(.54, .69, v) * smoothstep(.01, .09, h);
        vec3 shade = mix(vec3(.38, .206, .38), vec3(.105, .109, .32), smoothstep(.09, .53, h));
        vec3 light = vec3(1., .53, .36) + vec3(1., .31, 0.) * west;
        c = mix(c, mix(shade, light, smoothstep(-.06, .13, edge - v)), coverage * .78);

        c += vec3(1., .47, .096) * exp(-10. * d);
        c += vec3(1., .72, .28) * exp(-35. * abs(d - .048)) * .46;
        c = mix(c, vec3(2., 1.62, .88), 1. - smoothstep(.046, .049, d));
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(545, 48, 24), material);
  dome.renderOrder = -100;
  return dome;
}

// Bake the distant landscape and its directional shading into a single mesh.
// It never enters the moving shadow map.
function landscape() {
  const random = sequence(313);
  const positions = [],
    colors = [];
  const normal = new THREE.Vector3(),
    edge = new THREE.Vector3();
  const haze = new THREE.Color(0xe2a0ae);
  const tint = new THREE.Color(),
    key = new THREE.Color(0xffbd7d);
  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  function face(a, b, c, color, emissive = false) {
    normal.subVectors(b, a).cross(edge.subVectors(c, a)).normalize();
    tint.set(color);
    if (!emissive) {
      const light = Math.max(0, normal.dot(sun));
      const fill = 0.57 + 0.22 * normal.y;
      tint.r *= fill * 0.84 + key.r * light;
      tint.g *= fill + key.g * light;
      tint.b *= fill * 1.41 + key.b * light;
    }
    const distance = Math.hypot(a.x, a.z);
    tint.lerp(haze, THREE.MathUtils.smoothstep(distance, 60, 495) * 0.91);
    for (const v of [a, b, c]) {
      positions.push(v.x, v.y, v.z);
      colors.push(tint.r, tint.g, tint.b);
    }
  }

  const cube = new THREE.BoxGeometry();
  const stone = new THREE.DodecahedronGeometry();
  const spire = new THREE.ConeGeometry(1, 1, 6);
  const column = new THREE.CylinderGeometry(1, 1, 1, 10);
  const taper = new THREE.CylinderGeometry(0.68, 1, 1, 10);
  const matrix = new THREE.Matrix4();
  const vertices = [point(), point(), point()];
  function shape(geometry, color, x, y, z, w, h, d, yaw = 0, emissive = false) {
    matrix
      .makeRotationY(yaw)
      .scale(point(w, h, d))
      .setPosition(x, y, z);
    const { index, attributes } = geometry;
    const count = index ? index.count : attributes.position.count;
    for (let i = 0; i < count; i += 3) {
      vertices.forEach((v, j) =>
        v
          .fromBufferAttribute(attributes.position, index ? index.getX(i + j) : i + j)
          .applyMatrix4(matrix),
      );
      face(...vertices, color, emissive);
    }
  }

  // Leave the sunset channel open between two overlapping mountain ridges.
  for (const [radius, base, color] of [
    [425, 50, 0x635789],
    [298, 20, 0x414675],
  ]) {
    let top, bottom;
    let firstPeak, firstFoot;
    for (let i = 0; i <= 192; i++) {
      const a = (i / 192) * Math.PI * 2;
      const channel = THREE.MathUtils.smoothstep(Math.abs(Math.sin((a + 0.44) / 2)), 0.01, 0.34);
      const h =
        base *
        (0.16 + channel * (0.93 + 0.34 * Math.sin(9 * a) + 0.24 * Math.sin(21 * a) + 0.31 * random()));
      const r = radius + 18 * random();
      const peak = point(Math.sin(a) * r, h, -Math.cos(a) * r);
      const foot = point(Math.sin(a) * (r - 32), -8, -Math.cos(a) * (r - 32));
      if (i === 0) {
        firstPeak = peak;
        firstFoot = foot;
      } else {
        if (i === 192) {
          peak.copy(firstPeak);
          foot.copy(firstFoot);
        }
        face(top, bottom, peak, color);
        face(peak, bottom, foot, color);
      }
      top = peak;
      bottom = foot;
    }
  }

  function pine(x, y, z, size) {
    shape(
      spire,
      random() < 0.5 ? 0x164650 : 0x235e59,
      x,
      y + size * 0.41,
      z,
      size * 0.14,
      size,
      size * 0.14,
    );
  }

  // Uneven limestone terraces, with cypresses planted around the rim.
  function island(x, z, rx, rz, height) {
    let previous;
    const steps = 27;
    for (const [radius, elevation, color] of [
      [1.08, -4],
      [1, 1.2, 0xd5af8b],
      [0.86, height * 0.78, 0x896c74],
      [0.73, height, 0x51725d],
      [0, height, 0x458270],
    ]) {
      const ring = [];
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * 2 * Math.PI;
        const r = radius * (1 + random() * 0.14);
        const v = point(
          x + rx * r * Math.sin(a),
          elevation * (1 + radius * random() * 0.16),
          z + rz * r * Math.cos(a),
        );
        ring.push(v);
        if (radius === 0.73 && random() < 0.69) pine(v.x, v.y, v.z, 3 + random() * 8);
        if (radius === 1 && random() < 0.54) {
          shape(stone, 0x987a76, v.x, 0.3, v.z, 2 + random() * 4, 1 + random() * 3, 4, a);
        }
      }
      if (previous) {
        for (let i = 0; i < steps; i++) {
          const j = (i + 1) % steps;
          face(previous[i], previous[j], ring[i], color);
          if (radius) face(ring[i], previous[j], ring[j], color);
        }
      }
      previous = ring;
    }
  }

  island(-150, -169, 51, 44, 18);
  island(-180, 54, 43, 83, 30);
  island(150, 88, 34, 60, 12);
  island(3, 191, 86, 31, 16);
  island(136, -216, 69, 42, 26);
  island(82, -160, 48, 25, 7);
  island(-44, -137, 19, 14, 4);

  function grove(x, y, z) {
    const rng = sequence(92);
    for (let i = 0; i < 10; i++) {
      const u = x + 23 * rng(),
        v = z + 6 * rng();
      const h = 3 + rng() * 6;
      shape(column, 0x563643, u, y + h / 2, v, 0.34, h, 0.34);
      shape(stone, i % 2 ? 0x215852 : 0x367465, u, y + h, v, 4.1, 2.2, 3, i);
    }
  }
  grove(-138, 18, -164);
  grove(66, 7, -162);
  grove(110, 26, -213);

  function house(x, y, z) {
    const h = 3.6 + random() * 4.4;
    const paint = [0xffdeb0, 0xf79c72, 0xffebb9, 0xe1ab88][Math.floor(random() * 4)];
    shape(cube, paint, x, y + h / 2 - 0.4, z, 6, h + 0.8, 5);
    shape(spire, random() < 0.5 ? 0xce5141 : 0xad3d36, x, y + h + 1.3, z, 4.25, 2.6, 3.8);
    for (const offset of [-1.65, 0, 1.65]) {
      const lit = random() < 0.57;
      shape(cube, lit ? 0xffdd88 : 0x3a4154, x + offset, y + h - 1.7, z + 2.5, 0.83, 1.47, 0.14, 0, lit);
    }
  }
  for (let i = 0; i < 9; i++) {
    house(51 + i * 7, 7, -156 + 3 * random());
    house(55 + i * 7, 7, -165);
    house(94 + i * 7, 26, -205 + 4 * random());
  }
  shape(cube, 0xffedbb, 76, 17, -160, 4.8, 20, 4.8);
  shape(cube, 0x4c4254, 76, 24, -160, 3, 3, 5);
  shape(spire, 0xb84b41, 76, 31, -160, 4.4, 8, 4.4);

  // Painted lantern tower and keeper's cottage on the point.
  house(-52, 4, -136);
  shape(taper, 0xffedd2, -42, 11, -137, 3.2, 15, 3.2);
  shape(column, 0xd43737, -42, 14, -137, 2.69, 3.2, 2.69);
  shape(column, 0x2f3548, -42, 18.8, -137, 3, 0.8, 3);
  shape(column, 0xffed94, -42, 20.6, -137, 1.8, 2.9, 1.8, 0, true);
  for (const x of [-43.5, -40.5]) {
    shape(column, 0x363243, x, 20.6, -136.2, 0.19, 3, 0.19);
  }
  shape(column, 0x4b3745, -42, 22, -137, 2.45, 0.4, 2.45);
  shape(spire, 0xc33738, -42, 23.25, -137, 2.8, 2.6, 2.8);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      fog: false,
      toneMapped: false,
    }),
  );
}

export function coast(scene, renderer) {
  const sky = skyDome();
  const shore = landscape();
  scene.fog = new THREE.FogExp2(0xe7adb2, 0.004);
  const bounce = new THREE.HemisphereLight(0xffecff, 0x82aec8, 1.62);
  const fill = new THREE.DirectionalLight(0xc4dbff, 0.94);
  fill.position.set(5, 4, 7);
  const key = new THREE.DirectionalLight(0xffc482, 3.37);
  key.castShadow = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 1, far: 110 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.032;
  key.shadow.bias = -0.00035;
  key.shadow.radius = 1.4;
  scene.add(sky, shore, bounce, fill, key, key.target);
  const offset = new THREE.Vector3(-23, 15, -46);
  return (timeSeconds, camera) => {
    sky.position.copy(camera.position);
    sky.material.uniforms.drift.value = timeSeconds * 0.00036;
    const { x, z } = camera.position;
    shore.position.set(x - 7 * Math.tanh(x / 28), 0, z - 18 * Math.tanh(z / 310));
    camera.getWorldDirection(key.target.position).multiplyScalar(10).add(camera.position);
    key.position.copy(key.target.position).add(offset);
  };
}
