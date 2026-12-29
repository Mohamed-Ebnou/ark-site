import * as THREE from 'three';
import type { Room } from '../home';
import { loadModel, NOISE } from './util';

// The villa: modelled and lit by scripts/villa/build.py, which writes it to /models/villa.glb.
// Its light was worked out once, in Blender: a grey picture holds, for every surface, how much light each group of lamps
// sends there, one tile per group. Here a room's light is one number, so four rooms, a pool and a garden cost no lamps.

export type Spot = Room | 'gate';
type Three = [number, number, number];
interface Info {
  light: { view: number; size: number; tiles: string[]; range: number[] };
  /** Per material: red, green, blue, roughness, metal, pattern, which lamps make it glow, how strongly. */
  palette: number[][];
  zones: Record<Spot, [...Three, ...Three]>;
  spots: Record<Spot, Three>;
  mast: Three;
}

export interface House {
  group: THREE.Group;
  /** How far each room's light is up, 0..1. */
  glow: Record<Room, { value: number }>;
  /** 1 = the roofs are off and the night sky looks into the rooms. */
  open: { value: number };
  time: { value: number };
  roof: THREE.Object3D;
  gate: [THREE.Object3D, THREE.Object3D];
  fan: THREE.Object3D;
  /** Places in the villa's own metres; `group` puts them in the scene. */
  mastTop: THREE.Vector3;
  spots: Record<Spot, THREE.Vector3>;
  zones: Record<Spot, THREE.Box3>;
}

/** The file, once for all scenes that show the villa. */
let file: ReturnType<typeof open> | undefined;
async function open() {
  const gltf = await loadModel('villa');
  const info = gltf.scene.userData as Info;
  const bytes = (await gltf.parser.getDependency('bufferView', info.light.view)) as ArrayBuffer;
  const picture = await createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const light = new THREE.Texture(picture);
  light.format = THREE.RedFormat; // it is grey: one of its colours says it all, and takes a quarter of the memory
  light.flipY = false;
  light.generateMipmaps = false;
  light.minFilter = THREE.LinearFilter;
  light.needsUpdate = true;
  return { parts: gltf.scene, info, light };
}

/** The colours of the lamps, in the order of the tiles. */
const LAMPS = [[1, 0.73, 0.46], [1, 0.7, 0.43], [1, 0.81, 0.58], [1, 0.74, 0.46], [0.05, 0.6, 1]];

