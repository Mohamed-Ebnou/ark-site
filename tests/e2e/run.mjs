// Browser checks against the built site: run `npm run build` first. Needs Playwright with its Chromium.
//   npm run test:e2e                 everything, a few parts at a time side by side
//   npm run test:e2e -- films game   only these parts
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { begin, tick, LAND } from '../../src/scripts/game-core.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4329, BASE = `http://127.0.0.1:${PORT}`;
const HOMES = [['/', 'en', 'ltr'], ['/fr/', 'fr', 'ltr'], ['/ar/', 'ar', 'rtl']];
const CHAPTERS = ['rented', 'yours', 'connected', 'offline', 'control', 'cinema', 'setup', 'reuse'];
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
// A Mac draws the 3D on its graphics chip. Elsewhere the processor does it, a few frames a second, and takes its time.
const MAC = process.platform === 'darwin', WAIT = MAC ? 20_000 : 120_000;
const GRAPHICS = [...(MAC ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist'];
const launch = (...args) => chromium.launch({ args: ['--autoplay-policy=user-gesture-required', ...args] });

let browser, failures = 0;

/** A fresh visitor on one page, and everything that went wrong there. */
async function visit(path, options = {}, from = browser) {
  const context = await from.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(WAIT);
  page.errors = [];
  page.foreign = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errors.push(m.text()));
  page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && u.host !== `127.0.0.1:${PORT}`) page.foreign.push(r.url()); });
  // These tests check what the page does, not how it glides there: scrolling jumps.
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = 'html { scroll-behavior: auto !important }';
    document.head.append(st);
  }));
  await page.goto(BASE + path, { waitUntil: 'load' });
  return page;
}
const leave = (page) => page.context().close();
const until = (page, test, arg) => page.waitForFunction(test, arg);
const is = (page, selector, name, value) => page.$eval(selector, (el, [name, value]) => el.getAttribute(name) === value, [name, value]);
/** Rolls a section to the middle of the screen. */
const middle = (page, id) => page.evaluate((id) => {
  const r = document.getElementById(id).getBoundingClientRect();
  scrollTo(0, r.top + scrollY + (r.height - innerHeight) / 2);
}, id);
/** A press right in the middle of something, on whatever lies on top there: as a hand does it. */
const press = async (page, selector) => {
  await page.locator(selector).scrollIntoViewIfNeeded();
  const r = await page.locator(selector).boundingBox();
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
};
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

