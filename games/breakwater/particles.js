import * as T from "three";

// Velocities in m/s, gravity in m/s². Dust has a much lower settling speed.
const effects = {
  dust: {
    id: 0,
    count: 14,
    speed: 1.3,
    lift: 1.2,
    gravity: 2,
    size: 0.19,
    life: 0.85,
    colors: [0xdfad78, 0xffdfad, 0xfce9c9],
  },
  spray: {
    id: 1,
    count: 23,
    speed: 2.7,
    lift: 3.8,
    gravity: 9.8,
    size: 0.07,
    life: 0.67,
    colors: [0x88def7, 0xccffff, 0xffffff],
  },
  spark: {
    id: 2,
    count: 17,
    speed: 3.4,
    lift: 3.3,
    gravity: 8,
    size: 0.08,
    life: 0.4,
    colors: [0xff9a29, 0xffe150, 0xfffacd],
  },
  grass: {
    id: 3,
    count: 13,
    speed: 2.1,
    lift: 2.9,
    gravity: 9.8,
    size: 0.05,
    life: 0.6,
    colors: [0x579438, 0x97c639, 0xd7e961],
  },
};

export function particles(scene) {
  // A ring of burst records. Only new emissions need uploading.
  const capacity = 768;
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2, 2));
  geometry.instanceCount = 0;
  function attribute(name) {
    const attr = new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    geometry.setAttribute(name, attr.setUsage(T.DynamicDrawUsage));
    return attr;
  }
  const origin = attribute("origin");
  const velocity = attribute("velocity");
  const style = attribute("style");
  const tint = attribute("tint");
  const clock = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { clock },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float clock;
      attribute vec4 origin, velocity, style, tint;
      varying vec2 local;
      varying vec4 shade;
      varying float kind;
      void main() {
        float age = clock - origin.w;
        float progress = age / style.x;
        if (progress >= 1.) {
          gl_Position = vec4(2., 2., 2., 1.);
          return;
        }
        kind = style.y;
        local = position.xy;
        shade = tint;
        shade.a *= 1. - smoothstep(.32, 1., progress);
        vec3 wind = vec3(1.1 + .45*sin(origin.w*2.), 0., -.43);
        vec3 accel = wind * (kind == 0. ? 2. : .65);
        accel.y = -velocity.w;
        vec3 center = origin.xyz + (velocity.xyz + .5*accel*age)*age;
        vec4 eye = modelViewMatrix * vec4(center, 1.);
        vec2 direction = vec2(cos(style.w + age*8.), sin(style.w + age*8.));
        float stretch = 1.;
        float radius = style.z;
        if (kind == 0.) {
          radius *= .45 + 1.9*progress;
        } else {
          radius *= 1. - .6*progress;
          if (kind == 3.) {
            stretch = 2.4;
          } else {
            vec2 speed = (mat3(modelViewMatrix)*(velocity.xyz + age*accel)).xy;
            float magnitude = length(speed);
            if (magnitude > .001) direction = speed / magnitude;
            stretch = 1. + min(3., magnitude*(kind == 2. ? .85 : .26));
          }
        }
        eye.xy += radius * (direction*local.x*stretch + vec2(-direction.y,direction.x)*local.y);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec2 local;
      varying vec4 shade;
      varying float kind;
      void main() {
        float d = length(local);
        vec4 color = shade;
        if (kind == 0.) {
          color.a *= 1. - smoothstep(.08, 1., d);
        } else {
          if (kind == 2.) d = abs(local.x) + abs(local.y);
          if (kind == 3.) d = max(abs(local.x), abs(local.y) + .5*local.x);
          color.a *= 1. - smoothstep(.74, 1., d);
          if (kind == 1. || kind == 2.) color.rgb = mix(color.rgb, vec3(1.), .8*(1.-min(d,1.)));
        }
        gl_FragColor = color;
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  const color = new T.Color();
  let cursor = 0,
    expires = 0;
  function fx(kind, x, y, z, strength = 1) {
    const e = effects[kind];
    if (!e || !(strength > 0)) return;
    const scale = Math.sqrt(Math.min(strength, 4));
    const count = Math.ceil(e.count * scale * scale);
    const now = clock.value;
    for (let i = 0; i < count; ++i) {
      const angle = Math.random() * Math.PI * 2;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const speed = e.speed * (0.25 + 0.75 * Math.random()) * scale;
      const lift = e.lift * (Math.random() + (kind === "spark" ? -0.3 : 0.25)) * scale;
      const life = e.life * (0.6 + 0.6 * Math.random());
      const size = e.size * (0.35 + 0.65 * Math.random()) * (0.6 + 0.4 * scale);
      color.setHex(e.colors[Math.floor(Math.random() * e.colors.length)]);
      origin.setXYZW(cursor, x + 0.04 * dx, y + 0.035, z + 0.04 * dz, now);
      velocity.setXYZW(cursor, dx * speed, lift, dz * speed, e.gravity);
      style.setXYZW(cursor, life, e.id, size, angle);
      tint.setXYZW(cursor, color.r, color.g, color.b, kind === "dust" ? 0.33 : 0.95);
      expires = Math.max(expires, now + life);
      cursor = (cursor + 1) % capacity;
    }
    geometry.instanceCount = Math.min(capacity, geometry.instanceCount + count);
    origin.needsUpdate = velocity.needsUpdate = style.needsUpdate = tint.needsUpdate = true;
    mesh.visible = true;
  }

  function update(dt) {
    if (!mesh.visible) return;
    clock.value += dt;
    if (clock.value >= expires) {
      mesh.visible = false;
      geometry.instanceCount = cursor = clock.value = expires = 0;
    }
  }
  return { fx, update };
}
