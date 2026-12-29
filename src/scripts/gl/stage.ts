import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildGlyphs, cellMaterial, baseMaterial, transitionMaterial, fullscreen } from './glyphs';
import { approach, breath, clamp01, smooth } from './util';
import type { Chapter, SceneCtx } from './types';
import { tint } from '../tint';

type Factory = (ctx: SceneCtx) => Chapter | Promise<Chapter>;
const SCENES: Record<string, () => Promise<{ create: Factory }>> = {
  rented: () => import('./rented'),
  device: () => import('./device'),
  night: () => import('./night'),
  places: () => import('./places'),
  network: () => import('./network'),
  dawn: () => import('./dawn'),
};

/** The single WebGL stage behind the page. Returns a handle to stop it. */
export async function startStage() {
  const root = document.documentElement;
  const canvas = document.getElementById('stage') as HTMLCanvasElement;
  const markers = [...document.querySelectorAll<HTMLElement>('.marker')];
  const rtl = root.dir === 'rtl';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Scenes without a background leave alpha 0: real 3D then blends onto the page's paper by coverage.
  renderer.setClearColor(0x000000, 0);
  // Asking whether each shader is sound makes the page wait for the graphics chip: only while developing.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const font = getComputedStyle(root).getPropertyValue(rtl ? '--sans' : '--mono').trim();
  const word = root.dataset.glyphs ?? 'sovereignty';
  await document.fonts.load(`500 34px ${font}`, word).catch(() => {});
  const glyphs = buildGlyphs(word, font, rtl);

  const half = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  // Real 3D keeps its light above 1 (half float) and gets mip levels, which the base pass reads as bloom.
  const sceneRT = new THREE.WebGLRenderTarget(1, 1, {
    type: half ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter,
  });
  const cellRT = new THREE.WebGLRenderTarget(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const cellMat = cellMaterial(glyphs);
  // The base (paper, letters, image) goes to a mip-mapped target; the glass pass reads it sharp or blurred.
  // Scenes drawn in letters are only ever read a few times per character cell, so they render small.
  const loRT = new THREE.WebGLRenderTarget(1, 1, { type: half ? THREE.HalfFloatType : THREE.UnsignedByteType });
  const baseRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  baseRT.texture.colorSpace = THREE.SRGBColorSpace; // display colours in 8 bits, without banding in the darks
  const baseMat = baseMaterial(glyphs);
  const glassMat = transitionMaterial();
  const cellQuad = fullscreen(cellMat);
  const baseQuad = fullscreen(baseMat);
  const glassQuad = fullscreen(glassMat);
  glassMat.uniforms.tBase.value = baseRT.texture;
  const quadCam = new THREE.OrthographicCamera();
  const ctx: SceneCtx = { renderer, env, glyphs, rtl, reduced };

  // Scenes load as you approach them, then stay.
  const made = new Map<string, Chapter>();
  const loading = new Set<string>();
  const get = (name: string) => {
    if (!made.has(name) && !loading.has(name) && SCENES[name]) {
      loading.add(name);
      SCENES[name]()
        .then(async (m) => {
          const ch = await m.create(ctx);
          await breath();
          // The shaders are prepared in the background. Left to the scene's first frame, they would hold up the page.
          renderer.setRenderTarget(loRT); // what they are made for: a scene is never drawn straight to the screen
          const ready = renderer.compileAsync(ch.scene, ch.camera);
          renderer.setRenderTarget(null);
          await ready;
          made.set(name, ch);
        })
        .catch((err) => console.warn(`scene ${name} failed`, err));
    }
    return made.get(name);
  };

  // Sizes. `scale` drops on slow devices and recovers on fast ones.
  const dpr = Math.min(devicePixelRatio || 1, touch ? 2.5 : 2); // sharp letters on retina; `scale` still backs off on slow devices
  let scale = 1;
  let W = 1, H = 1, pr = 1;
  const sections = [...document.querySelectorAll<HTMLElement>('main > .chapter')];
  let spans: { el: HTMLElement; top: number; h: number }[] = [];
  const steps = [...document.querySelectorAll<HTMLElement>('main > .chapter > .wrap .step')];
  const standing = [...document.querySelectorAll<HTMLElement>('main > .hero > .wrap, main > .chapter .pinned')]; // the words below a house
  const list = document.querySelector<HTMLElement>('[data-receipt] .receipt');
  let blocks: { el: HTMLElement; top: number; bottom: number; falls: number }[] = []; // the words of each step; the receipt falls away
  const measure = () => {
    spans = sections.map((el) => {
      const r = el.getBoundingClientRect();
      return { el, top: r.top + scrollY, h: r.height };
    });
    blocks = steps.map((el) => ({
      el, top: el.firstElementChild!.getBoundingClientRect().top + scrollY, bottom: el.lastElementChild!.getBoundingClientRect().bottom + scrollY,
      falls: el.contains(list) ? list!.offsetHeight : 0,
    }));
  };
  // Glass on buttons, the header and headlines is drawn by the page (CSS), so it moves with the page.
  // The stage keeps only the transition between chapters (a pixelate, after gl-transitions).

  const resize = () => {
    W = innerWidth;
    H = innerHeight;
    pr = dpr * scale;
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    const bw = Math.max(1, Math.floor(W * pr)), bh = Math.max(1, Math.floor(H * pr));
    // The real 3D image is soft by nature (night, fog, shadows): it renders at a capped size and is
    // smoothed by multisampling, which costs far less than full retina resolution.
    const sr = Math.min(pr, 2);
    sceneRT.setSize(Math.max(1, Math.floor(W * sr)), Math.max(1, Math.floor(H * sr)));
    // Small, dense letters: about 1.8 times as many as before, so shapes read in finer detail.
    const cols = Math.floor(W / (rtl ? 5.5 : 4.5)), rows = Math.floor(H / (rtl ? 9.5 : 8));
    cellRT.setSize(cols, rows);
    loRT.setSize(cols * 4, rows * 6); // one texel per tap of the cell pass
    cellMat.uniforms.uCells.value.set(cols, rows);
    baseMat.uniforms.uCells.value.set(cols, rows);
    baseRT.setSize(bw, bh);
    for (const m of [baseMat, glassMat]) {
      m.uniforms.uRes.value.set(bw, bh);
      m.uniforms.uPx.value = pr;
    }
    baseMat.uniforms.uScrim.value.set(rtl ? -1 : 1, W < 900 ? 1 : 0); // matches the page's 899px breakpoint
    // Safari on an iPhone cuts the picture off at its own bars and shows the page's plain colour there (site.css, .under).
    baseMat.uniforms.uEdge.value = root.classList.contains('under') ? 110 * pr : 0.01;
    measure();
  };
  resize();
  const ro = new ResizeObserver(() => measure());
  ro.observe(document.body);
  addEventListener('resize', resize);

  // The light on the glass leans toward the pointer.
  const light = { x: 0, y: 0, tx: 0, ty: 0 };
  const pointer = { x: -1e4, y: -1e4, on: 0, at: 0 }; // stirs and lights the letters; fades when it rests
  const onPointer = (e: PointerEvent) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.at = performance.now();
    light.tx = (e.clientX / W) * 2 - 1;
    light.ty = 1 - (e.clientY / H) * 2;
  };
  addEventListener('pointermove', onPointer, { passive: true });

  // Day and night. The story sets it by chapter (data-sky="night"); the theme button pins it to night.
  // It is always one or the other: the change plays by the clock once a chapter crosses mid-screen. Tied to the
  // scroll instead, a page left resting on a seam would stay half-way, where no ink colour can be read.
  const canMix = CSS.supports('color', 'color-mix(in srgb, red, blue)');
  const skyOf = (i: number) => (spans[i]?.el.dataset.sky === 'night' ? 1 : 0);
  let sky = -1; // what the story asks for: 0 day, 1 night, -1 not known yet
  let night = root.dataset.theme === 'dark' || !canMix ? 1 : 0, shownNight = -1, skip = false;

  // A tap on the 3D itself: the scene decides what was hit.
  let active: Chapter | undefined;
  const onClick = (e: MouseEvent) => {
    if (!active?.pick || (e.target as Element).closest('a, button, input, label, summary, .bar')) return;
    active.pick(new THREE.Vector2((e.clientX / W) * 2 - 1, -(e.clientY / H) * 2 + 1));
  };
  addEventListener('click', onClick);

  const hide = (m: HTMLElement) => { m.style.opacity = '0'; m.style.visibility = 'hidden'; }; // hidden, a dot can't be tapped or reached
  const showMarkers = (ch: Chapter | undefined, alpha: number, el?: HTMLElement) => {
    let k = 0;
    // On phones the words scroll up through the picture: a label waits until they have passed it, and a dot of Control
    // shows only above them.
    const small = alpha > 0 && W < 900;
    const words = small ? el?.querySelector('.head .body')?.getBoundingClientRect().bottom ?? -1 : -1;
    const below = small ? el?.querySelector('.pinned')?.getBoundingClientRect().top ?? H : H;
    markers.forEach((m) => {
      const i = el?.contains(m) ? k++ : -1; // anchor i drives the i-th marker of the chapter's own section
      const a = i >= 0 ? ch?.anchors?.[i] : undefined;
      if (!a || !ch || alpha <= 0) return hide(m);
      const v = a.clone().project(ch.camera);
      if (!Number.isFinite(v.x) || !Number.isFinite(v.y)) return hide(m);
      // Keep every label whole on screen: a name near the edge slides in rather than being cut off.
      const half = m.classList.contains('device-tag') ? m.offsetWidth / 2 : 14;
      const x = Math.min(W - half - 8, Math.max(half + 8, ((v.x + 1) / 2) * W));
      const y = ((1 - v.y) / 2) * H;
      if (y - 20 <= words || y + 20 >= below) return hide(m);
      m.style.transform = `translate(${x}px, ${y}px)`;
      m.style.opacity = String(alpha);
      m.style.visibility = 'visible';
    });
  };

  let raf = 0, last = performance.now(), time = 0;
  let spent = 0, weighed = 0, slow = 0; // seconds since the resolution was last looked at
  let before = 1, quickest = 1; // the last wait between two frames; the shortest this browser has ever kept up twice in a row
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const took = (now - last) / 1000, prior = before, dt = Math.min(0.05, took);
    last = now;
    if (root.classList.contains('in-menu')) return; // the menu of a phone covers it
    before = took;
    quickest = Math.min(quickest, Math.max(took, prior));
    if (!reduced) time += dt;

    const center = scrollY + H / 2;
    const span = spans.find((s) => center >= s.top && center < s.top + s.h);
    const name = span?.el.dataset.scene;
    if (span) {
      const next = spans[spans.indexOf(span) + 1]?.el.dataset.scene;
      if (next) get(next);
    }
    const ch = name ? get(name) : undefined;
    active = ch;

    // Where we are in the chapter, and how close to its seams.
    const edge = 0.3 * H;
    let p = 0, fade = 0, seamK = 0, landed = false;
    if (span) {
      const i = spans.indexOf(span);
      p = clamp01((center - span.top) / span.h);
      const fadeIn = i === 0 ? 1 : smooth(0, edge, center - span.top);
      const fadeOut = i === spans.length - 1 ? 1 : smooth(0, edge, span.top + span.h - center);
      fade = Math.min(fadeIn, fadeOut);
      seamK = 1 - fade;
      // Right at the seam the sky stays as it was, so a resting thumb can't make it flicker.
      const was = sky;
      if (sky < 0 || seamK < 0.95) sky = skyOf(i);
      // Landing in the middle of a chapter (a reload, a jump) skips the dusk: its picture is already up.
      landed = sky !== was && fade > 0.6;
    } else sky = 0;
    const wanted = root.dataset.theme === 'dark' || !canMix ? 1 : sky;
    night = landed || Math.abs(wanted - night) < 0.004 ? wanted : approach(night, wanted, dt, 5);
    // Every step recolours the whole page, the dearest thing in this loop: every second frame is plenty for the eye.
    if (night !== shownNight && (night === wanted || (skip = !skip))) { shownNight = night; root.style.setProperty('--night', night.toFixed(3)); }
    if (root.classList.contains('ended')) return; // the colours of the page's end cover it (flow.ts): only day and night still count
    tint(night > 0.5 ? '#061322' : '#fdfdfe'); // --bg, by night and by day
    light.x = approach(light.x, light.tx, dt, 4);
    light.y = approach(light.y, light.ty, dt, 4);

    const ub = baseMat.uniforms, ug = glassMat.uniforms;
    ub.uTime.value = time;
    ub.uNight.value = night;
    ub.uScroll.value = scrollY * pr;
    ub.uSky.value = 1 - 0.85 * smooth(0.25 * H, 1.1 * H, scrollY);
    ub.uIntro.value = reduced ? 0 : 1 - smooth(0.3, 2.2, time);
    // Near a chapter seam the picture pixelates into blocks, then resolves into the next chapter.
    ug.uProgress.value = seamK;

    let glyphOn = false;
    if (ch && span) {
      ch.update({ time, dt, p, el: span.el, aspect: W / H, W, H, mode: span.el.dataset.night, pointer: light });
      // Projections below need this frame's camera matrices, not last render's.
      ch.camera.updateMatrixWorld();
      showMarkers(ch, (ch.anchorAlpha ?? 0) * (fade > 0.6 ? 1 : 0), span.el);
      glyphOn = ch.glyph > 0;
      const target = ch.glyph >= 1 ? loRT : sceneRT; // full size only when the real image is shown
      renderer.setRenderTarget(target);
      renderer.render(ch.scene, ch.camera);
      ub.tScene.value = target.texture;
      if (glyphOn) {
        cellMat.uniforms.tScene.value = target.texture;
        cellMat.uniforms.uGain.value = ch.gain ?? 1;
        renderer.setRenderTarget(cellRT);
        renderer.render(cellQuad, quadCam);
      }
    } else {
      showMarkers(undefined, 0);
    }
    ub.tCells.value = cellRT.texture;
    ub.uGlyphMix.value = glyphOn && ch ? ch.glyph : 0;
    ub.uFade.value = ch && span ? fade : 0; // no scene here: only paper and mosaics under the glass
    ub.uFall.value = ch?.fall ?? 0;
    ub.uWords.value = ch?.words ?? 0.56;
    // On phones, the words on the screen now: a step is as tall as it, so there are never more than two blocks of them. Those
    // that stand below a house have their veil begin a little lower, so that it never touches the house before they rise.
    const passing = W < 900 ? [
      ...blocks.map((b) => [b.top - scrollY, b.bottom - scrollY - b.falls * Number(b.el.style.getPropertyValue('--out'))]),
      ...standing.map((el) => el.getBoundingClientRect()).map((r) => [r.top + 0.04 * H, r.bottom]),
    ].filter(([top, bottom]) => bottom > 0 && top < H) : [];
    const [a, b] = [0, 1].map((i) => (passing[i] ? passing[i].map((y) => 1 - y / H) : [2, 2])); // counted from below, as shaders do
    ub.uPass.value.set(a[1], a[0], b[1], b[0]);
    ub.uPointer.value.set(pointer.x * pr, (H - pointer.y) * pr, pointer.on);
    pointer.on = approach(pointer.on, performance.now() - pointer.at < 1600 ? 1 : 0, dt, 5);
    if (seamK > 0.004) {
      // A seam is near: the base goes through the pixelate transition.
      renderer.setRenderTarget(baseRT);
      renderer.render(baseQuad, quadCam);
      renderer.setRenderTarget(null);
      renderer.render(glassQuad, quadCam);
    } else {
      // Most of the time there is no glass on the canvas: one pass, straight to the screen.
      renderer.setRenderTarget(null);
      renderer.render(baseQuad, quadCam);
    }
    if (!ch && took < 0.1) return; // paper alone is quick to draw, and says nothing about a scene

    // Adaptive resolution: aim for a steady frame rate on every device.
    // One long wait is another tab, or a scene being prepared. Only when they follow each other is the device slow.
    if (took > 0.25 && prior < 0.25) return;
    spent += took;
    weighed += took * took;
    if (took > 1 / 28) slow += took;
    const struggling = slow > 1 && slow > spent * 0.8; // far too slow nearly all the time: don't wait, and take a big step
    if (!struggling && spent < 2) return;
    const pace = weighed / spent, was = scale; // how long a picture stays, each one counting for as long as it is seen
    // A browser that saves power gives 30 frames a second whatever they show: a coarser picture would only look worse there.
    if (pace > Math.max(1 / 36, quickest * 1.25)) scale = Math.min(scale, Math.max(pace > 1 / 28 ? 0.55 : 0.7, scale - (struggling ? 0.3 : 0.15)));
    else if (pace < Math.max(1 / 55, quickest * 1.1)) scale = Math.min(1, scale + 0.1);
    if (scale !== was) resize();
    spent = weighed = slow = 0;
  };
  get(sections[0]?.dataset.scene ?? '');
  raf = requestAnimationFrame(frame);

  return {
    stop() {
      cancelAnimationFrame(raf);
      removeEventListener('click', onClick);
      removeEventListener('pointermove', onPointer);
      root.style.removeProperty('--night');
      removeEventListener('resize', resize);
      ro.disconnect();
      showMarkers(undefined, 0);
      baseRT.dispose();
      loRT.dispose();
      renderer.dispose();
    },
  };
}
