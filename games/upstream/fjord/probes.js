import * as T from "three";

export async function loadProbes(url, grid) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Probe request failed: " + response.status);
  return createProbes(await response.arrayBuffer(), grid);
}

export function createProbes(data, { counts, origin, spacing }) {
  for (const triple of [counts, origin, spacing]) {
    if (
      !Array.isArray(triple) ||
      triple.length !== 3 ||
      !triple.every(Number.isFinite)
    )
      throw new Error("Expected finite XYZ triples");
  }
  if (
    !counts.every((n) => Number.isSafeInteger(n) && n > 0) ||
    !spacing.every((n) => n > 0)
  )
    throw new Error("Invalid probe dimensions or spacing");
  const [width, height, depth] = counts;
  const bytesPerGrid = width * height * depth * 4;
  if (ArrayBuffer.isView(data))
    data = data.buffer.slice(
      data.byteOffset,
      data.byteOffset + data.byteLength,
    );
  if (!(data instanceof ArrayBuffer) || data.byteLength !== bytesPerGrid * 2)
    throw new Error("Unexpected probe buffer size");
  function grid(offset) {
    const texture = new T.Data3DTexture(
      new Uint8Array(data, offset, bytesPerGrid),
      width,
      height,
      depth,
    );
    texture.minFilter = texture.magFilter = T.LinearFilter;
    texture.needsUpdate = true;
    return { value: texture };
  }
  const uniforms = {
    streetDirection: grid(0),
    streetColor: grid(bytesPerGrid),
    gridOrigin: { value: new T.Vector3(...origin) },
    gridSpacing: { value: new T.Vector3(...spacing) },
    gridCounts: { value: new T.Vector3(...counts) },
  };
  return {
    uniforms,
    dispose() {
      uniforms.streetColor.value.dispose();
      uniforms.streetDirection.value.dispose();
    },
  };
}

export function lightActors(scene, probes, { crossingGrade = false } = {}) {
  const configured = new Map();
  scene.traverse((object) => {
    if (!object.isMesh) return;
    for (const material of [].concat(object.material)) {
      if (!material?.isMeshStandardMaterial || configured.has(material))
        continue;
      const previous = material.onBeforeCompile;
      const oldKey = material.customProgramCacheKey;
      const key = material.customProgramCacheKey();
      configured.set(material, () => {
        material.onBeforeCompile = previous;
        material.customProgramCacheKey = oldKey;
        material.needsUpdate = true;
      });
      material.needsUpdate = true;
      material.customProgramCacheKey = () =>
        key + "|crossing-light-" + crossingGrade;
      material.onBeforeCompile = function (shader, renderer) {
        previous.call(this, shader, renderer);
        Object.assign(shader.uniforms, probes.uniforms);
        shader.fragmentShader =
          `
        uniform vec3 gridOrigin, gridSpacing, gridCounts;
        uniform highp sampler3D streetDirection;
        uniform highp sampler3D streetColor;
      ` +
          shader.fragmentShader.replace(
            "#include <lights_fragment_end>",
            `
        #include <lights_fragment_end>
        vec3 worldPoint = cameraPosition - vViewPosition * mat3(viewMatrix);
        vec3 cell = (worldPoint - gridOrigin) / gridSpacing;
        vec3 uvw = (cell + 0.5) / gridCounts;
        vec4 field = texture(streetDirection, uvw);
        vec4 energy = texture(streetColor, uvw);
        vec3 incoming = field.xyz * 2.0 - 1.0;
        vec3 worldNormal = geometryNormal * mat3(viewMatrix);
        float cosine = max(dot(worldNormal, incoming), 0.0);
        float brightness = field.w * 2.0;
        vec3 tint = energy.rgb / max(dot(energy.rgb, vec3(0.2126,0.7152,0.0722)), 0.015);
        ${
          crossingGrade
            ? `float visibility = smoothstep(0.09,1.1,brightness);
        reflectedLight.directDiffuse *= mix(0.32, 1.0, visibility);
        reflectedLight.directSpecular *= mix(0.48, 1.0, visibility);`
            : ""
        }
        reflectedLight.indirectDiffuse = 0.72 * reflectedLight.indirectDiffuse +
          material.diffuseColor * (energy.a + 0.23 * cosine * brightness * tint);
      `,
          );
      };
    }
  });
  return () => configured.forEach((restore) => restore());
}