const parts = {
  /* Every language, from the first screen to the last. */
  async languages(check) {
    await Promise.all(HOMES.map(async ([path, lang, dir]) => {
      const page = await visit(path);
      for (const id of ['top', ...CHAPTERS, 'dawn', 'start', 'play']) { await middle(page, id); await page.waitForTimeout(450); }
      check(await page.evaluate(([l, d]) => document.documentElement.lang === l && document.documentElement.dir === d, [lang, dir]), `${path} says it is ${lang}, ${dir}`);
      check(await page.evaluate(() => !('plain' in document.documentElement.dataset)), `${path} draws its 3D`);
      check((await page.$$eval('[data-rail]', (all) => all.map((a) => a.dataset.rail))).join() === CHAPTERS.join(), `${path} has its eight chapters`);
      check(!(await page.$('.phone, [data-mode-toggle], #work, #proof')), `${path} has no phone, no text mode, no chapter of projects or proof`);
      check(page.errors.length === 0, `${path} no errors ${page.errors.join(' | ')}`);
      check(page.foreign.length === 0 && (await page.textContent('[data-third-party]')) === '0', `${path} asks nothing of other companies ${page.foreign.join(' ')}`);
      await leave(page);
    }));
  },

  /* The bar: three tabs, the globe with its list, the moon; on a phone the menu. */
  async bar(check) {
    const page = await visit('/games/');
    const tabs = await page.$$eval('.tabs a', (all) => all.map((a) => a.getAttribute('href')));
    check(tabs.join() === '/games/,/websites/,/apps/' && await page.isVisible('.tabs a'), 'three tabs lead to the games, the websites and the apps');
    check((await page.$$eval('.tabs [aria-current="page"]', (all) => all.map((a) => a.getAttribute('href')))).join() === '/games/', 'the tab of this page is marked');
    const globe = '.menu:not(.phones) summary', list = '.menu:not(.phones) .menu-list';
    await page.click(globe);
    check(await page.isVisible(list) && (await page.$$(`${list} a`)).length === 3, 'the globe opens a list of three languages');
    await page.keyboard.press('Escape');
    check(!(await page.isVisible(list)) && await page.evaluate((s) => document.activeElement === document.querySelector(s), globe), 'Escape closes it and leaves the keyboard on the globe');
    await page.click(globe);
    await page.mouse.click(20, 300);
    check(!(await page.isVisible(list)), 'a press beside it closes it');
    await page.click('[data-theme-toggle]');
    await page.reload({ waitUntil: 'load' });
    check(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'one tap on the moon makes it night, also after a reload');
    await page.click('[data-theme-toggle]');
    check(await page.evaluate(() => !document.documentElement.dataset.theme), 'another tap brings the day back');
    await page.click(globe);
    await page.click(`${list} a[lang="fr"]`);
    await page.waitForURL('**/fr/games/');
    check(await page.getAttribute('html', 'lang') === 'fr', 'choosing Français opens this same page in French');
    await leave(page);

    const phone = await visit('/ar/', PHONE);
    check(!(await phone.isVisible('.tabs a')) && await phone.isVisible('.phones summary'), 'a phone has a menu instead of tabs');
    await phone.tap('.phones summary');
    const links = await phone.$$eval('.phones .menu-list a', (all) => all.map((a) => a.getAttribute('href')));
    check(links.join() === '/ar/games/,/ar/websites/,/ar/apps/,#contact' && await phone.isVisible('.phones .menu-list a'), 'the menu holds the three pages and the way to talk to us');
    await phone.tap('.phones .menu-list a');
    await phone.waitForURL('**/ar/games/');
    check(await fits(phone), 'and opens them');
    await leave(phone);

    const french = await visit('/games/', { locale: 'fr-FR' });
    await french.click('.brand');
    await french.waitForURL(`${BASE}/`);
    check(await french.getAttribute('html', 'lang') === 'en', 'from an English page, a French device goes home in English');
    await leave(french);
  },

  /* The three pages of projects, in every language, on a phone. */
  async pages(check) {
    const names = { games: 'Ichir,Sarag,Belote', websites: 'K-world,SQS,Clean Team' };
    await Promise.all(HOMES.map(async ([path, lang]) => {
      for (const kind of ['games', 'websites', 'apps']) {
        const at = `${path}${kind}/`, page = await visit(at, PHONE);
        const found = await page.$$eval('.piece h2', (all) => all.map((h) => h.textContent.trim()));
        check(kind === 'apps' ? found.length === 7 && found[0] === 'Ark Home' : found.join() === names[kind], `${at} shows ${found.join(', ')}`);
        const height = await page.evaluate(() => document.body.scrollHeight);
        for (let y = 0; y < height; y += 600) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(60); }
        await until(page, () => [...document.querySelectorAll('.piece img')].every((i) => i.complete && i.naturalWidth > 0));
        check((await page.$$('.piece img')).length === found.length * 3, `${at} three pictures for each, and all of them load`);
        check(await fits(page) && !(await page.$('#stage')) && page.errors.length === 0 && page.foreign.length === 0, `${at} fits a phone, no 3D, no errors ${[...page.errors, ...page.foreign].join(' | ')}`);
        if (kind === 'apps') check(!(await page.$('[data-piece="ark-home"] .piece-label')) && (await page.$$('.piece-label')).length === 6, `${at} Ark Home has no label, the other six do`);
        await leave(page);
      }
    }));
  },

  /* The fan of cards: with the pointer, the keyboard and a finger. */
  async fan(check) {
    const page = await visit('/apps/');
    /** How far the two side pictures of a card reach, as shares of the one in the middle. */
    const spread = (page, id) => page.$eval(`[data-piece="${id}"] .fan`, (fan) => {
      const [a, b, front] = [...fan.children].map((el) => el.getBoundingClientRect());
      return (Math.max(a.right, b.right) - Math.min(a.left, b.left)) / front.width;
    });
    await page.locator('[data-piece="films"] .fan').scrollIntoViewIfNeeded();
    await page.mouse.move(5, 400);
    await page.waitForTimeout(700);
    const shut = await spread(page, 'films');
    await page.hover('[data-piece="films"] .fan');
    await page.waitForTimeout(900);
    const open = await spread(page, 'films');
    check(open > shut + 0.5, `pointing at a project slides its two pictures out (${shut.toFixed(2)} → ${open.toFixed(2)})`);
    check(await page.$eval('[data-piece="music"] .fan', (el) => Number(getComputedStyle(el).opacity)) < 0.6, 'and the other projects dim');
    await page.mouse.move(5, 5);
    await page.focus('[data-piece="music"] .fan');
    await page.waitForTimeout(900);
    check(await spread(page, 'music') > shut + 0.5, 'the keyboard opens it too, also without a link');
    await leave(page);

    const phone = await visit('/apps/', PHONE);
    const centre = (id) => phone.$eval(`[data-piece="${id}"]`, (el) => el.scrollIntoView({ block: 'center' }));
    await centre('music');
    await until(phone, () => document.querySelector('[data-piece="music"]').classList.contains('open'));
    await centre('seken');
    await until(phone, () => document.querySelector('[data-piece="seken"]').classList.contains('open') && !document.querySelector('[data-piece="music"]').classList.contains('open'));
    check(true, 'on a phone the project in the middle of the screen opens, and the last one closes');
    await leave(phone);

    const calm = await visit('/games/', { reducedMotion: 'reduce' });
    check(await spread(calm, 'sarag') > 1.4 && !(await calm.$eval('[data-loop]', (v) => v.src)), 'asked for less motion: the fans lie open and no film starts by itself');
    await leave(calm);
  },

  /* The games: a silent piece of the film on the card, the whole film with sound in a press. */
  async films(check) {
    const page = await visit('/games/');
    if (!(await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"')))) {
      console.log('skip films: this browser has no H.264');
      return leave(page);
    }
    const loop = (id) => `[data-piece="${id}"] [data-loop]`;
    const runs = (selector) => until(page, (s) => { const v = document.querySelector(s); return !v.paused && v.currentTime > 0.3; }, selector);
    for (const id of ['ichir', 'sarag', 'belote']) {
      await page.locator(`[data-piece="${id}"]`).scrollIntoViewIfNeeded();
      await runs(loop(id));
      check(await page.$eval(loop(id), (v) => v.muted && v.duration < 15), `${id}: a short silent piece plays by itself`);
    }
    await page.click('[data-piece="belote"] [data-pause]');
    check(await page.$eval(loop('belote'), (v) => v.paused), 'its button stops it');
    await page.click('[data-piece="belote"] [data-pause]');
    await runs(loop('belote'));
    for (const id of ['ichir', 'sarag', 'belote']) {
      await press(page, `[data-piece="${id}"] .fan`);
      const before = await page.$eval('[data-film-box] video', (v) => v.readyState);
      await runs('[data-film-box] video');
      const film = await page.$eval('[data-film-box] video', (v) => ({ sound: !v.muted && v.volume > 0, long: Math.round(v.duration) }));
      const said = Number((await page.textContent(`#${id}-note`)).match(/\d+/)[0]);
      check(before === 0 && film.sound && film.long === said && await page.$eval('[data-film-box]', (d) => d.open), `${id}: a press opens its whole film (${film.long} s, as its card says) with sound`);
      check(await page.$$eval('[data-loop]', (all) => all.every((v) => v.paused)), `${id}: the cards wait meanwhile`);
      if (id === 'sarag') await page.keyboard.press('Escape');
      else await page.click('[data-film-close]');
      await until(page, () => { const d = document.querySelector('[data-film-box]'); return !d.open && d.querySelector('video').paused; });
      await until(page, () => [...document.querySelectorAll('[data-loop]')].some((v) => !v.paused));
      check(true, `${id}: closing it stops it, and the cards go on`);
    }
    check(page.errors.length === 0, `no errors ${page.errors.join(' | ')}`);
    await leave(page);
  },

  /* The villa: cut the cloud (04), then tap its rooms and its gate (05). */
  async villa(check) {
    const page = await visit('/');
    const night = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--night')));
    await until(page, () => document.documentElement.style.getPropertyValue('--night') !== '');
    check(await night() < 0.05, 'the story opens by day');
    await middle(page, 'offline');
    await until(page, () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--night')) > 0.95);
    check(true, 'night falls for the house');
    const says = (pattern) => until(page, (p) => new RegExp(p).test(document.querySelector('[data-status]').textContent), pattern);
    await page.click('[data-lights]');
    await says('simulated');
    await page.click('button[data-cut]');
    await page.click('[data-lights]');
    await says('measured');
    check(true, 'the trip abroad is called simulated, the answer of the house is measured');
    await page.click('button[data-cut]'); // the cloud is back, for whoever comes next

    const spot = (what) => (what === 'gate' ? '.spot[data-gate]' : `.spot[data-room="${what}"]`);
    const on = (page, what) => is(page, spot(what), 'aria-pressed', 'true');
    const all = async (page) => (await Promise.all(['living', 'bedroom', 'kitchen', 'courtyard', 'gate'].map(async (w) => (await on(page, w)) && w))).filter(Boolean).join();
    /** Waits until the roof is off, then taps the house itself, beside the dot of a room. */
    const tap = async (page, what, dx, dy = 0) => {
      const r = await page.locator(spot(what)).boundingBox(), x = r.x + r.width / 2 + dx, y = r.y + r.height / 2 + dy;
      await (page.viewportSize().width < 900 ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    };
    const roofOff = (page) => until(page, () => getComputedStyle(document.querySelector('.spot')).visibility === 'visible' && Number(getComputedStyle(document.querySelector('[data-spots]')).opacity) * Number(getComputedStyle(document.querySelector('.spot')).opacity) > 0.9);
    await middle(page, 'control');
    await until(page, () => document.querySelector('[data-scene-preset="arrive"]').getAttribute('aria-pressed') === 'true');
    check(await all(page) === 'living,kitchen,courtyard,gate', 'Arrive home plays by itself, once');
    await roofOff(page);
    await tap(page, 'bedroom', -34);
    check(await on(page, 'bedroom'), 'a tap on the bedroom turns its light on');
    await tap(page, 'bedroom', -34);
    check(!(await on(page, 'bedroom')), 'and another turns it off');
    await tap(page, 'gate', 0, -40);
    check(!(await on(page, 'gate')), 'a tap at the gate closes it');
    await page.focus(spot('kitchen'));
    await page.keyboard.press('Enter');
    check(!(await on(page, 'kitchen')), 'the dots answer the keyboard too');
    await page.click('[data-scene-preset="night"]');
    check(await all(page) === 'bedroom' && await is(page, '[data-scene-preset="night"]', 'aria-pressed', 'true'), 'Night leaves only the bedroom lit');
    await page.click('[data-scene-preset="away"]');
    check(await all(page) === '', 'Away turns everything off and closes the gate');
    check(page.errors.length === 0, `no errors ${page.errors.join(' | ')}`);
    await leave(page);

    const phone = await visit('/ar/', PHONE);
    await middle(phone, 'control');
    await until(phone, () => document.querySelector('[data-scene-preset="arrive"]').getAttribute('aria-pressed') === 'true');
    await roofOff(phone);
    await tap(phone, 'courtyard', 26);
    check(!(await on(phone, 'courtyard')) && await on(phone, 'living'), 'on a phone, right to left: a tap on the pool turns off the garden alone');
    await leave(phone);
  },

  /* The chapters, as small lines at the edge of the screen. */
  async rail(check) {
    await Promise.all(['/', '/ar/'].map(async (path) => {
      const page = await visit(path);
      await middle(page, 'control');
      await until(page, () => document.querySelector('[data-rail="control"]').classList.contains('on'));
      const hidden = await page.$$eval('.rail a', (all) => all.every((a) => { // a point on every name, away from its line
        const r = a.getBoundingClientRect(), x = document.dir === 'rtl' ? r.right - 12 : r.left + 12;
        return !document.elementFromPoint(x, r.top + r.height / 2)?.closest('.rail');
      }));
      check(hidden, `${path} the hidden names let presses through, to the villa behind them`);
      const r = await page.locator('[data-rail="cinema"]').boundingBox(), at = [path === '/' ? r.x + r.width - 4 : r.x + 4, r.y + r.height / 2];
      await page.mouse.move(...at);
      await until(page, () => getComputedStyle(document.querySelector('[data-rail="cinema"] .rail-label')).opacity === '1');
      await page.mouse.click(...at);
      await until(page, () => { const r = document.getElementById('cinema').getBoundingClientRect(); return r.top < innerHeight / 2 && r.bottom > innerHeight / 2; });
      check(true, `${path} pointing at a line shows its name, and a press goes there`);
      await leave(page);
    }));
  },

  /* 07 Your setup. */
  async setup(check) {
    const page = await visit('/');
    await middle(page, 'setup');
    check(await page.isVisible('[data-place="home"]') && !(await page.isVisible('[data-place="office"]')), 'the setup starts at home');
    await page.click('label.place:has(input[value="office"])');
    check(await page.isVisible('[data-place="office"]') && !(await page.isVisible('[data-place="home"]')), 'choosing Office shows the office');
    await leave(page);
  },

  /* The way back up. */
  async top(check) {
    const button = '[data-to-top]';
    for (const path of ['/', '/fr/apps/']) {
      const page = await visit(path, { viewport: { width: 1000, height: 600 } });
      check(!(await page.isVisible(button)), `${path} no button at the top of the page`);
      await page.evaluate(() => scrollTo(0, 3.4 * innerHeight));
      await page.locator(button).waitFor();
      if (path === '/') {
        await page.locator('.play-stage').scrollIntoViewIfNeeded();
        await page.locator(button).waitFor({ state: 'hidden' });
        check(true, 'it keeps away from the small game');
        await page.evaluate(() => scrollTo(0, 4 * innerHeight));
      }
      await page.click(button);
      await until(page, () => scrollY === 0);
      await page.locator(button).waitFor({ state: 'hidden' });
      check(true, `${path} after three screens it is there, leads up, and leaves again`);
      await leave(page);
    }
    const phone = await visit('/', PHONE);
    await phone.evaluate(() => scrollTo(0, 5 * innerHeight));
    await phone.waitForTimeout(500);
    const reading = await phone.isVisible(button);
    await phone.evaluate(() => scrollBy(0, -200));
    await phone.locator(button).waitFor();
    check(!reading, 'on a phone it waits until somebody turns back, so that it never lies on the words');
    await leave(phone);
  },

  /* The small game, played to the end with its real keys, one step at a time. */
  async game(check) {
    const plan = [];
    for (const g = begin(); !g.won && g.t < 7200;) {
      const box = g.boxes.find((b) => !b.open), off = box ? box.x + 8 - g.x - 5 : Infinity;
      let go = 1, jump = false;
      if (!g.ground) jump = g.vy < 0;
      else if (off < 60) { // under a box: stand still, then jump
        go = Math.abs(off) < 3 ? 0 : Math.sign(off);
        jump = Math.abs(off) < 4 && Math.abs(g.vx) < 0.4;
      } else {
        const foot = g.x + 15, floor = [...LAND, ...g.clouds.filter((c) => c.left)];
        jump = !floor.some((l) => foot >= l.x && foot <= l.x + l.w && l.y + 1 >= g.y + 19) || LAND.some((l) => foot + 4 >= l.x && g.x < l.x && l.y < g.y + 16);
      }
      tick(g, go, jump);
      plan.push([go, jump]);
    }
    await Promise.all([['/', {}, 'You deserve sovereignty'], ['/ar/', PHONE, 'أنت تستحق السيادة']].map(async ([path, options, words]) => {
      const page = await visit(path, options);
      await page.evaluate(() => document.getElementById('play').scrollIntoView({ block: 'center' }));
      await until(page, () => document.querySelector('.play-count').textContent !== '');
      await page.waitForTimeout(500);
      const count = () => page.textContent('.play-count');
      await page.evaluate(() => { // from here on the clock is ours
        let queue = [], now = performance.now() + 50;
        window.requestAnimationFrame = (f) => queue.push(f);
        window.cancelAnimationFrame = () => {};
        const canvas = document.querySelector('.play-canvas'), rtl = document.documentElement.dir === 'rtl', held = {};
        const key = (k, down) => {
          if (!!held[k] === down) return;
          held[k] = down;
          canvas.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true }));
        };
        window.play = (steps) => {
          for (const [go, jump] of steps) {
            key('ArrowRight', go !== 0 && (go > 0) !== rtl);
            key('ArrowLeft', go !== 0 && (go > 0) === rtl);
            key(' ', jump);
            now += 1000 / 60 + 1e-4;
            const due = queue;
            queue = [];
            due.forEach((f) => f(now));
          }
        };
      });
      const wait = (n) => Array(n).fill([0, false]);
      await page.waitForTimeout(100);
      await page.evaluate((s) => window.play(s), wait(20));
      const before = await count();
      await page.evaluate((s) => window.play(s), [...plan, ...wait(160)]);
      check((await page.textContent('.play-done')).startsWith(words) && await page.isVisible('.play-again'), `${path} the man gets home, and the page says: ${words}`);
      check(before.startsWith('0/') && /^[1-9]\d*\//.test(await count()), `${path} the stars are counted (${await count()})`);
      check(page.errors.length === 0, `${path} no errors ${page.errors.join(' | ')}`);
      await leave(page);
    }));
  },

  /* The offline copy, only when asked for. */
  async offline(check) {
    const page = await visit('/');
    check(!(await page.evaluate(() => navigator.serviceWorker.getRegistration())), 'nothing is kept on the device before the visitor asks');
    await page.locator('footer').scrollIntoViewIfNeeded();
    await page.click('[data-offline]');
    await until(page, () => document.querySelector('[data-offline]').dataset.saved === 'true');
    await page.context().setOffline(true);
    await page.reload({ waitUntil: 'load' });
    await middle(page, 'control');
    await until(page, () => getComputedStyle(document.querySelector('.spot')).visibility === 'visible');
    check(true, 'without the internet the saved copy opens, villa included');
    for (const path of ['/games/', '/ar/apps/']) {
      await page.goto(BASE + path, { waitUntil: 'load' });
      check(await page.isVisible('.piece h2') && await page.$eval('.piece img', (i) => i.naturalWidth > 0), `without the internet ${path} opens with its pictures`);
    }
    await page.context().setOffline(false);
    await page.click('[data-offline]');
    await until(page, () => document.querySelector('[data-offline]').dataset.saved === 'false');
    check((await page.evaluate(() => caches.keys())).length === 0, 'a second press removes it all');
    await leave(page);
  },

  /* Without JavaScript, or without 3D, the page is plain and everything is there to read. */
  async plain(check) {
    const nojs = { javaScriptEnabled: false };
    const page = await visit('/', nojs);
    check(await page.isVisible('pre.art') && await page.isVisible('h1') && !(await page.isVisible('#stage')) && !(await page.isVisible('[data-spots]')), 'without JavaScript the story still reads');
    await page.click('.menu:not(.phones) summary');
    check(await page.isVisible('.menu:not(.phones) .menu-list a'), 'without JavaScript the globe still opens its list');
    await leave(page);
    const apps = await visit('/fr/apps/', nojs);
    check((await apps.$$eval('.piece h2', (all) => all.filter((h) => h.checkVisibility()).length)) === 7 && await apps.isVisible('.front img'), 'without JavaScript the projects still show');
    await leave(apps);

    const flat = await launch('--disable-3d-apis');
    const old = await visit('/', {}, flat);
    await until(old, () => 'plain' in document.documentElement.dataset);
    check(await old.isVisible('pre.art') && !(await old.isVisible('#stage')) && old.errors.length === 0, 'without 3D the page turns plain by itself');
    await old.click('button[data-cut]');
    await old.click('[data-lights]');
    await until(old, () => /measured/.test(document.querySelector('[data-status]').textContent));
    check(true, 'and its buttons still work');
    await flat.close();

    for (const lang of ['en', 'fr', 'ar']) {
      const edition = await (await fetch(`${BASE}/edition/${lang}/`)).text();
      check(edition.length > 10_000 && !/<script|<link[^>]+stylesheet|src=/i.test(edition), `the one-file edition (${lang}) has no scripts and no outside files`);
    }
  },
};

const server = spawn('npx', ['astro', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--ignore-lock'], { detached: true, stdio: 'ignore' });
try {
  for (let i = 0; i < 150; i++) {
    try { if ((await fetch(BASE)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  browser = await launch(...GRAPHICS);
  const wanted = process.argv.slice(2), queue = Object.keys(parts).filter((name) => !wanted.length || wanted.includes(name));
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let name; (name = queue.shift());) {
      const check = (ok, label) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${label}`); if (!ok) failures++; };
      try { await parts[name](check); } catch (e) { check(false, e.message.split('\n')[0]); }
    }
  }));
  await browser.close();
} finally {
  process.kill(-server.pid); // the whole group: npx and the server it started
}
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