// What each material looks like close up, drawn from where it is. p: metres along the surface. Lines fade before they flicker.
const PATTERNS = /* glsl */ `
  float seam(float x, float w) {
    float a = fwidth(x);
    return (1.0 - smoothstep(w, w + a * 1.4, abs(fract(x - 0.5) - 0.5))) * clamp(1.6 - a * 3.2, 0.0, 1.0);
  }
  float fine(vec2 p, float per) { float a = max(fwidth(p.x), fwidth(p.y)) * per; return mix(noise(p * per), 0.5, clamp(a * 1.6 - 0.4, 0.0, 1.0)); }
  vec3 pattern(int kind, vec3 c, vec3 at, vec3 n) {
    vec3 m = abs(n);
    vec2 p = m.y > 0.6 ? at.xz : m.x > m.z ? at.zy : at.xy;
    if (kind == 1) return c * (0.965 + 0.05 * fine(p, 3.0) + 0.02 * fine(p, 40.0));
    if (kind == 2) { // stone slabs
      vec2 q = p / vec2(1.2, 0.8); q.x += step(1.0, mod(q.y, 2.0)) * 0.5;
      float joint = max(seam(q.x, 0.004), seam(q.y, 0.006));
      return c * (0.9 + 0.14 * hash12(floor(q)) + 0.08 * fine(p, 5.0)) * (1.0 - 0.45 * joint);
    }
    if (kind == 3) { // deck boards
      float q = p.y / 0.14;
      return c * (0.72 + 0.42 * hash12(vec2(floor(q), 3.0)) + 0.14 * fine(vec2(p.x * 0.06, p.y), 60.0)) * (1.0 - 0.75 * seam(q, 0.05));
    }
    if (kind == 4) return c * (0.78 + 0.26 * fine(vec2(p.x, p.y * 0.05), 46.0) + 0.16 * fine(vec2(p.x, p.y * 0.1), 9.0)); // wood, upright
    if (kind == 5) { // split stone in uneven courses
      float row = floor(p.y / 0.17), q = p.x / (0.45 + 0.35 * hash12(vec2(row, 1.0))) + hash12(vec2(row, 2.0));
      return c * (0.62 + 0.55 * hash12(vec2(floor(q), row)) + 0.2 * fine(p, 14.0)) * (1.0 - 0.6 * max(seam(p.y / 0.17, 0.05), seam(q, 0.02)));
    }
    if (kind == 6) return c * (0.55 + 0.5 * fine(p, 2.2) + 0.65 * fine(p, 34.0)) * mix(vec3(1.0), vec3(1.25, 1.05, 0.7), fine(p, 0.9));
    if (kind == 7) { // big slabs with grass between them
      vec2 q = vec2((p.x - 2.3) / 1.6, p.y / 1.25);
      float joint = max(seam(q.x, 0.02), seam(q.y, 0.026));
      return mix(c * (0.9 + 0.12 * hash12(floor(q)) + 0.1 * fine(p, 6.0)), vec3(0.05, 0.085, 0.03), 0.8 * joint);
    }
    if (kind == 8) return c * (0.7 + 0.6 * fine(p, 26.0));
    if (kind == 9) return c * (0.45 + 0.75 * fine(p, 9.0) + 0.5 * fine(p, 28.0));
    if (kind == 10) return mix(c, vec3(0.16, 0.2, 0.28), 0.5 * max(seam(at.x / 0.173, 0.03), seam(at.z / 0.173, 0.03)));
    if (kind == 11) { // oak boards
      float q = p.x / 0.19, id = floor(q), along = p.y / 2.1 + hash12(vec2(id, 5.0));
      return c * (0.8 + 0.24 * hash12(vec2(id, floor(along))) + 0.14 * fine(vec2(p.x, p.y * 0.05), 52.0)) * (1.0 - 0.4 * max(seam(q, 0.012), seam(along, 0.002)));
    }
    if (kind == 12) return c * (0.86 + 0.26 * fine(p, 55.0));
    return c;
  }
`;

/** Everything solid: one material for the whole villa, whose corners say which entry of the palette they are. */
function skin(info: Info, light: THREE.Texture, own: Pick<House, 'glow' | 'open'>, roof: boolean) {
  const mat = new THREE.MeshStandardMaterial();
  const n = info.palette.length, { glow, open } = own;
  const uniforms = {
    uLight: { value: light },
    uRange: { value: info.light.range.slice(0, 5) },
    uLamp: { value: LAMPS.map((c) => new THREE.Color(...(c as Three))) },
    uLiving: glow.living, uBedroom: glow.bedroom, uKitchen: glow.kitchen, uOutside: glow.courtyard,
    uOpen: open,
    uColour: { value: info.palette.map((c) => new THREE.Vector4(c[0], c[1], c[2], c[3])) },
    uKind: { value: info.palette.map((c) => new THREE.Vector4(c[4], c[5], c[6], c[7])) },
  };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', /* glsl */ `#include <common>
        attribute vec4 _mat;
        uniform vec4 uColour[${n}], uKind[${n}];
        flat varying vec4 vColour, vKind;
        varying vec2 vLight;
        varying vec3 vAt, vFace;`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
        int id = int(_mat.x + 0.5);
        vColour = uColour[id]; vKind = uKind[id]; vLight = uv; vAt = position * 0.001; vFace = normal;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        ${NOISE}
        ${PATTERNS}
        flat varying vec4 vColour, vKind;
        varying vec2 vLight;
        varying vec3 vAt, vFace;
        uniform sampler2D uLight;
        uniform float uRange[5], uLiving, uBedroom, uKitchen, uOutside, uOpen;
        uniform vec3 uLamp[5];
        // Tile k of the light picture: two across, stored as square roots. A little noise hides the steps of its 8 bits.
        float lit(int k, float grain) {
          float v = texture2D(uLight, (vLight + vec2(k % 2, k / 2)) * vec2(0.5, ${(1 / Math.ceil(info.light.tiles.length / 2)).toFixed(4)})).r;
          v = max(0.0, v + grain);
          return v * v;
        }`)
      .replace('#include <color_fragment>', /* glsl */ `
        ${roof ? 'if (hash12(gl_FragCoord.xy) < uOpen * 1.02 - 0.01) discard;' : ''}
        diffuseColor.rgb = pattern(int(vKind.y + 0.5), vColour.rgb, vAt, vFace);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vColour.w;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vKind.x;')
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        float level[6] = float[6](0.0, uLiving, uBedroom, uKitchen, uOutside, uOutside);
        totalEmissiveRadiance = vColour.rgb * vKind.w * level[int(vKind.z + 0.5)];`)
      .replace('#include <lights_fragment_maps>', /* glsl */ `#include <lights_fragment_maps>
        float grain = (hash12(gl_FragCoord.xy + 0.37) - 0.5) / 150.0;
        float air = ${roof ? 'lit(5, grain)' : 'mix(lit(5, grain), lit(6, grain), uOpen)'};
        #if NUM_HEMI_LIGHTS > 0
          irradiance = hemisphereLights[0].skyColor * air;
        #endif
        vec3 lamps = uLamp[0] * lit(0, grain) * uRange[0] * uLiving + uLamp[1] * lit(1, grain) * uRange[1] * uBedroom
          + uLamp[2] * lit(2, grain) * uRange[2] * uKitchen + (uLamp[3] * lit(3, grain) * uRange[3] + uLamp[4] * lit(4, grain) * uRange[4] * 2.4) * uOutside;
        lamps *= 1.9;
        irradiance += lamps * PI / (1.0 + 0.16 * max(lamps.r, max(lamps.g, lamps.b))); // what stands right under a lamp keeps its colour`);
  };
  mat.customProgramCacheKey = () => `villa ${roof}`;
  return mat;
}

