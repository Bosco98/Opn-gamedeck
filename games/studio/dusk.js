import * as T from "three";

// Horizon, afterglow, upper sky, cloud underside, cloud edge, fog.
const palettes = {
  rally: [0xffe090, 0xff9679, 0x57499f, 0xb54a75, 0xffdd94, 0xffb488],
  lagoon: [0xfff1cc, 0x91dbff, 0x2356ad, 0x648bd4, 0xfffcf1, 0xa3defa],
  harvest: [0xfff6af, 0xffcb96, 0x259bd4, 0xd593a4, 0xffefce, 0xffd4a6],
  timber: [0xffdc88, 0xf68054, 0x455a98, 0x9d4557, 0xffcd79, 0xffb677],
  terrace: [0xffac72, 0xf75598, 0x45249e, 0x81217c, 0xffb687, 0xfb8a94],
  pass: [0xffdfa6, 0xe68a83, 0x226ba0, 0x75588b, 0xffddb0, 0xffbe93],
  goldengoal: [0xffdfa4, 0x84d5fb, 0x2352a7, 0xb3d6f9, 0xfffae4, 0x95cde3],
  nightshift: [0xff9453, 0x9f5043, 0x092f38, 0x163339, 0xffac60, 0x815550],
};

const skyShader = /* glsl */ `
  varying vec3 ray;
  uniform vec3 horizon, glow, upper, shade, edge, sunDir;
  uniform float lift, density;

  // Smooth lattice noise, sampled in the plane of the high clouds.
  float hash(vec2 p) {
    vec3 k = fract(p.xyx * vec3(.1031,.1030,.0973));
    k += dot(k, k.yzx + 33.33);
    return fract((k.x + k.y) * k.z);
  }
  float noise2d(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  void main() {
    vec3 d = normalize(ray);
    float h = max(d.y + lift, 0.);
    float dist = length(d - sunDir);
    float light = exp(-3.6*dist);
    vec3 sky = mix(horizon,glow,smoothstep(0.,.13,h));
    sky = mix(sky,upper,smoothstep(.065,.37,h));
    sky *= 1.-.29*smoothstep(.32,.9,h);
    #ifndef NIGHT
      sky = mix(sky, vec3(1.,.71,.31),light*.91);
      sky += vec3(.36,.48,.32)*exp(-12.*dist);
      float disk = 1.-smoothstep(.047,.049,dist);
      sky = mix(sky,vec3(1.,1.,.88),disk);
    #endif

    vec2 p = d.xz * vec2(.92,2.35)/(h+.13);
    p.x += .28*p.y;
    p.y += .64*noise2d(.69*p);
    float n = .49*noise2d(p) + .26*noise2d(p*2.13)
            + .14*noise2d(p*4.4) + .075*noise2d(p*9.1)
            + .035*noise2d(p*19.);
    float clouds = smoothstep(.48,.64,n)*smoothstep(.01,.1,h);
    // Thin fringes transmit the warmest light.
    vec3 vapor = mix(edge,shade,smoothstep(.53,.76,n));
    #ifndef NIGHT
      vapor += vec3(.38,.33,.19)*light;
      clouds *= 1.-.79*exp(-8.*dist);
    #endif
    sky = mix(sky,vapor,density*clouds);
    sky += (hash(gl_FragCoord.xy)-.5)/255.;
    gl_FragColor = sRGBTransferEOTF(vec4(clamp(sky,0.,1.),1.));
    #include <colorspace_fragment>
  }
`;

export function dusk(scene, game, circuit = 0) {
  const rally = game === "rally",
    sunset = rally && !circuit,
    beach = rally && circuit === 1;
  const night = game === "nightshift";
  const [horizon, glow, upper, shade, edge, fog] =
    palettes[rally ? ["rally", "lagoon", "harvest"][circuit] : game];
  scene.background = new T.Color(fog);
  scene.fog = new T.FogExp2(
    fog,
    beach
      ? 0.009
      : rally
        ? 0.0078
        : night
          ? 0.011
          : game === "pass"
            ? 0.009
            : 0.012,
  );
  const fill = new T.HemisphereLight(
    night ? 0xd0dcff : 0xdde5ff,
    beach ? 0x779cce : night ? 0xac8574 : 0xbe8297,
    night ? 1.95 : 1.8,
  );
  const key = new T.DirectionalLight(
    sunset ? 0xffbc6f : beach ? 0xfff5d3 : night ? 0xffe7df : 0xffcd90,
    rally ? 3.65 : night ? 2 : 2.65,
  );
  key.name = "key";
  if (night) key.position.set(-6, 11, 6);
  else if (beach) key.position.set(-5, 8, -3);
  else if (sunset) key.position.set(6, 5, -7);
  else key.position.set(5, 7, -6);
  const rim = new T.DirectionalLight(
    night ? 0x8fffce : 0xc5cdff,
    sunset ? 1.12 : night ? 1.4 : 0.86,
  );
  rim.position.set(-7, 2, night ? -6 : 6);
  scene.add(fill, key, rim);

  // Interpolate the art palette in display space before output conversion.
  const tone = (hex) => ({ value: new T.Color(hex).convertLinearToSRGB() });
  const sky = new T.Mesh(
    new T.BoxGeometry(),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      defines: night ? { NIGHT: 1 } : {},
      uniforms: {
        density: {
          value: rally ? 0.92 : game === "pass" ? 0.55 : 0.86,
        },
        horizon: tone(horizon),
        glow: tone(glow),
        upper: tone(upper),
        shade: tone(shade),
        edge: tone(edge),
        sunDir: {
          value: new T.Vector3(
            sunset ? 0.45 : 0.32,
            beach ? 0.43 : sunset ? 0.18 : game === "timber" ? 0.09 : 0.14,
            -1,
          ).normalize(),
        },
        // The elevated court camera looks down across the distant skyline.
        lift: { value: night ? 0.55 : game === "timber" ? 0.085 : 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 ray;
        void main() {
          ray = position;
          gl_Position = (projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;
        }
      `,
      fragmentShader: skyShader,
    }),
  );
  // Draw only pixels left uncovered by opaque geometry.
  sky.renderOrder = 10000;
  sky.frustumCulled = false;
  scene.add(sky);
  return (camera) => sky.position.copy(camera.position);
}

// Keep high-resolution shadows around the active camera even when riders
// are hundreds of metres apart. Aim ahead to cover the next obstacle.
export function sunlight(scene, game, circuit = 0) {
  const follow = dusk(scene, game, circuit),
    key = scene.getObjectByName("key");
  const court = game === "nightshift",
    offset = key.position.clone().normalize().multiplyScalar(49);
  scene.add(key.target);
  key.castShadow = true;
  const shadow = key.shadow;
  const radius = court ? 15 : 23;
  Object.assign(shadow.camera, {
    left: -radius,
    right: radius,
    top: radius,
    bottom: -radius,
    near: 1,
    far: 100,
  });
  shadow.camera.updateProjectionMatrix();
  shadow.mapSize.set(1024, 1024);
  shadow.normalBias = 0.021;
  shadow.bias = -0.00028;
  shadow.radius = 2;
  return (camera, x = 0, y = 0, z = 0) => {
    follow(camera);
    key.target.position.set(x, y, z);
    key.position.copy(key.target.position).add(offset);
  };
}
