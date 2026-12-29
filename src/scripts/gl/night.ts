import * as THREE from 'three';
import { approach, breath, clamp01, NOISE } from './util';
import type { Chapter, SceneCtx } from './types';
import { state, bus, ROOMS, type Room } from '../home';
import { buildHouse, type Spot } from './house';

/** The villa at night: under a clear sky, its lights coming on one after the other (the first screen, `front`), under clouds
    (04, `cloud`), or seen from above with its roof off (05, `cutaway`). */
export async function create(ctx: SceneCtx): Promise<Chapter> {
  const touch = matchMedia('(hover: none)').matches;
  ctx.renderer.shadowMap.enabled = true;
  // Phones get the plain kind of shadow. The soft kind asks the graphics chip to compare depths by itself, which old iPhones
  // and Apple's simulator can't do: there the whole area under the moon turned dark.
  ctx.renderer.shadowMap.type = touch ? THREE.BasicShadowMap : THREE.PCFShadowMap;

  const side = ctx.rtl ? -1 : 1; // the whole picture is mirrored where one reads from right to left
  const scene = new THREE.Scene();
  const fog = (scene.fog = new THREE.FogExp2(0x04060b, 0.013));
  scene.add(new THREE.HemisphereLight(0x8fa0c4, 0x1e1710, 0.55));
  // Moonlight rakes in from the front, over the visitor's shoulder, so the white blocks read; the moon itself
  // is drawn in the sky behind the house, where the eye expects it.
  const moonDir = new THREE.Vector3(-0.42 * side, 0.5, -0.76).normalize();
  const moon = new THREE.DirectionalLight(0xc9d7f2, 1.1);
  moon.position.set(-22 * side, 30, 18);
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(touch ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 90 });
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.03;
  moon.shadow.radius = 3;
  // The villa stands still: the shadow map is redrawn only while the gate swings or the roof lifts off.
  moon.shadow.autoUpdate = false;
  let shadowKey = '';
  scene.add(moon, moon.target);
  const rim = new THREE.DirectionalLight(0x7f95c4, 0.5); // the moon's glow catching the far edges
  rim.position.copy(moonDir).multiplyScalar(40);
  scene.add(rim);
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 500);

  // Sand that rises into dunes away from the house.
  const groundGeo = new THREE.PlaneGeometry(320, 320, 160, 160);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(gp.count * 3);
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), r = Math.hypot(x, z);
    const dune = Math.max(0, Math.min(1, (r - 22) / 60));
    gp.setY(i, dune * (4.5 * Math.sin(x * 0.045 + Math.sin(z * 0.03) * 2) + 2.2 * Math.sin(z * 0.08 + x * 0.02) + 3) - 0.02);
    const v = 0.9 + 0.1 * Math.sin(x * 0.7 + z * 0.3) * Math.sin(z * 0.5);
    colors.set([0.34 * v, 0.28 * v, 0.21 * v], i * 3);
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true;
  scene.add(ground);

  await breath();
  const house = await buildHouse(ctx.rtl);
  scene.add(house.group);

  // Sky: stars, the moon, and clouds over them. uCloud 1 = overcast, 0 = clear.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(400, 48, 24),
    new THREE.ShaderMaterial({
      uniforms: { uCloud: { value: 1 }, uTime: { value: 0 }, uMoon: { value: moonDir } },
      vertexShader: /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uCloud, uTime;
        uniform vec3 uMoon;
        varying vec3 vDir;
        ${NOISE}
        void main() {
          vec3 d = normalize(vDir);
          float h = max(d.y, 0.0);
          vec3 col = mix(vec3(0.05, 0.06, 0.09), vec3(0.008, 0.01, 0.02), pow(h, 0.45));
          vec2 sp = vec2(atan(d.z, d.x), asin(clamp(d.y, -1.0, 1.0))) * 90.0;
          vec2 cell = floor(sp);
          float s = hash12(cell);
          float dist = length(fract(sp) - vec2(hash12(cell + 7.1), hash12(cell + 3.3)));
          float star = step(0.972, s) * smoothstep(0.11, 0.0, dist) * (0.55 + 0.45 * sin(uTime * 1.7 + s * 61.0));
          star += step(0.995, s) * smoothstep(0.2, 0.0, dist) * 1.8;
          vec3 bandN = normalize(vec3(0.3, 0.2, 0.93));
          float band = exp(-pow(dot(d, bandN), 2.0) * 10.0) * fbm(sp * 0.035) * 0.08;
          float m = dot(d, uMoon);
          vec3 moonCol = vec3(1.0, 0.97, 0.9) * smoothstep(0.9993, 0.9996, m) * 3.0 + vec3(0.35, 0.42, 0.6) * pow(max(m, 0.0), 180.0) * 0.6;
          vec3 night = col + vec3(0.9, 0.93, 1.0) * star * smoothstep(0.02, 0.15, d.y) + vec3(0.5, 0.55, 0.7) * band * h;
          // Clouds: drift overhead, fade before the horizon (no streaks), lit on the moon side.
          vec2 uv = d.xz / (d.y + 0.25) * 1.6 + vec2(uTime * 0.012, 0.0);
          float n = fbm(uv);
          float cover = smoothstep(0.42, 0.66, n + 0.16) * uCloud * smoothstep(0.03, 0.22, d.y);
          vec3 cloud = mix(vec3(0.07, 0.08, 0.1), vec3(0.24, 0.27, 0.34), n) + vec3(0.25, 0.3, 0.42) * pow(max(m, 0.0), 12.0) * 0.5;
          vec3 skyCol = night * (1.0 - 0.8 * uCloud) + moonCol * (1.0 - cover);
          gl_FragColor = vec4(mix(skyCol, cloud, cover), 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  scene.add(sky);

  // Threads from the mast up into the cloud, over the villa and clear of the words. A blue pulse travels them on each round trip.
  const threadMat = new THREE.ShaderMaterial({
    uniforms: { uPulse: { value: -1 }, uAlive: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uAlive;
      attribute float aT;
      varying float vT;
      void main() {
        vT = aT;
        vec3 p = position;
        p.y -= (1.0 - uAlive) * aT * aT * 60.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uPulse, uAlive;
      varying float vT;
      void main() {
        float pulse = uPulse < 0.0 ? 0.0 : exp(-pow((vT - uPulse) * 9.0, 2.0));
        vec3 col = mix(vec3(0.42, 0.55, 0.75), vec3(0.16, 0.59, 1.0), pulse);
        gl_FragColor = vec4(col * (0.9 + 2.4 * pulse), (0.5 + pulse) * uAlive * (1.0 - vT * 0.5));
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const threads = new THREE.Group();
  const top = house.mastTop.clone().setX(house.mastTop.x * side);
  [[-8, 95, -125], [24, 105, -140], [62, 95, -125]].map(([x, y, z]) => [x * side, y, z]).forEach(([x, y, z]) => {
    const pts: number[] = [], ts: number[] = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      pts.push(top.x + (x - top.x) * t, top.y + (y - top.y) * t - Math.sin(t * Math.PI) * 6, top.z + (z - top.z) * t);
      ts.push(t);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(ts, 1));
    threads.add(new THREE.Line(g, threadMat));
  });
  scene.add(threads);

  let trip = { at: -1, dur: 1 };
  let now = 0;
  bus.addEventListener('cloud-trip', (e) => (trip = { at: now, dur: (e as CustomEvent<number>).detail / 1000 }));

  let cloud = 1, alive = 1, home = 0, fanSpeed = 0, gate = 0, open = 0, wait = 0;
  const [left, right] = house.gate;
  const ray = new THREE.Raycaster();

  // The villa fills whatever part of the screen the words leave free: these points of it must all fit in there.
  const outline = [[-10.5, 0, 8], [10.5, 0, 8], [10.5, 1.9, -8.2], [-10.5, 2, -8.2], [8.7, 7.2, 1.1], [8.7, 7.2, -6.9], [1.3, 7.2, -6.9], [-8.95, 4.2, -7]]
    .map(([x, y, z]) => new THREE.Vector3(x * side, y, z));
  /** How far words reach into the screen, from the side where reading starts. It differs from language to language. */
  const reach = (selector: string, W: number) => Math.max(...[...document.querySelectorAll(selector)].map((el) => {
    const text = document.createRange();
    text.selectNodeContents(el);
    const box = text.getBoundingClientRect();
    return ctx.rtl ? W - box.left : box.right;
  }));
  const target = new THREE.Vector3(), eye = new THREE.Vector3(), probe = new THREE.PerspectiveCamera();
  const views = new Map<string, { far: number; x: number; y: number }>(); // worked out once per screen
  /** Where to stand, looking along `from`, for the villa to fill a part of the screen: how far, and how far to slide the picture. */
  const fit = (key: string, f: { W: number; H: number; aspect: number }, from: THREE.Vector3, fov: number, area: () => [number, number, number, number]) => {
    const name = `${key} ${f.W}x${f.H}`;
    if (!views.has(name)) {
      const [x0, y0, x1, y1] = area();
      let far = 40, x = 0, y = 0;
      probe.fov = fov;
      probe.aspect = f.aspect;
      probe.updateProjectionMatrix();
      for (let i = 0; i < 6; i++) {
        probe.position.copy(from).multiplyScalar(far).add(target);
        probe.lookAt(target);
        probe.updateMatrixWorld();
        const seen = outline.map((p) => p.clone().project(probe));
        const xs = seen.map((p) => (p.x * f.W) / 2), ys = seen.map((p) => (-p.y * f.H) / 2);
        const [l, r, t, b] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
        far *= Math.max((r - l) / (x1 - x0), (b - t) / (y1 - y0));
        x = (x0 + x1 - f.W - l - r) / 2;
        y = (y0 + y1 - f.H - t - b) / 2;
      }
      views.set(name, { far, x, y });
    }
    return views.get(name)!;
  };

  const ch: Chapter = {
    scene,
    camera,
    glyph: 0,
    fall: 0,
    anchors: (['living', 'bedroom', 'kitchen', 'courtyard', 'gate'] as Spot[]).map((k) => house.spots[k].clone().setX(house.spots[k].x * side)),
    anchorAlpha: 0,
    update(f) {
      now = f.time;
      const dt = f.dt;
      // On the first screen the villa is for looking at: it keeps to itself, whatever the buttons further down have set.
      const front = f.mode === 'front';
      home = front ? home + dt : 0;
      if (front && home <= dt) cloud = 0;
      cloud = approach(cloud, state.cloud && !front ? 1 : 0, dt, 1.1);
      alive = approach(alive, state.cloud ? 1 : 0, dt, 2.2);
      const sm = (sky.material as THREE.ShaderMaterial).uniforms;
      sm.uCloud.value = cloud;
      sm.uTime.value = f.time;
      threadMat.uniforms.uAlive.value = alive;
      const k = trip.at < 0 ? -1 : (f.time - trip.at) / trip.dur;
      threadMat.uniforms.uPulse.value = k < 0 || k > 1 ? -1 : k < 0.5 ? k * 2 : 2 - k * 2;

      ROOMS.forEach((r, i) => {
        const on = front ? ctx.reduced || home > 0.9 + i * 0.75 : state.lights[r];
        house.glow[r].value = approach(house.glow[r].value, on ? 1 : 0, dt, front ? 3 : 6);
      });
      house.time.value = f.time;
      fanSpeed = approach(fanSpeed, state.ac ? 11 : 0, dt, 1.5);
      house.fan.rotation.z += fanSpeed * dt;
      gate = approach(gate, state.gate && !front ? 1.45 : 0, dt, 2.2);
      left.rotation.y = gate;
      right.rotation.y = -gate;

      // Control: once the chapter has settled the roof lifts off, and the rooms can be seen and tapped.
      const cutaway = f.mode === 'cutaway';
      wait = cutaway ? wait + dt : 0;
      open = !cutaway ? 0 : ctx.reduced ? 1 : wait < 0.5 ? open : Math.min(1, open + dt / 1.5);
      const lifted = open * open * (3 - 2 * open);
      house.roof.position.y = lifted * 5;
      house.open.value = clamp01((open - 0.25) / 0.6);
      house.roof.visible = open < 0.9;
      ch.anchorAlpha = cutaway && open >= 1 ? 1 : 0;
      const key = `${Math.min(1, open * 1.2).toFixed(2)}|${gate.toFixed(3)}`;
      if (key !== shadowKey) {
        shadowKey = key;
        house.roof.traverse((o) => (o.castShadow = open < 0.5));
        moon.shadow.needsUpdate = true;
      }
      threads.visible = !cutaway && !front;

      const wide = f.W >= 900, sway = Math.sin(f.time * 0.07);
      // On a phone the words rest on the lower edge of the screen (site.css, .pinned), and the villa stands above them.
      const rest = f.H - (front ? 56 : 16) - (f.el.querySelector<HTMLElement>(front ? '.wrap' : '.pinned')?.offsetHeight ?? f.H * 0.45);
      ch.words = wide ? undefined : 1 - rest / f.H - 0.06;
      let view;
      if (cutaway) {
        camera.fov = 26;
        target.set(0, 1.5, -0.5);
        eye.set((wide ? -0.5 : -0.3) * side, wide ? 0.92 : 1.05, 0.86).normalize();
        view = fit('above', f, eye, 26, () => {
          // Beside the words; above them on a phone.
          if (!wide) return [12, 74, f.W - 12, rest - 8];
          const x = reach('#control .w, #control .pinned > :not(h2)', f.W) + 40;
          return ctx.rtl ? [44, 84, f.W - x, f.H - 28] : [x, 84, f.W - 44, f.H - 28];
        });
        eye.x += sway * 0.02 + f.pointer.x * 0.03;
        eye.y += f.pointer.y * 0.02 - (1 - lifted) * 0.25;
      } else {
        camera.fov = 30;
        target.set(0, 2.4, 0);
        eye.set(-0.34 * side, 0.2, 1).normalize();
        view = fit(f.mode ?? 'cloud', f, eye, 30, () => {
          if (!wide) return [12, 0.2 * f.H, f.W - 12, rest - 8];
          const x = Math.max(0.4 * f.W, reach(`#${f.el.id} :is(.body, .lede)`, f.W) + 16); // its low wall may pass under the headline
          return ctx.rtl ? [0.02 * f.W, 0.36 * f.H, f.W - x, 0.9 * f.H] : [x, 0.36 * f.H, 0.98 * f.W, 0.9 * f.H];
        });
        eye.x += sway * 0.03;
      }
      fog.density = 0.43 / view.far; // a phone stands further back: the air stays as clear
      camera.aspect = f.aspect;
      camera.position.copy(eye).multiplyScalar(view.far * (cutaway ? 1 + (1 - lifted) * 0.12 : 1)).add(target);
      camera.lookAt(target);
      camera.setViewOffset(f.W, f.H, -view.x, -view.y, f.W, f.H);
    },
    /** A tap on the villa: whichever room, or the gate, the finger meets first. */
    pick(ndc) {
      if (open < 1) return false;
      ray.setFromCamera(ndc, camera);
      ray.ray.applyMatrix4(house.group.matrixWorld.clone().invert());
      const at = new THREE.Vector3();
      const met = (Object.keys(house.zones) as Spot[])
        .filter((k) => ray.ray.intersectBox(house.zones[k], at))
        .map((k) => [k, ray.ray.intersectBox(house.zones[k], at)!.distanceTo(ray.ray.origin)] as const)
        .sort((a, b) => a[1] - b[1])[0];
      if (!met) return false;
      bus.dispatchEvent(new CustomEvent('tap', { detail: met[0] }));
      return true;
    },
  };
  return ch;
}
