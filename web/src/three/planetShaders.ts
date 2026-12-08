import * as THREE from 'three';

/**
 * Shaders for the Galaxy's worlds.
 *
 * A world is drawn from its category's colour and a seed, with no textures:
 * noise paints either the bands of a gas giant, the continents of a rocky
 * world or the marbling of an icy one. All are lit from the sun at the
 * centre of the scene, so each has a day side and a night side, and a rim of
 * atmosphere that catches the light. The seed comes from the item, so a
 * world looks the same every time you come back to it.
 */

const NOISE = /* glsl */ `
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z);
  }
  uniform float uOctaves;
  float fbm(vec3 p) {
    float total = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      if (float(i) >= uOctaves) break;
      total += noise(p) * amplitude;
      p *= 2.03;
      amplitude *= 0.5;
    }
    return total;
  }
`;

const SPHERE_VERTEX = /* glsl */ `
  varying vec3 vObject;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  void main() {
    // The mesh is a sphere, so the direction from its centre is its normal —
    // exact at any level of detail, with no faceting.
    vObject = normalize(position);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormalW = normalize(mat3(modelMatrix) * vObject);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const PLANET_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vObject;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  uniform vec3 uColor;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  uniform vec3 uRim;
  uniform vec3 uLightDir;
  uniform float uSeed;
  uniform float uType;
  uniform float uTime;
  uniform float uGlow;
  uniform float uAmbient;
  ${NOISE}

  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(cameraPosition - vWorld);
    vec3 p = vObject * 2.0 + vec3(uSeed * 13.7, uSeed * 7.3, uSeed * 3.1);
    vec3 albedo;
    float gloss = 0.25;

    if (uType < 0.5) {
      // Gas giant: bands around the axis, pulled about by turbulence, with a storm or two.
      float warp = fbm(p * 1.4 + vec3(uTime * 0.015, 0.0, 0.0));
      float bands = sin(vObject.y * (7.0 + uSeed * 5.0) + warp * 3.2 + uSeed * 6.283) * 0.5 + 0.5;
      albedo = mix(uColor, uColorB, smoothstep(0.2, 0.8, bands));
      float storm = fbm(p * 3.6 + vec3(0.0, 0.0, uTime * 0.01));
      albedo = mix(albedo, uColorC, smoothstep(0.58, 0.78, storm) * 0.55);
    } else if (uType < 1.5) {
      // Rocky: seas and land, a little relief, and ice at the poles.
      float land = fbm(p * 1.5);
      float coast = smoothstep(0.44, 0.52, land);
      vec3 ground = mix(uColor, uColorB, smoothstep(0.3, 0.75, fbm(p * 4.5)));
      albedo = mix(uColorC, ground, coast);
      gloss = mix(0.7, 0.12, coast);
      float cap = smoothstep(0.74, 0.86, abs(vObject.y) + (fbm(p * 3.0) - 0.5) * 0.25);
      albedo = mix(albedo, vec3(0.94, 0.96, 1.0), cap * 0.85);
    } else {
      // Icy: marbled, folded back on itself.
      float fold = fbm(p * 1.8 + fbm(p * 1.8 + 3.0) * 2.2);
      albedo = mix(uColorC, uColor, smoothstep(0.22, 0.62, fold));
      albedo = mix(albedo, uColorB, smoothstep(0.6, 0.85, fold));
      gloss = 0.55;
    }

    // A soft terminator rather than a hard one: thick air scatters the light round.
    float ndl = dot(n, uLightDir);
    float day = smoothstep(-0.2, 0.65, ndl);
    vec3 lit = albedo * (uAmbient + (1.05 - uAmbient) * day);
    // The night side keeps a breath of its own colour, so a world is still
    // recognisably its category when seen from behind.
    lit += uColor * 0.07 * (1.0 - day);

    vec3 halfway = normalize(uLightDir + v);
    lit += vec3(pow(max(dot(n, halfway), 0.0), 48.0) * gloss * day);

    // Atmosphere: brightest where you look through the most of it.
    float fresnel = pow(1.0 - max(dot(n, v), 0.0), 2.6);
    lit += uRim * fresnel * (0.5 + uGlow) * (0.3 + 0.7 * day);

    gl_FragColor = vec4(lit, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/** The glow outside the surface: the back of a larger sphere, fading outward. */
const ATMOSPHERE_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vObject;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  uniform vec3 uRim;
  uniform vec3 uLightDir;
  uniform float uGlow;
  uniform float uInner;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(cameraPosition - vWorld);
    // On the back faces this runs from 0 at the outer edge up to the
    // planet's own limb, where the glow is strongest.
    float depth = clamp(-dot(n, v) / uInner, 0.0, 1.0);
    float glow = pow(depth, 2.4);
    float day = smoothstep(-0.55, 0.5, dot(n, uLightDir));
    float alpha = glow * (0.28 + 0.72 * day) * (0.55 + uGlow);
    gl_FragColor = vec4(uRim, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const SUN_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vObject;
  varying vec3 vNormalW;
  varying vec3 vWorld;
  uniform float uTime;
  uniform float uGain;
  ${NOISE}
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(cameraPosition - vWorld);
    // Granulation: two layers of slow churn.
    float churn = fbm(vObject * 3.0 + vec3(0.0, uTime * 0.06, 0.0));
    float fine = fbm(vObject * 9.0 - vec3(uTime * 0.09, 0.0, 0.0));
    vec3 color = mix(vec3(1.0, 0.52, 0.16), vec3(1.0, 0.86, 0.5), smoothstep(0.25, 0.7, churn));
    color = mix(color, vec3(1.0, 0.97, 0.85), smoothstep(0.5, 0.8, fine) * 0.6);
    // Brighter toward the middle, as a star is.
    float limb = pow(max(dot(n, v), 0.0), 0.45);
    gl_FragColor = vec4(color * (0.75 + 0.75 * limb) * uGain, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const RING_VERTEX = /* glsl */ `
  varying vec2 vPlane;
  void main() {
    vPlane = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** A band of dust: fine concentric lines, fading at both edges. */
const RING_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vPlane;
  uniform vec3 uColor;
  uniform float uInner;
  uniform float uOuter;
  uniform float uOpacity;
  void main() {
    float r = length(vPlane);
    float t = (r - uInner) / (uOuter - uInner);
    float edge = smoothstep(0.0, 0.18, t) * (1.0 - smoothstep(0.82, 1.0, t));
    float lines = 0.55 + 0.45 * sin(t * 46.0) * sin(t * 17.0 + 1.3);
    float alpha = edge * lines * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export type PlanetKind = 'gas' | 'rocky' | 'icy';
const KIND_INDEX: Record<PlanetKind, number> = { gas: 0, rocky: 1, icy: 2 };

/** A stable 0..1 from a string, so the same item is always the same world. */
export function seedFrom(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function kindFor(seed: number): PlanetKind {
  return seed < 0.4 ? 'gas' : seed < 0.75 ? 'rocky' : 'icy';
}

/**
 * Three colours for a world, all taken from its category's own colour: the
 * colour itself, a lighter neighbour, and a deep one for seas, storms and
 * shadowed marbling. The hue stays recognisably the category's.
 */
export function paletteFor(base: THREE.Color, kind: PlanetKind, seed: number) {
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  const turn = (seed - 0.5) * 0.1;
  const light = new THREE.Color().setHSL((hsl.h + 0.06 + turn + 1) % 1, Math.min(1, hsl.s * 0.85), Math.min(0.82, hsl.l + 0.2));
  const deep =
    kind === 'rocky'
      ? new THREE.Color().setHSL((hsl.h + 0.58) % 1, Math.min(1, hsl.s * 0.9 + 0.1), 0.2)
      : new THREE.Color().setHSL((hsl.h - 0.07 + turn + 1) % 1, Math.min(1, hsl.s + 0.1), Math.max(0.12, hsl.l - 0.3));
  const rim = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 0.7), Math.min(0.88, hsl.l + 0.28));
  return { base: base.clone(), light, deep, rim };
}

export interface PlanetUniforms {
  [key: string]: THREE.IUniform;
  uTime: { value: number };
  uGlow: { value: number };
  uRim: { value: THREE.Color };
}

export function planetUniforms(options: {
  color: THREE.Color;
  seed: number;
  lightDir: THREE.Vector3;
  octaves: number;
  ambient: number;
}): PlanetUniforms {
  const kind = kindFor(options.seed);
  const palette = paletteFor(options.color, kind, options.seed);
  return {
    uColor: { value: palette.base },
    uColorB: { value: palette.light },
    uColorC: { value: palette.deep },
    uRim: { value: palette.rim },
    uLightDir: { value: options.lightDir },
    uSeed: { value: options.seed },
    uType: { value: KIND_INDEX[kind] },
    uTime: { value: 0 },
    uGlow: { value: 0 },
    uAmbient: { value: options.ambient },
    uOctaves: { value: options.octaves },
  };
}

export const planetShader = { vertexShader: SPHERE_VERTEX, fragmentShader: PLANET_FRAGMENT };
export const atmosphereShader = { vertexShader: SPHERE_VERTEX, fragmentShader: ATMOSPHERE_FRAGMENT };
export const sunShader = { vertexShader: SPHERE_VERTEX, fragmentShader: SUN_FRAGMENT };
export const ringShader = { vertexShader: RING_VERTEX, fragmentShader: RING_FRAGMENT };
