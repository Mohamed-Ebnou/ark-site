// The background of the pages: soft colours that flow into each other under fine grain. They belong to what is being looked
// at (data-colours, from src/pieces.ts) and melt into the next ones on the way down. One small WebGL picture of its own,
// without the 3D engine. Where that can't be drawn, the still gradient behind it stays (site.css, .flow-still).
// The smart home has a background of its own, so there the colours fill only the end of the page, and rest until it is seen.
// The menu of a phone has a canvas of its own too: while it is open, the one behind the page rests.
// On an iPhone the picture is not as large as the screen but as long as the page, so that Safari shows it under its own bars
// as well (site.css, .under). Drawn small and shown large, it costs less than the other; its grain is a layer of its own.
import { groundOf, rgb } from './ground';
import { tint } from './tint';

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
const FRAGMENT = `
precision highp float;
uniform vec2 uSize, uEdge; // uEdge: how far from the top and from the bottom the colours melt into their ground
uniform float uScreen, uTime, uScroll, uGrain;
uniform vec3 uA, uB, uC, uGround;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  // Measured by the screen, from the top: a picture as long as the page simply goes on below it.
  vec2 q = vec2(gl_FragCoord.x - 0.5 * uSize.x, gl_FragCoord.y - uSize.y + 0.5 * uScreen) / max(uSize.x, uScreen) * 2.1;
  q.y -= uScroll;
  float t = uTime * 0.11;
  for (float i = 1.0; i < 5.0; i++) q += 0.62 / i * cos(i * 1.35 * q.yx + vec2(t * (0.8 + i * 0.13), 1.7 - t * 0.9) + i * vec2(1.9, 0.7));
  float a = 0.5 + 0.5 * sin(q.x * 1.5 + q.y * 0.7), c = 0.5 + 0.5 * cos(q.y * 1.7 - q.x * 0.5);
  vec3 col = mix(uB, uA, smoothstep(0.12, 0.88, a));
  col = mix(col, uC, smoothstep(0.42, 1.0, c) * 0.8);
  col += (hash(floor(gl_FragCoord.xy)) - 0.5) * uGrain;
  vec2 far = smoothstep(vec2(0.0), uEdge, vec2(uSize.y - gl_FragCoord.y, gl_FragCoord.y));
  gl_FragColor = vec4(mix(uGround, col, far.x * far.y), 1.0);
}`;

/** The grain as a small tile, to lie over a picture that is too coarse to have its own: white and black dots, barely there. */
function grain() {
  const tile = document.createElement('canvas'), x = tile.getContext('2d')!, dots = x.createImageData((tile.width = 192), (tile.height = 192));
  for (let i = 0; i < dots.data.length; i += 4) {
    const n = Math.random() - 0.5;
    dots.data.fill(n > 0 ? 255 : 0, i, i + 3);
    dots.data[i + 3] = Math.abs(n) * 0.13 * 255;
  }
  x.putImageData(dots, 0, 0);
  const layer = document.createElement('div');
  layer.className = 'grain';
  layer.style.backgroundImage = `url(${tile.toDataURL()})`;
  return layer;
}

