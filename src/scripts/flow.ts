// The background of the pages: soft colours that flow into each other under fine grain. They belong to what is being looked
// at (data-colours, from src/pieces.ts) and melt into the next ones on the way down. One small WebGL picture of its own,
// without the 3D engine. Where that can't be drawn, the still gradient behind it stays (site.css, .flow-still).
// The smart home has a background of its own, so there the colours fill only the end of the page, and rest until it is seen.

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
const FRAGMENT = `
precision highp float;
uniform vec2 uSize;
uniform float uTime, uScroll, uGrain;
uniform vec3 uA, uB, uC;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 q = (gl_FragCoord.xy - 0.5 * uSize) / max(uSize.x, uSize.y) * 2.1;
  q.y -= uScroll;
  float t = uTime * 0.11;
  for (float i = 1.0; i < 5.0; i++) q += 0.62 / i * cos(i * 1.35 * q.yx + vec2(t * (0.8 + i * 0.13), 1.7 - t * 0.9) + i * vec2(1.9, 0.7));
  float a = 0.5 + 0.5 * sin(q.x * 1.5 + q.y * 0.7), c = 0.5 + 0.5 * cos(q.y * 1.7 - q.x * 0.5);
  vec3 col = mix(uB, uA, smoothstep(0.12, 0.88, a));
  col = mix(col, uC, smoothstep(0.42, 1.0, c) * 0.8);
  col += (hash(floor(gl_FragCoord.xy)) - 0.5) * uGrain;
  gl_FragColor = vec4(col, 1.0);
}`;

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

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
    at = Object.fromEntries(['uSize', 'uTime', 'uScroll', 'uGrain', 'uA', 'uB', 'uC'].map((name) => [name, gl.getUniformLocation(program, name)]));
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
  const end = canvas.closest('.end'); // only behind this part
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

  const size = () => {
    // Soft colours need no sharpness, and fine grain is finest a little larger than the smallest dot of a phone.
    const { clientWidth: w, clientHeight: h } = canvas, k = Math.min(devicePixelRatio, 1.5, Math.sqrt(1.6e6 / (w * h)));
    canvas.width = Math.round(w * k);
    canvas.height = Math.round(h * k);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  let last = 0, time = 40, looked = 0, under = '';
  const draw = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!still) time += dt;
    if (!still && now - looked > 120) { looked = now; card = choose(); }
    const dark = root.dataset.theme === 'dark', want = coloursOf(card)[dark ? 1 : 0], k = 1 - Math.exp(-dt * 2.6);
    shown = shown && !still ? shown.map((v, i) => v + (want[i] - v) * k) : want;
    // The page's own ground takes the mean of the three: an iPhone shows it behind the clock and under the bar of Safari.
    const ground = `rgb(${[0, 1, 2].map((i) => Math.round((want[i] + want[i + 3] + want[i + 6]) * 85)).join(', ')})`;
    if (!end && ground !== under) root.style.setProperty('--ground', (under = ground));
    gl.uniform2f(at.uSize, canvas.width, canvas.height);
    gl.uniform1f(at.uTime, time);
    gl.uniform1f(at.uScroll, still || end ? 0 : scrollY / innerHeight * 0.22);
    gl.uniform1f(at.uGrain, dark ? 0.1 : 0.13);
    ['uA', 'uB', 'uC'].forEach((name, i) => gl.uniform3fv(at[name], shown!.slice(i * 3, i * 3 + 3)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /** Thirty pictures a second are plenty for something this slow. A hidden page gets no frames at all. */
  const frame = (now: number) => {
    if (seen && now - last > 30 && !root.classList.contains('playing') && !gl.isContextLost()) draw(now);
    requestAnimationFrame(frame);
  };
  const again = () => { size(); draw(performance.now()); };
  prepare();
  again();
  addEventListener('resize', again);
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { prepare(); again(); });
  if (end) new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { rootMargin: '100px' }).observe(end);
  // Asked for less motion: one picture that stands still, drawn again only when day and night change.
  if (still) new MutationObserver(again).observe(root, { attributeFilter: ['data-theme'] });
  else requestAnimationFrame(frame);
}