const PLACE = /* glsl */ `
  varying vec3 vAt, vEye;
  #include <fog_pars_vertex>
  void main() {
    vAt = position * 0.001;
    vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz * 0.001;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

/** The pool: lamps under water, moving light on its floor, and the lit rooms lying on it upside down. */
const water = (own: Pick<House, 'glow' | 'time'>) => new THREE.ShaderMaterial({
  fog: true,
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: own.time, uLiving: own.glow.living, uKitchen: own.glow.kitchen, uOutside: own.glow.courtyard },
  vertexShader: PLACE,
  fragmentShader: /* glsl */ `
    uniform float uTime, uLiving, uKitchen, uOutside;
    varying vec3 vAt, vEye;
    #include <common>
    #include <fog_pars_fragment>
    ${NOISE}
    float web(vec2 p) { // the bright net that waves draw on the floor of a pool
      float v = 0.0;
      for (int i = 0; i < 2; i++) {
        vec2 q = p * (2.3 + float(i) * 1.4) + vec2(uTime * 0.16, -uTime * 0.11) * (float(i) * 2.0 - 1.0);
        v += pow(1.0 - abs(noise(q + noise(q * 1.3 + uTime * 0.2) * 1.2) * 2.0 - 1.0), 9.0);
      }
      return v;
    }
    void main() {
      vec3 v = normalize(vAt - vEye);
      vec2 p = vAt.xz, w = vec2(uTime * 0.35, uTime * 0.22);
      float far = clamp(length(fwidth(p)) * 9.0, 0.0, 1.0);
      vec2 slope = vec2(noise(p * 3.1 + w) - noise(p * 3.1 + w + 7.7), noise(p * 3.4 - w + 3.3) - noise(p * 3.4 - w + 11.1)) * mix(0.07, 0.03, far);
      vec3 n = normalize(vec3(slope.x, 1.0, slope.y));
      // Down through the water to its floor, 1.3 m below.
      vec3 d = refract(v, n, 0.75);
      vec3 floorAt = vAt + d * (1.3 / max(0.2, -d.y));
      vec2 inside = min(floorAt.xz - vec2(-7.8, 1.9), vec2(-1.6, 4.9) - floorAt.xz);
      float wall = smoothstep(0.0, -0.05, min(inside.x, inside.y)); // the look ends on a side wall
      float edge = min(min(p.x + 7.8, -1.6 - p.x), min(p.y - 1.9, 4.9 - p.y));
      vec3 lampLit = mix(vec3(0.012, 0.32, 0.5), vec3(0.1, 0.78, 0.98), 0.45 * exp(-max(0.0, edge) * 1.1) + 0.3 * wall);
      vec3 below = mix(vec3(0.004, 0.012, 0.02), lampLit * (0.8 + 0.34 * web(floorAt.xz)), uOutside);
      // Up from its surface: what the ray meets, the overhang, the glass wall or the sky.
      vec3 r = reflect(v, n);
      vec3 up = mix(vec3(0.03, 0.04, 0.065), vec3(0.008, 0.012, 0.025), clamp(r.y * 1.6, 0.0, 1.0));
      if (r.z < 0.0) {
        vec3 brow = vAt + r * ((0.75 - vAt.z) / r.z), glass = vAt + r * ((-1.5 - vAt.z) / r.z);
        if (brow.y > 3.34) { if (brow.y < 3.76 && brow.x < 1.3 && brow.x > -9.15) up = vec3(0.09, 0.1, 0.12); }
        else if (glass.y > 3.31) { if (glass.x < 1.3 && glass.x > -8.6) up = vec3(0.3, 0.13, 0.05) * uOutside; }
        else if (glass.x > -8.6 && glass.x < -0.25) {
          float bay = fract((glass.x + 8.6) / 1.67);
          float bars = smoothstep(0.0, 0.03, min(bay, 1.0 - bay));
          up = mix(vec3(0.95, 0.66, 0.4) * uKitchen, vec3(0.9, 0.55, 0.3) * uLiving, step(-3.9, glass.x)) * (0.45 + 0.5 * noise(glass.xy * vec2(1.7, 1.1))) * bars;
        } else if (glass.x < 1.15 && glass.x > -0.25) up = vec3(0.22, 0.1, 0.04) * uOutside;
      }
      float mirror = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(-v, n)), 4.2);
      gl_FragColor = vec4(mix(below, up, clamp(mirror * 0.85, 0.0, 0.34)), 1.0);
      #include <fog_fragment>
    }`,
});

/** The glass: nearly nothing, but it catches the sky at a slant. */
const glass = () => new THREE.ShaderMaterial({
  fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
  vertexShader: PLACE,
  fragmentShader: /* glsl */ `
    varying vec3 vAt, vEye;
    #include <common>
    #include <fog_pars_fragment>
    void main() {
      vec3 v = normalize(vAt - vEye);
      float mirror = 0.05 + 0.95 * pow(1.0 - abs(v.z), 4.0);
      float streak = smoothstep(0.35, 0.0, abs(fract((vAt.x * 0.8 + vAt.y * 0.55) * 0.42) - 0.5) - 0.12) * 0.03;
      gl_FragColor = vec4(vec3(0.16, 0.2, 0.28) + streak, 0.05 + 0.6 * mirror + streak);
      #include <fog_fragment>
    }`,
});

/** The villa, ready to stand in a scene. `mirrored` for pages that read from right to left. */
export async function buildHouse(mirrored = false): Promise<House> {
  const { parts, info, light } = await (file ??= open());
  const own = {
    glow: { living: { value: 0 }, bedroom: { value: 0 }, kitchen: { value: 0 }, courtyard: { value: 0 } },
    open: { value: 0 },
    time: { value: 0 },
  };
  const walls = skin(info, light, own, false), lid = skin(info, light, own, true);
  const group = new THREE.Group();
  const part = (name: string, mat: THREE.Material, shadow = true) => {
    const from = parts.getObjectByName(name) as THREE.Mesh;
    const mesh = new THREE.Mesh(from.geometry, mat);
    mesh.position.copy(from.position);
    mesh.scale.copy(from.scale);
    mesh.castShadow = mesh.receiveShadow = shadow;
    return mesh;
  };
  const roof = part('roof', lid), fan = part('fan', lid, false);
  const above = new THREE.Group().add(roof, fan);
  const left = part('gate_l', walls), right = part('gate_r', walls);
  const sheets = part('glass', glass(), false);
  sheets.renderOrder = 1;
  group.add(part('base', walls), above, left, right, part('water', water(own), false), sheets);
  if (mirrored) group.scale.x = -1;
  const each = <T, U>(of: Record<Spot, T>, make: (v: T) => U) => Object.fromEntries(Object.entries(of).map(([k, v]) => [k, make(v as T)])) as Record<Spot, U>;
  return {
    group, ...own, roof: above, fan, gate: [left, right],
    mastTop: new THREE.Vector3(...info.mast),
    spots: each(info.spots, (p) => new THREE.Vector3(...p)),
    zones: each(info.zones, ([a, b, c, d, e, f]) => new THREE.Box3(new THREE.Vector3(a, b, c), new THREE.Vector3(d, e, f))),
  };
}
