import * as THREE from "three";

type Shader = THREE.WebGLProgramParametersWithUniforms;

// The alloy and matte trim swatches occupy the last row of the livery atlas.
// Keep the existing per-course cube lookup and all track shadow multipliers.
export function clearCoat(shader: Shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <lights_phong_fragment>",
      `
      #include <lights_phong_fragment>
      float swatch = 1. - step(.015, vMapUv.y);
      float metal = swatch * (1. - step(.025, abs(vMapUv.x - .602)));
      float trim = swatch * (1. - step(.025, abs(vMapUv.x - .742)));
      material.specularShininess = 118. + 45.*metal - 100.*trim;
      material.specularColor = vec3(.104, .108, .118) * (1. + metal*2.4 - trim*.91);
    `,
    )
    .replace(
      "#include <envmap_fragment>",
      `
      float edge = 1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
      float fresnel = edge * edge * edge;
      // Let the reflected skyline take over from the pigment at shallow angles.
      specularStrength = (.058 + .87*fresnel + .47*metal) * (1. - .86*trim);
      outgoingLight *= (1. - .48*metal) * (1. - .34*fresnel);
      #include <envmap_fragment>
      // Pick up the warm horizon on curved shoulders and roof edges.
      float band = 1. - smoothstep(.0, .15, abs(reflectVec.y - .21));
      outgoingLight += envColor.rgb * vec3(.38,.24,.16) * band *
                       reflectivity * (.17 + edge) * (1. - trim);
    `,
    );
}

// Run after the driver's tunnel shader has installed its moving light strips.
export function laminatedGlass(shader: Shader) {
  const varying = "varying float paneEdge;\n";
  shader.vertexShader =
    varying +
    shader.vertexShader.replace(
      "#include <envmap_vertex>",
      `
    #include <envmap_vertex>
    paneEdge = 1. - min(1., abs(dot(cameraToVertex, worldNormal)));
  `,
    );
  shader.fragmentShader =
    varying +
    shader.fragmentShader.replace(
      "#include <envmap_fragment>",
      `
    float rim = paneEdge * paneEdge;
    outgoingLight *= vec3(.58, .77, .91) * (1. - .72*rim);
    specularStrength = .68 + 2.34*rim;
    #include <envmap_fragment>
    outgoingLight += vec3(.018,.088,.122) * rim * reflectivity;
  `,
    );
}

// The wheel UVs encode radius. Use a narrow polished lip and soft rubber
// highlights, even on the shared blurred wheel used by instanced rivals.
export function wheelFinish(shader: Shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_phong_fragment>",
    `
    #include <lights_phong_fragment>
    float radius = length(vMapUv - .5);
    float rim = 1. - smoothstep(.321,.343,radius);
    float face = smoothstep(.025,.22,diffuseColor.r);
    material.specularColor = vec3(.014,.016,.021) + rim*face*vec3(.31,.32,.35);
    material.specularShininess = 11. + 66.*rim;
  `,
  );
}

// Bake the spoke bevels and sidewall lettering once for the entire grid.
export function wheelAtlas() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.translate(256, 256);
  const turn = 2 * Math.PI;
  function disc(radius: number, color: string | CanvasGradient) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(0, 0, radius, 0, turn);
    c.fill();
  }
  const rubber = c.createRadialGradient(0, 0, 173, 0, 0, 251);
  ["#101119", "#34353c", "#26272d", "#303238", "#171920"].forEach((color, i) =>
    rubber.addColorStop(i / 4, color),
  );
  disc(366, rubber);
  for (const radius of [179, 186, 228, 235, 244]) {
    c.beginPath();
    c.arc(0, 0, radius, 0, turn);
    c.lineWidth = 3;
    c.strokeStyle = radius === 186 ? "#ebae43" : "#12131a";
    c.stroke();
  }
  c.font = "italic 900 26px sans-serif";
  c.textAlign = "center";
  c.fillStyle = "#ffdf86";
  for (const angle of [0, Math.PI]) {
    c.save();
    c.rotate(angle - 0.45);
    for (const letter of "OPENDECK") {
      c.fillText(letter, 0, -198);
      c.rotate(0.128);
    }
    c.restore();
  }
  disc(173, "#0a0e16");
  disc(168, "#b8c4d0");
  disc(164, "#4d5664");
  disc(156, "#171a23");
  disc(135, "#494c50");
  disc(118, "#32353b");
  disc(86, "#141621");
  const bevel = c.createLinearGradient(-15, 0, 15, 0);
  ["#303946", "#dce6ef", "#8796a7", "#515f71", "#18202c"].forEach((color, i) =>
    bevel.addColorStop(i / 4, color),
  );
  c.save();
  for (let i = 0; i < 12; i++) {
    c.rotate(turn / 12);
    c.fillStyle = bevel;
    c.beginPath();
    c.moveTo(-14, -30);
    c.lineTo(-9, -139);
    c.lineTo(-15, -159);
    c.lineTo(14, -159);
    c.lineTo(8, -139);
    c.lineTo(16, -30);
    c.fill();
  }
  c.restore();
  disc(48, "#818d9c");
  disc(42, "#1f2530");
  disc(26, "#df9037");
  disc(17, "#33241f");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