export function start(canvas: HTMLCanvasElement, cards: HTMLElement[]) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl || !cards.length) return;
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at: Record<string, WebGLUniformLocation | null> = {};
  /** Also run again when a phone has taken the graphics away from a tab in the background and gives them back. */
  const prepare = () => {
    const program = gl.createProgram()!;
    for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one triangle over everything
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    at = Object.fromEntries(['uSize', 'uEdge', 'uScreen', 'uTime', 'uScroll', 'uGrain', 'uA', 'uB', 'uC', 'uGround'].map((name) => [name, gl.getUniformLocation(program, name)]));
  };

  /** Three colours for the day and three for the night, as numbers in one row. Read anew every time: those of the logo on the
      home page change with its picture. */
  const known = new Map<string, number[][]>();
  const coloursOf = (card: HTMLElement) => {
    const text = card.dataset.colours!;
    let both = known.get(text);
    if (!both) { const all = text.split(',').map(rgb); known.set(text, (both = [all.slice(0, 3).flat(), all.slice(3).flat()])); }
    return both;
  };
  const end = canvas.closest('.end'), menu = canvas.closest<HTMLElement>('.sheet'); // only behind this part
  const iphone = root.classList.contains('under'), long = iphone && !end && !menu; // as long as the page
  if (long) canvas.after(grain());
  let seen = !end;
  let pointed: HTMLElement | null = null, card = cards[0], shown: number[] | undefined;
  const cardOf = (e: Event) => (e.target as Element).closest?.<HTMLElement>('.piece, .door') ?? null;
  addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse') pointed = cardOf(e); });
  addEventListener('focusin', (e) => { pointed = (e.target as Element).matches(':focus-visible') ? cardOf(e) : null; });
  /** The project pointed at. Else the one nearest to the middle of the screen; in a row of several, the one shown already. */
  const choose = () => {
    const middle = innerHeight / 2;
    const away = (el: HTMLElement) => { const r = el.getBoundingClientRect(); return Math.max(0, r.top - middle, middle - r.bottom); };
    if (pointed && away(pointed) < innerHeight / 3) return pointed; // not one that a resting mouse only just touches at the edge
    const all = cards.map(away), least = Math.min(...all);
    return all[cards.indexOf(card)] <= least + 1 ? card : cards[all.indexOf(least)];
  };

  let k = 1, wide = 0, tall = 0;
  const size = () => {
    // Soft colours need no sharpness, and fine grain is finest a little larger than the smallest dot of a phone.
    const { clientWidth: w, clientHeight: h } = canvas;
    k = long ? Math.min(0.2, 4000 / h) : Math.min(devicePixelRatio, 1.5, Math.sqrt(1.6e6 / (w * h)));
    if (!long) tall = h;
    else if (w !== wide) tall = innerHeight; // not when only Safari's bar shrinks
    wide = w;
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  let last = 0, time = 40, looked = 0, ground = '', target = '', lies = '';
  /** At the end of the smart home the colours come up from below, softly (site.css, .end-flow). Once they fill the screen,
      the 3D behind them goes. Beyond the end of the page the ground is theirs; on an iPhone at once, for it shows there first. */
  const reach = () => {
    const top = seen ? end!.getBoundingClientRect().top : innerHeight, full = top < -(iphone ? 130 : Math.min(0.34 * innerHeight, 320));
    const was = root.classList.contains('ended');
    root.classList.toggle('ending', top < innerHeight);
    root.classList.toggle('ended', full);
    root.style.backgroundColor = top < innerHeight / (iphone ? 1 : 2) ? ground : '';
    if (full) tint(target);
    else if (was) tint(Number(getComputedStyle(root).getPropertyValue('--night')) > 0.5 ? '#061322' : '#fdfdfe'); // --bg again
  };
  const draw = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000), rested = now - last > 500; // then nobody saw the colours it had before
    last = now;
    if (!still) time += dt;
    if (!still && !menu && now - looked > 120) { looked = now; card = choose(); }
    const dark = root.dataset.theme === 'dark', want = coloursOf(card)[dark ? 1 : 0], blend = 1 - Math.exp(-dt * 2.6);
    shown = shown && !still && !rested ? shown.map((v, i) => v + (want[i] - v) * blend) : want;
    // The ground under them goes along: an iPhone shows it behind the clock, and beyond both ends of the page.
    [ground, target] = [groundOf(shown), groundOf(want)];
    if (end) reach();
    else {
      if (ground !== lies) for (const el of menu ? [menu] : [root, canvas]) el.style.backgroundColor = lies = ground;
      tint(target);
    }
    gl.uniform2f(at.uSize, canvas.width, canvas.height);
    // There the colours melt into it, so that no edge shows: at the top and the bottom of the page, and of the menu.
    gl.uniform2f(at.uEdge, iphone && !end ? 130 * k : 0.01, iphone ? 130 * k : 0.01);
    gl.uniform1f(at.uScreen, tall * k);
    gl.uniform1f(at.uTime, time);
    gl.uniform1f(at.uScroll, still || end || menu || long ? 0 : scrollY / innerHeight * 0.22);
    gl.uniform1f(at.uGrain, long ? 0 : dark ? 0.1 : 0.13);
    gl.uniform3fv(at.uGround, ground.match(/\d+/g)!.map((v) => Number(v) / 255));
    ['uA', 'uB', 'uC'].forEach((name, i) => gl.uniform3fv(at[name], shown!.slice(i * 3, i * 3 + 3)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /** What lies under the open menu, the small game or a film isn't seen, nor is a menu that is shut. */
  const film = document.querySelector<HTMLDialogElement>('.film-box');
  const covered = () => (menu ? !root.classList.contains('in-menu') : root.classList.contains('in-menu') || root.classList.contains('playing') || !!film?.open);
  /** Thirty pictures a second are plenty for something this slow. A hidden page gets no frames at all. */
  const frame = (now: number) => {
    if (seen && now - last > 30 && !covered() && !gl.isContextLost()) draw(now);
    requestAnimationFrame(frame);
  };
  const again = () => {
    if (!canvas.clientWidth) return; // a shut menu has no size
    size();
    if (!covered()) draw(performance.now());
  };
  prepare();
  again();
  new ResizeObserver(again).observe(canvas); // also when the menu opens for the first time after the phone was turned
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { prepare(); again(); });
  if (end) new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    reach();
  }, { rootMargin: '100px' }).observe(end);
  // Asked for less motion: one picture that stands still, drawn again only when day and night change, or the menu opens or shuts.
  if (still) {
    new MutationObserver(again).observe(root, { attributeFilter: ['data-theme', 'class'] });
    if (end) addEventListener('scroll', reach, { passive: true });
  } else requestAnimationFrame(frame);
}
