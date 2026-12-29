// Browser checks against the built site: run `npm run build` first. Needs Playwright with its Chromium.
//   npm run test:e2e                 everything, a few parts at a time side by side
//   npm run test:e2e -- films game   only these parts
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { begin, runs, tick } from '../../src/scripts/game-core.ts';
import { copy } from '../../src/i18n.ts';
import { android, founders, links } from '../../src/site.ts';
import { wayHome } from '../way-home.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const PORT = 4329, BASE = `http://127.0.0.1:${PORT}`;
const HOMES = [['/', 'en', 'ltr'], ['/fr/', 'fr', 'ltr'], ['/ar/', 'ar', 'rtl']];
const CHAPTERS = ['rented', 'yours', 'connected', 'offline', 'control', 'setup', 'reuse'];
const TABS = ['smart-home', 'games', 'websites', 'apps', 'experimental'];
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
// A Mac draws the 3D on its graphics chip. Elsewhere the processor does it, a few frames a second, and takes its time.
const MAC = process.platform === 'darwin', WAIT = MAC ? 20_000 : 120_000;
const GRAPHICS = [...(MAC ? ['--use-angle=metal', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist'];
const launch = (...args) => chromium.launch({ args: ['--autoplay-policy=user-gesture-required', ...args] });

let browser, failures = 0;

/** A fresh visitor on one page, and everything that went wrong there. With `clock` the time of the page can be run forward. */
async function visit(path, { clock, ...options } = {}, from = browser) {
  const context = await from.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  if (clock) await context.clock.install();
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
/** The same for what a page answers only after a moment (async), where `waitForFunction` would not wait. The page may load anew. */
const comes = async (page, ask) => {
  for (let i = 0; i < WAIT / 100; i++) {
    if (await page.evaluate(ask).catch(() => false)) return true;
    await page.waitForTimeout(100);
  }
  return false;
};
const is = (page, selector, name, value) => page.$eval(selector, (el, [name, value]) => el.getAttribute(name) === value, [name, value]);
/** Rolls a section to the middle of the screen. */
const middle = (page, id) => page.evaluate((id) => {
  const r = document.getElementById(id).getBoundingClientRect();
  scrollTo(0, r.top + scrollY + (r.height - innerHeight) / 2);
}, id);
/** The pointer goes right to the middle of something, on whatever lies on top there: as a hand does it. */
const point = async (page, selector) => {
  await page.locator(selector).scrollIntoViewIfNeeded();
  const r = await page.locator(selector).boundingBox(), at = [r.x + r.width / 2, r.y + r.height / 2];
  await page.mouse.move(...at);
  return at;
};
const press = async (page, selector) => page.mouse.click(...await point(page, selector));
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const themeOf = (page) => page.evaluate(() => document.documentElement.dataset.theme);
/** The menu of a phone has finished opening or shutting. */
const settled = (page) => until(page, () => !document.querySelector('.phones').getAnimations({ subtree: true }).some((a) => a instanceof CSSAnimation && a.playState !== 'finished'));

const parts = {
  /* The home page, in every language: what we make, the doors to it, what we want, who we are and how we work. */
  async home(check) {
    /** The window's picture, the word beside it and the colours behind them, at one moment. */
    const front = (page) => page.evaluate(() => ({
      show: document.querySelector('.show.now').dataset.show, word: [...document.querySelectorAll('.turns > span')].findIndex((s) => s.classList.contains('now')),
      href: document.querySelector('.front-window').getAttribute('href'), colours: document.querySelector('[data-front]').dataset.colours,
    }));
    await Promise.all(HOMES.map(async ([path, lang]) => {
      const page = await visit(path), t = copy[lang], films = [];
      page.on('request', (r) => { if (/\/film\//.test(r.url())) films.push(r.url()); });
      check(!(await page.$('#stage')) && await page.$eval('.front-window', (el) => el.getBoundingClientRect().width > 600 && getComputedStyle(el).clipPath.startsWith('polygon(evenodd')), `${path} opens with the logo as a large window`);
      check((await page.textContent('h1 .whole')) === t.home.title && await page.$$eval('.turns > span', (all) => new Set(all.map((s) => s.textContent)).size) === 4, `${path} its headline goes through four things`);
      const seen = [];
      for (const [n, tab] of ['smart-home', 'games', 'websites', 'apps', 'smart-home'].entries()) {
        await until(page, (tab) => document.querySelector('.show.now').dataset.show === tab, tab);
        const now = await front(page);
        seen.push(now.colours);
        if (now.word !== n % 4 || now.href !== `${path}${tab}/`) check(false, `${path} picture ${tab}, word ${now.word}, link ${now.href}`);
        if (n === 1) await until(page, () => { const v = document.querySelector('.show.now video'); return v.muted && !v.paused && v.currentTime > 0.2; });
        if (n === 2) await until(page, () => new DOMMatrix(getComputedStyle(document.querySelector('.show.now img')).transform).f < -10);
      }
      check(new Set(seen).size === 4 && seen[0] === seen[4], `${path} picture, word, link and colours change together, and go round`);
      check((await page.$$eval('.door a', (all) => all.map((a) => a.getAttribute('href')))).join() === TABS.map((tab) => `${path}${tab}/`).join(), `${path} five doors lead to the five pages`);
      const moves = {
        'smart-home': () => { const v = document.querySelector('[data-door="smart-home"] video'); return v.muted && !v.paused && v.currentTime > 0.2; },
        games: () => { const v = document.querySelector('[data-door="games"] video'); return v.muted && !v.paused && v.currentTime > 0.2; },
        websites: () => new DOMMatrix(getComputedStyle(document.querySelector('[data-door="websites"] .page img')).transform).f < -10,
        apps: () => document.querySelector('[data-door="apps"]').matches('.open'),
        experimental: () => { const v = document.querySelector('[data-door="experimental"] video'); return v.muted && !v.paused && v.currentTime > 0.2; },
      };
      for (const tab of TABS) {
        await page.$eval(`[data-door="${tab}"]`, (el) => el.scrollIntoView({ block: 'center' }));
        await until(page, moves[tab]);
      }
      check(true, `${path} what is behind each door moves while it is seen`);
      await page.$eval('.doors [data-pause]', (b) => b.click());
      await page.waitForTimeout(250);
      check(await page.evaluate(() => [...document.querySelectorAll('.door video')].every((v) => v.paused) && !document.querySelector('.door.open')), `${path} one button stops them all`);

      const lit = () => page.$$eval('.lit span', (all) => all.filter((s) => s.classList.contains('lit')).length), words = t.home.goals.text.split(' ').length;
      const none = await lit();
      await page.$eval('.lit', (el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.5));
      await page.waitForTimeout(200);
      const some = await lit();
      await middle(page, 'who');
      await page.waitForTimeout(200);
      check(none === 0 && some > 0 && some < words && await lit() === words, `${path} the words of What we want light up one after the other (${none}, ${some}, ${words})`);
      await page.$eval('.lit', (el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight));
      await page.waitForTimeout(200);
      check(await lit() === words, `${path} and stay lit`);
      check((await page.$$eval('.founders li', (all) => all.map((li) => li.textContent.trim()))).join() === founders.join(), `${path} names the founders`);
      const logos = await page.$$eval('.partners li', (all) => all.map((li) => Math.round((li.querySelector('img.day') ?? li).getBoundingClientRect().height)));
      check(logos.length === 2 && logos[0] === logos[1] && (await page.getAttribute('.partners a', 'href')) === links.overcode, `${path} two partners, their logos equally tall (${logos.join(', ')} px)`);

      const steps = [];
      for (const share of [0.12, 0.5, 0.95]) {
        await page.$eval('#steps', (el, share) => scrollTo(0, el.offsetTop + (el.offsetHeight - innerHeight) * share), share);
        await page.waitForTimeout(700);
        steps.push(await page.evaluate(() => {
          const r = [...document.querySelectorAll('.steps-screen')].map((el) => el.getBoundingClientRect()), track = getComputedStyle(document.querySelector('.steps'));
          return { one: r.every((q) => Math.abs(q.left - r[0].left) < 1 && Math.abs(q.top - r[0].top) < 1), top: Math.round(r[0].top), words: [...document.querySelectorAll('.steps-words')].filter((p) => Number(getComputedStyle(p).opacity) > 0.9).map((p) => p.textContent).join('|'), drawn: Number(track.getPropertyValue('--drawn')), built: Number(track.getPropertyValue('--built')) };
        }));
      }
      check(steps.every((s) => s.one && Math.abs(s.top - steps[0].top) < 2) && steps.map((s) => s.words).join() === t.home.steps.items.join(), `${path} How we work: one phone stands still, one sentence at a time`);
      check(steps[0].drawn === 0 && steps[1].drawn > 0.3 && steps[1].built === 0 && steps[2].built === 1, `${path} on it a message, the drawing, the app`);
      check(await fits(page) && page.errors.length === 0 && page.foreign.length === 0, `${path} no errors ${[...page.errors, ...page.foreign].join(' | ')}`);
      check(films.length > 1 && films.length === new Set(films).size, `${path} the logo and the doors share their films: each is fetched once`);
      await leave(page);
    }));

    const held = await visit('/');
    await point(held, '.front-mark'); // the middle of the logo is open: beside it is the picture
    const r = await held.locator('.front-window').boundingBox();
    await held.mouse.move(r.x + r.width * 0.12, r.y + r.height * 0.5);
    await held.waitForTimeout(6500);
    check((await front(held)).show === 'smart-home', 'pointing at the logo holds its picture');
    await held.mouse.click(r.x + r.width * 0.12, r.y + r.height * 0.5);
    await held.waitForURL(`${BASE}/smart-home/`);
    check(true, 'and a press opens the page it shows');
    await leave(held);

    const calm = await visit('/', { reducedMotion: 'reduce' });
    await calm.waitForTimeout(1500);
    check(await calm.isVisible('h1 .whole') && !(await calm.isVisible('.turning')) && await calm.$$eval('.show video', (all) => all.every((v) => !v.src)), 'asked for less motion: the whole sentence, a still picture');
    const phones = await calm.$$eval('.steps-screen', (all) => all.map((el) => Math.round(el.getBoundingClientRect().left)));
    check(new Set(phones).size === 3 && !(await calm.$('.waiting')), 'three phones side by side, and every word lit');
    await leave(calm);

    for (const [from, to] of [['/#control', '/smart-home/#control'], ['/fr/#cinema', '/fr/apps/#tasufra'], ['/ar/#play', '/ar/games/#play'], ['/#contact', '/#contact']]) {
      const page = await visit(from);
      await page.waitForURL(BASE + to);
      check(await page.$eval(new URL(BASE + to).hash, (el) => !!el), `the old link ${from} arrives at ${to}`);
      await leave(page);
    }
    // Every page ends with the way to reach us, and on WhatsApp the first sentence is already there.
    for (const [path, lang] of HOMES) for (const page of ['home', ...TABS]) {
      const html = await (await fetch(BASE + path + (page === 'home' ? '' : `${page}/`))).text(), tidy = (s) => s.replaceAll('&#39;', "'").replaceAll('\u00a0', ' ');
      const question = html.match(/id="contact"[^]*?<h2[^>]*>([^<]+)</)[1];
      if (tidy(question) !== tidy(copy[lang].contact.ask[page])) check(false, `${lang} ${page}: it asks "${question}"`);
      const said = new URL(html.match(/href="(https:\/\/wa\.me\/[^"]+)"/)[1].replaceAll('&#39;', "'")).searchParams.get('text');
      if (said !== copy[lang].contact.hello[page].replaceAll('\u00a0', ' ') && said !== copy[lang].contact.hello[page]) check(false, `${lang} ${page}: WhatsApp starts with "${said}"`);
    }
    check(true, 'all eighteen pages end with the way to reach us');
  },

  /* The smart home in every language, from the first screen to the last. */
  async languages(check) {
    await Promise.all(HOMES.map(async ([home, lang, dir]) => {
      const path = `${home}smart-home/`, page = await visit(path);
      for (const id of ['top', ...CHAPTERS, 'dawn', 'start', 'contact']) { await middle(page, id); await page.waitForTimeout(450); }
      check(await page.evaluate(([l, d]) => document.documentElement.lang === l && document.documentElement.dir === d, [lang, dir]), `${path} says it is ${lang}, ${dir}`);
      check(await page.evaluate(() => !('plain' in document.documentElement.dataset)), `${path} draws its 3D`);
      check((await page.$$eval('[data-rail]', (all) => all.map((a) => a.dataset.rail))).join() === CHAPTERS.join(), `${path} has its seven chapters`);
      check(!(await page.$('.phone, [data-mode-toggle], #work, #proof, #cinema, #play')), `${path} has no phone, no text mode, no chapter of projects, proof or cinema`);
      check(page.errors.length === 0, `${path} no errors ${page.errors.join(' | ')}`);
      check(page.foreign.length === 0 && (await page.textContent('[data-third-party]')) === '0', `${path} asks nothing of other companies ${page.foreign.join(' ')}`);
      await leave(page);
    }));
  },

  /* The bar: five tabs, the globe with its list, and the moon. */
  async bar(check) {
    const page = await visit('/games/');
    const tabs = await page.$$eval('.tabs a', (all) => all.map((a) => a.getAttribute('href')));
    check(tabs.join() === '/smart-home/,/games/,/websites/,/apps/,/experimental/' && await page.isVisible('.tabs a'), 'five tabs lead to the smart home, the games, the websites, the apps and the experiments');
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
    check(await themeOf(page) === 'dark' && await is(page, '[data-theme-toggle]', 'aria-pressed', 'true'), 'one tap on the moon makes it night, also after a reload');
    await page.click('[data-theme-toggle]');
    check(await themeOf(page) === 'light' && await is(page, '[data-theme-toggle]', 'aria-pressed', 'false'), 'another tap brings the day back');
    await page.click(globe);
    await page.click(`${list} a[lang="fr"]`);
    await page.waitForURL('**/fr/games/');
    check(await page.getAttribute('html', 'lang') === 'fr', 'choosing Français opens this same page in French');
    await leave(page);

    // At every width, in every language: nothing in the bar touches its neighbour, and nothing is pushed off the screen.
    await Promise.all(HOMES.map(async ([path]) => {
      const page = await visit(`${path}experimental/`), bad = []; // the longest name, and in bold: it is this page's tab
      for (const width of [320, 375, 430, 600, 768, 900, 960, 1000, 1001, 1024, 1100, 1180, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 800 });
        await page.waitForTimeout(60);
        const ok = await page.evaluate(() => {
          const parts = ['.brand', '.tabs', '.bar-end'].map((s) => document.querySelector(s)).filter((el) => el.checkVisibility()).map((el) => el.getBoundingClientRect()).sort((a, b) => a.left - b.left);
          return parts.every((r, i) => r.left >= 8 && r.right <= innerWidth - 8 && (!i || r.left - parts[i - 1].right >= 6)) && document.querySelector('.bar').scrollWidth <= document.querySelector('.bar').clientWidth;
        });
        if (!ok) bad.push(width);
      }
      check(!bad.length, `${path} the bar fits at every width ${bad.join(', ')}`);
      await leave(page);
    }));

    const french = await visit('/games/', { locale: 'fr-FR' });
    await french.click('.brand');
    await french.waitForURL(`${BASE}/`);
    check(await french.getAttribute('html', 'lang') === 'en', 'from an English page, a French device goes home in English');
    await leave(french);
  },

  /* The menu of a phone: it fills the screen, and everything is in it. */
  async menu(check) {
    const button = '.phones > summary';
    const held = (page) => page.evaluate(() => ({
      open: document.querySelector('.phones').open, inert: ['main', '.end', '.to-top'].every((s) => document.querySelector(s).inert), y: scrollY,
      // The middle of the screen and its four corners belong to the menu.
      covers: [[0.5, 0.5], [0.02, 0.01], [0.98, 0.01], [0.02, 0.99], [0.98, 0.99]].every(([x, y]) => document.elementFromPoint(innerWidth * x, innerHeight * y)?.closest('.bar')),
    }));
    await Promise.all(HOMES.map(async ([path, lang]) => {
      const phone = await visit(`${path}games/`, PHONE), t = copy[lang];
      check(await phone.isVisible('.brand') && await phone.isVisible(button) && (await phone.$$eval('.bar a, .bar button, .bar summary', (all) => all.filter((el) => el.checkVisibility()).length)) === 2, `${path} the header of a phone is the logo and one button`);
      await phone.evaluate(() => scrollTo(0, 100));
      await phone.tap(button);
      await settled(phone);
      const now = await held(phone);
      check(now.open && now.covers && now.inert, `${path} the menu fills the screen, and the page behind is out of reach`);
      await phone.mouse.move(195, 300);
      await phone.mouse.wheel(0, 600);
      await phone.waitForTimeout(150);
      check((await held(phone)).y === now.y, `${path} and stands still`);
      const hrefs = await phone.$$eval('.sheet a', (all) => all.map((a) => a.getAttribute('href')));
      check(hrefs.slice(0, 5).join() === TABS.map((tab) => `${path}${tab}/`).join() && hrefs.slice(5, 8).join() === HOMES.map(([home]) => `${home}games/`).join() && /^https:\/\/wa\.me\/\d+\?text=/.test(hrefs[8]) && /^mailto:/.test(hrefs[9]) && hrefs.length === 10,
        `${path} in it: the five pages, this page in three languages, WhatsApp and the email`);
      check((await phone.$$eval('.sheet-names a', (all) => all.map((a) => [a.textContent, getComputedStyle(a, '::after').content !== 'none', a.getAttribute('aria-current')].join()))).join(' ') === TABS.map((tab) => [t.kinds[tab].name, tab === 'games', tab === 'games' ? 'page' : ''].join()).join(' '), `${path} a dot marks the page one is on`);
      const colours = () => phone.evaluate(() => [document.querySelector('.sheet').dataset.colours, document.querySelector('.sheet').style.backgroundColor].join()), seen = [];
      for (const n of [1, 2, 3, 4, 5]) {
        await phone.hover(`.sheet-names li:nth-child(${n}) a`);
        await phone.waitForTimeout(120);
        seen.push(await colours());
      }
      check(new Set(seen).size === 5, `${path} every name gives the menu the colours of its page`);
      const bad = [];
      for (const [width, height] of [[320, 454], [320, 568], [360, 640], [375, 553], [430, 740], [600, 900], [768, 950], [1000, 700], [667, 331], [844, 340], [932, 380]]) {
        await phone.setViewportSize({ width, height });
        await phone.waitForTimeout(60);
        const wrong = await phone.evaluate(() => {
          const inside = document.querySelector('.sheet-in'), all = [...inside.querySelectorAll('a, button'), document.querySelector('.brand')].map((el) => [el.textContent.trim(), el.getBoundingClientRect()]);
          return [
            inside.scrollHeight > inside.clientHeight + 1 && 'scrolls',
            ...all.filter(([, r]) => r.left < 8 || r.right > innerWidth - 8 || r.top < 0 || r.bottom > innerHeight || r.height < 30).map(([name]) => name),
            ...all.flatMap(([a, p], i) => all.slice(i + 1).filter(([, q]) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1).map(([b]) => `${a} on ${b}`)),
          ].filter(Boolean);
        });
        if (wrong.length) bad.push(`${width}x${height}: ${wrong.join(', ')}`);
      }
      check(!bad.length, `${path} everything fits without scrolling, upright and sideways, on small phones and on tablets ${bad.join(' | ')}`);
      check(phone.errors.length === 0, `${path} no errors ${phone.errors.join(' | ')}`);
      await leave(phone);
    }));

    const phone = await visit('/websites/', PHONE);
    await phone.tap(button);
    await settled(phone);
    await phone.tap(button);
    await until(phone, () => !document.querySelector('.phones').open);
    check(!(await held(phone)).inert && !(await phone.evaluate(() => document.documentElement.classList.contains('in-menu'))), 'a second press on the button shuts it, and the page is there again');
    await phone.focus(button);
    await phone.keyboard.press('Enter');
    await settled(phone);
    await phone.keyboard.press('Tab');
    check(await phone.evaluate(() => document.activeElement.closest('.sheet-names li:first-child') !== null), 'the keyboard goes from the button to the first name');
    await phone.keyboard.press('Escape');
    await until(phone, () => !document.querySelector('.phones').open);
    check(await phone.evaluate(() => document.activeElement === document.querySelector('.phones > summary')), 'Escape shuts it and leaves the keyboard on the button');
    await phone.tap(button);
    await settled(phone);
    await phone.tap('.sheet [aria-current="page"]');
    await until(phone, () => !document.querySelector('.phones').open);
    check(phone.url() === `${BASE}/websites/`, 'the name of the page one is on only shuts it');
    await phone.tap(button);
    await settled(phone);
    await phone.tap('[data-choose="dark"]');
    const night = await themeOf(phone), pressed = await phone.$$eval('[data-choose]', (all) => all.map((b) => b.getAttribute('aria-pressed')).join());
    check(night === 'dark' && pressed === 'false,true', 'Night in the menu makes it night');
    await phone.tap('.sheet a[lang="fr"]');
    await phone.waitForURL('**/fr/websites/');
    check(await themeOf(phone) === 'dark' && !(await held(phone)).open, 'Français opens this same page in French, still at night');
    await phone.tap(button);
    await settled(phone);
    await phone.tap('.sheet-names li:nth-child(2) a');
    await phone.waitForURL('**/fr/games/');
    await phone.goBack({ waitUntil: 'load' });
    check(await fits(phone) && !(await held(phone)).open, 'a name opens its page, and on the way back the menu is shut');
    await phone.tap(button);
    await settled(phone);
    await phone.setViewportSize({ width: 1180, height: 820 });
    await until(phone, () => !document.querySelector('.phones').open);
    check(!(await held(phone)).inert && await phone.isVisible('.tabs a'), 'a tablet that is turned gets its tabs, and the page is free again');
    await leave(phone);

    const calm = await visit('/ar/apps/', { ...PHONE, reducedMotion: 'reduce' });
    await calm.tap(button);
    check((await held(calm)).covers && !(await calm.$eval('.sheet', (el) => el.getAnimations({ subtree: true }).some((a) => a instanceof CSSAnimation))), 'asked for less motion: it is simply there');
    await calm.tap(button);
    await until(calm, () => !document.querySelector('.phones').open);
    await leave(calm);

    // The 3D house is heavy. While the menu covers it, nothing of it is drawn.
    const context = await browser.newContext({ ...PHONE });
    await context.addInitScript(() => {
      window.drawn = 0;
      for (const how of ['drawArrays', 'drawElements']) {
        const own = WebGL2RenderingContext.prototype[how];
        WebGL2RenderingContext.prototype[how] = function (...args) { window.drawn++; return own.apply(this, args); };
      }
    });
    const home = await context.newPage();
    await home.goto(`${BASE}/smart-home/`, { waitUntil: 'load' });
    await until(home, () => window.drawn > 200);
    await home.tap(button);
    await settled(home);
    const before = await home.evaluate(() => window.drawn);
    await home.waitForTimeout(500);
    const during = (await home.evaluate(() => window.drawn)) - before;
    await home.tap(button);
    await until(home, (n) => window.drawn > n + 20, before);
    check(during === 0, 'on the smart home the 3D rests while the menu is open, and goes on afterwards');
    await context.close();
  },

  /* Day and night: the site is as dark as the device, unless the visitor chose, and no browser recolours it by itself. */
  async night(check) {
    const PAGES = ['/', ...TABS.map((tab) => `/${tab}/`), '/credits/', '/nothing-here/'];
    // What the page was when the first thing in it could be drawn.
    const first = () => new MutationObserver((_, me) => {
      if (!document.body) return;
      window.first = [document.documentElement.dataset.theme, getComputedStyle(document.documentElement).backgroundColor];
      me.disconnect();
    }).observe(document, { childList: true, subtree: true });
    const look = (page) => page.evaluate(() => {
      const root = getComputedStyle(document.documentElement), flow = document.querySelector('.flow');
      return { first: window.first, theme: document.documentElement.dataset.theme, scheme: root.colorScheme, ground: root.backgroundColor, flow: flow && getComputedStyle(flow).backgroundColor, ink: root.color, bar: [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.content) };
    });
    const queue = ['light', 'dark'].flatMap((device) => PAGES.map((path) => [path, device])), wrong = [];
    await Promise.all([1, 2, 3, 4].map(async () => {
      for (let job; (job = queue.shift());) {
        const [path, device] = job, context = await browser.newContext({ ...PHONE, colorScheme: device, reducedMotion: 'reduce' }), page = await context.newPage();
        await page.addInitScript(first);
        await page.goto(BASE + path, { waitUntil: 'load' });
        await page.waitForTimeout(300);
        const now = await look(page), light = Number(now.ink.match(/[\d.]+/)[0]) > (now.ink.startsWith('rgb') ? 128 : 0.5);
        const right = now.first[0] === device && (path === '/smart-home/' || now.first[1] === now.ground) && now.theme === device && now.scheme === (device === 'dark' ? 'dark' : 'light only') && (path === '/smart-home/' || light === (device === 'dark')) && (!now.flow || (now.flow === now.ground && now.bar.every((c) => c === now.ground)));
        if (!right) wrong.push(`${path} ${device}: ${JSON.stringify(now)}`);
        await context.close();
      }
    }));
    check(!wrong.length, `every page is as dark as the device from its first moment, says so to the browser, and has one ground for the strips of a phone ${wrong.join(' | ')}`);

    const page = await visit('/apps/', { colorScheme: 'dark' }), kept = () => page.evaluate(() => localStorage.getItem('ark-theme'));
    await page.click('[data-theme-toggle]');
    await page.reload({ waitUntil: 'load' });
    const own = await look(page);
    check(own.theme === 'light' && own.scheme === 'light only' && await kept() === 'light', 'whoever wants the day on a dark device keeps it');
    await page.click('[data-theme-toggle]');
    check(await themeOf(page) === 'dark' && await kept() === null, 'what the device says anyway is not kept');
    await page.emulateMedia({ colorScheme: 'light' });
    await until(page, () => document.documentElement.dataset.theme === 'light');
    check(await is(page, '[data-theme-toggle]', 'aria-pressed', 'false'), 'so the open page follows the device from day to night and back');
    await page.evaluate(() => localStorage.setItem('ark-theme', 'story'));
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.reload({ waitUntil: 'load' });
    check(await themeOf(page) === 'dark', 'the old word for the day is no choice any more');
    await leave(page);

    // Safari and others darken light pages by themselves: the header and the lines, but not the colours behind them. Here
    // Chrome does the same. Every page has to look as it does without that.
    const judge = await visit('/nothing-here/');
    const differ = (a, b) => judge.evaluate(async (two) => {
      const [p, q] = await Promise.all(two.map(async (data) => {
        const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))])), x = new OffscreenCanvas(picture.width, picture.height).getContext('2d');
        x.drawImage(picture, 0, 0);
        return x.getImageData(0, 0, picture.width, picture.height).data;
      }));
      let n = 0;
      for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 12) n++;
      return n / (p.length / 4);
    }, [a.toString('base64'), b.toString('base64')]);
    const jobs = PAGES.filter((path) => path !== '/smart-home/' && path !== '/nothing-here/').flatMap((path) => [[path, 'light'], [path, 'dark']]), touched = [];
    jobs.push(['/apps/', 'light', 'careless']);
    let control = 0;
    await Promise.all([1, 2, 3].map(async () => {
      for (let job; (job = jobs.shift());) {
        const [path, chosen, careless] = job, page = await visit(path, { ...PHONE, colorScheme: 'dark', reducedMotion: 'reduce' }), tools = await page.context().newCDPSession(page);
        await page.evaluate((chosen) => { document.documentElement.dataset.theme = chosen; scrollTo(0, 1e6); }, chosen);
        if (careless) await page.addStyleTag({ content: ':root { color-scheme: light !important }' }); // as the site was before
        await page.waitForTimeout(1700); // the header comes back
        const shot = async (enabled) => { await tools.send('Emulation.setAutoDarkModeOverride', enabled ? { enabled } : {}); await page.waitForTimeout(250); return page.screenshot(); };
        const share = await differ(await shot(false), await shot(true));
        if (careless) control = share;
        else if (share > 0.0005) touched.push(`${path} ${chosen}: ${(share * 100).toFixed(2)} %`);
        await leave(page);
      }
    }));
    check(control > 0.02, `a browser that darkens by itself would change the page if we let it (${(control * 100).toFixed(1)} % of the picture)`);
    check(!touched.length, `but it leaves every page alone, by day and by night ${touched.join(' | ')}`);

    // On a phone the words of the story go up through its picture. White letters behind white words could not be read, so they
    // make way, and come back behind them.
    const story = await visit('/smart-home/', { ...PHONE, colorScheme: 'dark' });
    /** How much of the picture shines in the place where the paragraph is, or was: at first a third down the screen. */
    const shines = async (further) => {
      await story.evaluate((further) => {
        const r = document.querySelector('#connected .head .body').getBoundingClientRect();
        window.spot ??= scrollY + (r.top + r.bottom) / 2 - innerHeight * 0.32;
        scrollTo(0, window.spot + further);
      }, further);
      await story.waitForTimeout(MAC ? 900 : 9000);
      const hide = await story.addStyleTag({ content: 'main, .bar, .to-top { opacity: 0 !important; transition: none !important }' }), shot = await story.screenshot();
      await hide.evaluate((el) => el.remove());
      return judge.evaluate(async (data) => {
        const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))])), x = new OffscreenCanvas(picture.width, picture.height).getContext('2d');
        x.drawImage(picture, 0, 0);
        const d = x.getImageData(picture.width * 0.1, picture.height * 0.26, picture.width * 0.8, picture.height * 0.12).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 330) n++;
        return n / (d.length / 4);
      }, shot.toString('base64'));
    };
    await story.evaluate(() => document.getElementById('connected').scrollIntoView());
    await story.waitForTimeout(MAC ? 1500 : 9000); // the picture is there
    const behind = await shines(0), after = await shines(330);
    check(behind < 0.004 && after > 0.03, `on a phone the picture of the story makes way for the words that pass, and comes back behind them (${(behind * 100).toFixed(1)} and ${(after * 100).toFixed(1)} % of it shines)`);
    await leave(story);
    await leave(judge);
  },

  /* Safari on an iPhone fills strips behind the clock and under its own bar with one plain colour. This Chrome takes itself
     for one, so that the page is laid out as there: whatever lies at the edges of the screen has to end in that colour. */
  async iphone(check) {
    const iphone = async (path, options = {}) => {
      const context = await browser.newContext({ ...PHONE, colorScheme: 'light', ...options }), page = await context.newPage();
      page.setDefaultTimeout(WAIT);
      page.errors = [];
      page.on('pageerror', (e) => page.errors.push(e.message));
      await page.addInitScript(() => {
        const own = CSS.supports.bind(CSS), name = WebGLRenderingContext.prototype.getUniformLocation, set = WebGLRenderingContext.prototype.uniform1f;
        CSS.supports = (...a) => a[0] === '-webkit-touch-callout' || own(...a);
        delete Element.prototype.requestFullscreen; // it has none for websites
        window.screens = new Set();
        const named = new WeakMap();
        WebGLRenderingContext.prototype.getUniformLocation = function (program, what) { const at = name.call(this, program, what); if (at) named.set(at, what); return at; };
        WebGLRenderingContext.prototype.uniform1f = function (at, v) { if (at && named.get(at) === 'uScreen') window.screens.add(v); return set.call(this, at, v); };
      });
      await page.goto(BASE + path, { waitUntil: 'load' });
      return page;
    };
    const judge = await visit('/nothing-here/');
    /** The mean colour of the first and of the last row of the screen, away from the round button. */
    const rows = async (page) => {
      const { width, height } = page.viewportSize();
      return Promise.all([0, height - 1].map(async (y) => judge.evaluate(async (data) => {
        const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))])), x = new OffscreenCanvas(picture.width, 1).getContext('2d');
        x.drawImage(picture, 0, 0);
        const all = x.getImageData(0, 0, picture.width, 1).data;
        return [0, 1, 2].map((c) => { let sum = 0; for (let i = c; i < all.length; i += 4) sum += all[i]; return sum / picture.width; });
      }, (await page.screenshot({ clip: { x: 0, y, width, height: 1 } })).toString('base64'))));
    };
    const ground = (page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), numbers = (c) => c.match(/[\d.]+/g).slice(0, 3).map((v) => (c.startsWith('color') ? v * 255 : Number(v)));
    const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 6), bars = (page) => page.$$eval('meta[name="theme-color"]', (all) => all.map((m) => m.content));
    const shown = (page, selector) => page.$$eval(selector, (all) => all.map((el) => el.checkVisibility({ visibilityProperty: true })).join());

    const page = await iphone('/games/');
    await page.waitForTimeout(1500);
    check(await page.evaluate(() => { const flow = document.querySelector('.flow'); return Math.abs(flow.clientHeight - document.body.scrollHeight) < 2 && getComputedStyle(flow).position === 'absolute' && !!document.querySelector('.grain'); }), 'the colours are as long as the page, with their grain over them');
    check(near((await rows(page))[0], numbers(await ground(page))), 'at the top they melt into the ground');
    check(await page.evaluate(() => window.screens.size === 1), `and their pattern doesn't tremble (${await page.evaluate(() => [...window.screens].join())})`);
    await page.evaluate(() => scrollTo(0, 1200));
    await page.waitForTimeout(700);
    check(await page.$eval('.bar', (el) => el.matches('.is-hidden') && el.getBoundingClientRect().top > 0), 'the header fades where it is, and never crosses the edge of the screen');
    await page.waitForTimeout(2500);
    const own = await bars(page);
    await page.tap('.phones > summary');
    await settled(page);
    await page.hover('.sheet-names li:nth-child(5) a');
    await page.waitForTimeout(1800);
    const [menu, colour] = [await rows(page), await page.$eval('.sheet', (el) => el.style.backgroundColor)], open = await bars(page);
    check(menu.every((row) => near(row, numbers(colour))) && open.join() !== own.join(), `the menu melts into its ground above and below (${colour})`);
    await page.evaluate(() => { window.panes = 0; new MutationObserver((all) => all.forEach((m) => { window.panes += [...m.addedNodes].filter((n) => n.className === 'pane').length; })).observe(document.body, { childList: true }); });
    await page.tap('.phones > summary');
    await until(page, () => !document.querySelector('.phones').open && window.panes === 1 && !document.querySelector('.pane'));
    await page.waitForTimeout(1500);
    check(await page.$eval('.sheet', (el) => getComputedStyle(el).display) === 'none' && (await bars(page)).join() === own.join(), 'shut, it is gone entirely, and the bar of the browser has the colour of the page again');
    await page.$eval('[data-film]', (el) => el.click());
    await until(page, () => document.querySelector('.film-box').open);
    check(await ground(page) === 'rgb(0, 0, 0)', 'around a film it is black');
    await page.click('[data-film-close]');
    await until(page, () => getComputedStyle(document.documentElement).backgroundColor !== 'rgb(0, 0, 0)');
    await page.$eval('#play', (el) => el.scrollIntoView({ block: 'end' }));
    check(await comes(page, () => { document.querySelector('.play-start').click(); return document.documentElement.classList.contains('playing'); }), 'the small game opens');
    await page.waitForTimeout(400);
    const sky = await page.$$eval('.play > .edge', (all) => all.map((el) => [el.style.backgroundColor, el.offsetHeight].join('/')));
    check(/^rgb\(5\d, 11\d, 1[89]\d\)\/12 rgb\(2[12]\d, 1[78]\d, 1[12]\d\)\/12$/.test(sky.join(' ')), `above the small game its sky goes on, below it its sand (${sky.join(' ')})`);
    await page.click('.play-close');
    check(await shown(page, '.play > .edge') === 'false,false' && await page.evaluate(() => window.panes === 2), 'and both go when it is shut');
    await page.evaluate(() => scrollTo(0, 1e6));
    await page.waitForTimeout(2500);
    const [last, under] = [(await rows(page))[1], await ground(page)];
    check(near(last, numbers(under)), `at the end of the page they melt into the ground as well (${last.map(Math.round)} · ${under})`);
    check(page.errors.length === 0, `no errors ${page.errors.join(' | ')}`);
    await leave(page);

    // The picture of the smart home stands still behind the page, so there Safari's strips are plain.
    for (const colorScheme of ['light', 'dark']) {
      // By day on the largest iPhone, where the end of the page is hardly longer than the screen.
      const smart = await iphone('/smart-home/', { colorScheme, ...(colorScheme === 'light' && { viewport: { width: 440, height: 860 } }) }), low = ['.edge.low', '#stage'];
      await until(smart, () => Number(getComputedStyle(document.querySelector('#stage')).opacity) === 1);
      await smart.waitForTimeout(2500);
      check(await shown(smart, '.edge') === 'true,true' && (await rows(smart)).every((row) => near(row, [6, 19, 34])), `${colorScheme}: the night over the house melts into the plain night above and below`);
      const to = (share) => smart.evaluate((share) => scrollTo(0, document.querySelector('.end').getBoundingClientRect().top + scrollY - innerHeight * share), share);
      await to(0.6);
      await smart.waitForTimeout(2500);
      check(await shown(smart, '.edge') === 'true,false' && await shown(smart, low.join()) === 'false,false', `${colorScheme}: where the colours of the end arrive nothing is fixed below`);
      // Straight from the top to the end: day and night have to go on although the 3D rests.
      await smart.reload({ waitUntil: 'load' });
      await until(smart, () => document.querySelector('[data-flow]').width > 300);
      await smart.waitForTimeout(1500);
      await smart.evaluate(() => scrollTo(0, 1e6));
      await until(smart, () => document.documentElement.classList.contains('ended'));
      await smart.waitForTimeout(2500);
      const end = await smart.evaluate(() => [Number(getComputedStyle(document.documentElement).getPropertyValue('--night')), document.querySelectorAll('.edge, #stage').length]);
      check(end[0] === (colorScheme === 'dark' ? 1 : 0) && await shown(smart, '.edge, #stage') === 'false,false,false', `${colorScheme}: at the end only the page is left, by its own light (${end})`);
      check(near((await rows(smart))[1], numbers(await ground(smart))), `${colorScheme}: and its colours melt into the ground`);
      await smart.evaluate(() => scrollTo(0, 0));
      await until(smart, () => !document.documentElement.classList.contains('ended'));
      check(await shown(smart, '.edge, #stage') === 'true,true,true' && smart.errors.length === 0, `${colorScheme}: back at the top the house is there again ${smart.errors.join(' | ')}`);
      await leave(smart);
    }
    await leave(judge);
  },

  /* The three pages of projects, in every language, on a phone. */
  async pages(check) {
    await Promise.all(HOMES.map(async ([path, lang]) => {
      for (const kind of ['games', 'websites', 'apps']) {
        const at = `${path}${kind}/`, page = await visit(at, PHONE), own = copy[lang].work.items.filter((it) => it.kind === kind);
        const found = await page.$$eval('.piece h2', (all) => all.map((h) => h.textContent.trim()));
        check(found.join() === own.map((it) => it.name).join(), `${at} shows ${found.join(', ')}`);
        const height = await page.evaluate(() => document.body.scrollHeight);
        for (let y = 0; y < height; y += 400) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(60); }
        // A page of a website that waits for its turn is fetched only when the one before it runs.
        const shown = () => [...document.querySelectorAll('.piece img:not(.with img)')].filter((i) => i.checkVisibility({ visibilityProperty: true }));
        await until(page, `(${shown})().every((i) => i.complete && i.naturalWidth > 0)`);
        const pictures = await page.evaluate(`(${shown})().map((i) => i.currentSrc.split('/').pop())`);
        check(pictures.length === { games: 12, websites: 5, apps: 35 }[kind], `${at} all ${pictures.length} pictures load`);
        if (kind === 'websites') check(pictures.every((src) => src.includes('-phone.') && (/clean-team|larkab/.test(src) || src.includes(`-${lang}-`) || (src.includes('overcode-1-phone') && lang !== 'fr'))), `${at} they are the sites as a phone shows them, in the language of the page`);
        check(await fits(page) && !(await page.$('#stage')) && page.errors.length === 0 && page.foreign.length === 0, `${at} fits a phone, no 3D, no errors ${[...page.errors, ...page.foreign].join(' | ')}`);
        const bar = await page.locator('.bar').boundingBox();
        check(bar.x >= 0 && bar.x + bar.width <= 390, `${at} nothing pushes the header off the screen`);
        const bare = await page.$$eval('.piece:not(:has(.piece-label))', (all) => all.map((c) => c.dataset.piece));
        if (kind === 'websites') {
          await page.setViewportSize({ width: 320, height: 640 });
          check(await page.$$eval('.piece', (all) => all.every((c) => {
            const a = c.querySelector('.piece-label'), b = c.querySelector('[data-pause]'), text = document.createRange();
            text.selectNodeContents(a);
            const r = text.getBoundingClientRect(), s = b.getBoundingClientRect();
            return r.left >= 0 && r.right <= innerWidth && (r.right <= s.left || r.left >= s.right || r.bottom <= s.top || r.top >= s.bottom);
          })), `${at} on the narrowest phone no label lies under the pause button`);
        }
        check(bare.join() === { games: 'untitled', websites: '', apps: 'ark-home,tasufra,seken,drive,elwessit,livrar' }[kind], `${at} without a label: ${bare.join() || 'none'}`);
        await leave(page);
      }
    }));
  },

  /* The apps: two phones slide out beside the one in the middle, and three rise out of a bag, for the pointer, the keyboard
     and a finger. */
  async apps(check) {
    /** The three phones of a card, from left to right: how far they reach, and whether they are straight and equally tall. */
    const look = (page, id) => page.$eval(`[data-piece="${id}"] .trio`, (trio) => {
      const all = [...trio.children].map((el) => ({ r: el.getBoundingClientRect(), m: new DOMMatrix(getComputedStyle(el).transform) })).sort((a, b) => a.r.left - b.r.left);
      const [a, b, c] = all.map(({ r }) => r);
      return {
        reach: (c.right - a.left) / b.width,
        apart: b.left - a.right > 4 && c.left - b.right > 4,
        straight: all.every(({ m }) => Math.abs(m.b) < 1e-6 && Math.abs(m.c) < 1e-6),
        even: Math.max(a.height, b.height, c.height) - Math.min(a.height, b.height, c.height) < 1 && Math.abs(a.top - c.top) < 1 && Math.abs(a.top - b.top) < 1,
        height: b.height,
      };
    });
    /** The bag: how far its phones are out (in widths of a phone), and which picture each one shows (counted from 1). */
    const bag = (page) => page.$eval('[data-piece="tasufra"] .bag', (el) => {
      const phones = [...el.querySelectorAll('.phone')], rim = el.querySelector('.leather:last-child').getBoundingClientRect();
      const all = phones.map((p) => p.getBoundingClientRect()), names = phones.map((p) => p.querySelector('p'));
      return {
        out: (rim.top - all[0].top) / all[0].width,
        even: all.every((r) => Math.abs(r.top - all[0].top) < 1 && Math.abs(r.height - all[0].height) < 1 && r.left > rim.left && r.right < rim.right),
        apart: Math.abs(all[1].left - all[0].left) > all[0].width && Math.abs(all[2].left - all[1].left) > all[0].width,
        named: names.every((n) => getComputedStyle(n).opacity === '1'),
        clear: ((bar) => bar.top >= 0 && names[0].getBoundingClientRect().top > bar.bottom)(document.querySelector('.bar').getBoundingClientRect()),
        shows: phones.map((p) => [...p.querySelectorAll('img')].findLastIndex((i) => getComputedStyle(i).opacity === '1') + 1),
      };
    });
    const isOut = (b) => b.out > 1.1 && b.even && b.apart && b.named;
    const own = copy.en.work.items.filter((it) => it.kind === 'apps').map((it) => it.id), single = ['drive', 'elwessit', 'livrar'];

    const page = await visit('/apps/'), heights = [];
    await page.mouse.move(5, 400);
    for (const id of own.filter((id) => id !== 'tasufra')) {
      const trio = `[data-piece="${id}"] .trio`;
      await page.locator(trio).scrollIntoViewIfNeeded();
      if (single.includes(id)) {
        heights.push(await page.$eval(`${trio} img`, (el) => el.getBoundingClientRect().height));
        check(await page.$eval(trio, (el) => el.children.length === 1 && el.tabIndex === -1), `${id}: one phone, and no stop for the keyboard where nothing opens`);
        continue;
      }
      const shut = await look(page, id);
      await point(page, trio);
      await page.waitForTimeout(800);
      const open = await look(page, id);
      if (id !== 'ark-home') heights.push(open.height);
      check(shut.reach < 1.5 && open.reach > 3 && open.apart && open.straight && open.even, `${id}: pointed at, two phones slide out and stand beside it, straight and equally tall (${shut.reach.toFixed(2)} → ${open.reach.toFixed(2)})`);
      if (id === 'diwan') check(await page.$eval('[data-piece="warsh"] .trio', (el) => Number(getComputedStyle(el).opacity)) < 0.6, 'the other apps dim meanwhile');
      if (links[id]) check(await page.$eval(trio, (el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).closest('a')?.href; }) === links[id], `a press on the phones of ${id} opens its page in the App Store`);
      await page.mouse.move(5, 5);
    }
    check(Math.max(...heights) - Math.min(...heights) < 2, `all phones under the bag are equally tall (${heights.map(Math.round).join(', ')} px)`);
    const stores = await page.$$eval('[data-piece="diwan"] .stores a', (all) => all.map((a) => { const r = a.getBoundingClientRect(); a.scrollIntoView({ block: 'center' }); const s = a.getBoundingClientRect(); return [a.href, document.elementFromPoint(s.x + s.width / 2, s.y + s.height / 2) === a, r.height >= 44]; }));
    check(stores.length === 2 && stores[0][0] === links.diwan && stores[1][0] === android.diwan && stores.flat().every(Boolean), 'Diwan: App Store and Google Play side by side, each a button of its own');
    await page.focus('[data-piece="seken"] .trio');
    await page.waitForTimeout(800);
    check((await look(page, 'seken')).apart, 'the keyboard opens them too, also without a link');
    await leave(page);

    // The bag. Its pictures change by the clock, so they are looked at in the middle of each one's turn.
    const desk = await visit('/apps/', { viewport: { width: 1440, height: 900 } });
    // From below: the header steps aside on the way down and is there on the way up.
    const up = async (page) => { await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(300); await page.$eval('[data-piece="tasufra"]', (el) => el.scrollIntoView({ block: 'center' })); };
    await up(desk);
    await desk.mouse.move(5, 5);
    await desk.waitForTimeout(800);
    const shut = await bag(desk);
    check(shut.out > 0.3 && shut.out < 0.8 && !shut.named, `Tasufra: three phones look out of a closed bag (${shut.out.toFixed(2)})`);
    await point(desk, '[data-piece="tasufra"] .bag');
    await desk.waitForTimeout(1200);
    const out = await bag(desk);
    check(isOut(out) && out.clear, `pointed at, they rise out of it, each with its name, clear of the header (${out.out.toFixed(2)})`);
    /** Stops the pictures at one moment after the pointer came, and says which one each phone shows. */
    const after = (page, ms) => page.$eval('.bag', (el, ms) => el.getAnimations({ subtree: true }).filter((a) => a.animationName === 'next-picture').forEach((a) => { a.pause(); a.currentTime = ms; }), ms).then(() => bag(page)).then((b) => b.shows.join(''));
    const turns = [await after(desk, 1000), await after(desk, 3100), await after(desk, 5400), await after(desk, 7200)];
    check(turns.join() === '111,222,333,111', `each phone goes once through its three pictures and is back at the first (${turns.join(', ')})`);
    await desk.mouse.move(5, 5);
    await desk.focus('[data-piece="tasufra"] .bag');
    await desk.waitForTimeout(1200);
    check(isOut(await bag(desk)), 'the keyboard opens the bag too');
    await leave(desk);

    const phone = await visit('/ar/apps/', PHONE);
    const centre = (id) => phone.$eval(`[data-piece="${id}"]`, (el) => el.scrollIntoView({ block: 'center' }));
    const opened = (id) => until(phone, (id) => [...document.querySelectorAll('.piece.open')].map((c) => c.dataset.piece).join() === id, id);
    await up(phone);
    await opened('tasufra');
    await phone.waitForTimeout(1200);
    const held = await bag(phone);
    check(isOut(held) && held.clear && await fits(phone), 'on a phone the bag opens in the middle of the screen');
    check(await after(phone, 3100) === '222', 'and its pictures change there too');
    await centre('seken');
    await opened('seken');
    await phone.waitForTimeout(800);
    const open = await look(phone, 'seken');
    check(open.apart && open.straight && open.even && await fits(phone), 'the app in the middle of the screen opens, and the last one closes');
    await leave(phone);

    const droid = await visit('/apps/', { ...PHONE, userAgent: 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' });
    await until(droid, (href) => document.querySelector('[data-piece="jaavar"] h2 a').href === href, android.jaavar);
    check(await droid.$eval('[data-piece="warsh"] h2 a', (a) => a.href) === links.warsh, 'on an Android phone the phones of an app lead to Google Play, if it is there');
    await leave(droid);

    const calm = await visit('/apps/', { reducedMotion: 'reduce' });
    check((await look(calm, 'seken')).apart && isOut(await bag(calm)), 'asked for less motion: the phones stand side by side, and out of the bag, from the start');
    await point(calm, '[data-piece="tasufra"] .bag');
    check(await calm.$eval('.bag', (el) => el.getAnimations({ subtree: true }).length) === 0, 'and their pictures stay');
    await leave(calm);
  },

  /* The colours that flow behind the pages: they belong to what is being looked at, and rest when asked to. */
  async flow(check) {
    /** The mean colour of what the background shows right now. */
    const mean = async (page, x = 0) => {
      const shot = (await page.screenshot({ clip: { x, y: 200, width: 30, height: 400 }, scale: 'css' })).toString('base64');
      return page.evaluate(async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const c = document.createElement('canvas').getContext('2d');
        c.canvas.width = c.canvas.height = 1;
        c.drawImage(image, 0, 0, 1, 1);
        return [...c.getImageData(0, 0, 1, 1).data.slice(0, 3)];
      }, shot);
    };
    const page = await visit('/apps/', { viewport: { width: 1280, height: 800 } });
    await page.mouse.move(640, 60);
    await page.waitForTimeout(1500);
    const [r, , b] = await mean(page);
    check(b > r + 20, `Ark Home is blue (${r}, ${b})`);
    await page.$eval('#tasufra', (el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(2500);
    const warm = await mean(page);
    check(warm[0] > warm[2] + 40, `Tasufra is warm (${warm})`);
    await page.$eval('#diwan', (el) => el.scrollIntoView({ block: 'center' }));
    await point(page, '#warsh .trio');
    await page.waitForTimeout(2500);
    const green = await mean(page);
    check(green[1] > green[0] + 10, `of two side by side the one pointed at decides: Warsh is green (${green})`);
    check(page.errors.length === 0, `no errors ${page.errors.join(' | ')}`);
    await leave(page);

    for (const [path, id] of [['/games/', 'belote'], ['/websites/', 'larkab']]) {
      const page = await visit(path);
      await page.mouse.move(640, 5);
      await page.$eval(`#${id}`, (el) => el.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(2500);
      const ground = () => page.evaluate(() => document.documentElement.style.backgroundColor);
      const own = await page.$eval(`#${id}`, (el) => { // its first colour with some of its second
        const [one, two] = el.dataset.colours.split(',');
        return `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(one.slice(i, i + 2), 16) * 0.6 + parseInt(two.slice(i, i + 2), 16) * 0.4)).join(', ')})`;
      }), here = await ground(), one = await mean(page);
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(2500);
      const top = await ground(), two = await mean(page);
      check(here === own && top !== own && one.join() !== two.join() && page.errors.length === 0, `${path} the colours are those of ${id}, and others at the top (${here} ${one} · ${top} ${two}) ${page.errors.join(' | ')}`);
      await leave(page);
    }
    // The smart home has them only at its end, on a canvas of their own.
    const smart = await visit('/ar/smart-home/');
    check(await smart.$$eval('[data-flow]', (all) => all.length === 1 && !!all[0].closest('.end')) && !(await smart.evaluate(() => document.documentElement.style.backgroundColor)), 'the smart home keeps its own sky, with colours only at its end');
    await smart.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await smart.waitForTimeout(1200);
    const end = await mean(smart);
    check(Math.max(...end) - Math.min(...end) > 30 && smart.errors.length === 0, `and there they flow (${end}) ${smart.errors.join(' | ')}`);
    await leave(smart);

    const calm = await visit('/fr/apps/', { reducedMotion: 'reduce' });
    await calm.waitForTimeout(600);
    const strip = { clip: { x: 0, y: 300, width: 40, height: 300 } };
    const one = await calm.screenshot(strip);
    await calm.waitForTimeout(900);
    check(one.equals(await calm.screenshot(strip)), 'asked for less motion: the colours stand still');
    await leave(calm);

    const nojs = await visit('/apps/', { javaScriptEnabled: false });
    check((await nojs.$eval('.flow', (el) => getComputedStyle(el).backgroundImage)).includes('radial-gradient'), 'without JavaScript there is a still gradient');
    await leave(nojs);
  },

  /* The websites: a window in which the pages scroll by, one after the other. */
  async windows(check) {
    const card = (id, inside = '') => `[data-piece="${id}"] ${inside}`;
    const centre = (page, id) => page.$eval(card(id, '.window'), (el) => el.scrollIntoView({ block: 'center' }));
    /** The page now in the window (counted from 1), and how far it has scrolled. */
    const now = (page, id) => page.$eval(card(id), (c) => {
      const all = [...c.querySelectorAll('.page')], on = all.findIndex((p) => p.classList.contains('now'));
      return { page: on + 1, y: -new DOMMatrix(getComputedStyle(all[on].querySelector('img')).transform).f, key: [...c.querySelectorAll('[data-key]')].findIndex((k) => k.ariaPressed === 'true') + 1 };
    });
    const scrolls = (page, id) => until(page, (s) => document.querySelector(s) && new DOMMatrix(getComputedStyle(document.querySelector(s)).transform).f < -40, card(id, '.page.now img'));
    const reaches = (page, id, n) => until(page, ([s, n]) => [...document.querySelectorAll(s)].findIndex((p) => p.classList.contains('now')) === n - 1, [card(id, '.page'), n]);
    /** Lets the time pass quickly until the page in the window has reached its end and the next one is there. In small steps:
        with one large one the next page would already be on its way down. */
    const finish = async (page, id) => {
      const { page: was } = await now(page, id);
      for (let i = 0; i < 60 && (await now(page, id)).page === was; i++) await page.clock.runFor(400);
    };

    const page = await visit('/websites/', { clock: true });
    await centre(page, 'k-world');
    await scrolls(page, 'k-world');
    check((await now(page, 'k-world')).page === 1, 'K-world: its first page scrolls down by itself');
    check(await page.$eval(card('k-world', '.page.now img'), (img) => img.getAnimations().length) === 0, 'moved by the script: Safari shows a page moved by a CSS animation only down to where it was at the start');
    await page.click(card('k-world', '[data-pause]'));
    await page.waitForTimeout(100);
    const before = await now(page, 'k-world');
    await page.waitForTimeout(500);
    check((await now(page, 'k-world')).y === before.y, 'its button stops it');
    await page.click(card('k-world', '[data-pause]'));
    await until(page, ([s, y]) => -new DOMMatrix(getComputedStyle(document.querySelector(s)).transform).f > y, [card('k-world', '.page.now img'), before.y + 5]);
    check(true, 'and lets it go on');
    for (const n of [2, 3, 1]) {
      await finish(page, 'k-world');
      await reaches(page, 'k-world', n);
      const at = await now(page, 'k-world');
      check(at.key === n && at.y < 40, `at the end of a page the next one slides in, from its top, and its name lights up (${n})`);
    }
    await page.click(card('k-world', '[data-key]:nth-child(3)'));
    await reaches(page, 'k-world', 3);
    await scrolls(page, 'k-world');
    check((await now(page, 'k-world')).key === 3, 'a press on a name goes to that page');
    await page.click(card('k-world', '[data-key]:nth-child(2)'));
    await page.click(card('k-world', '[data-key]:nth-child(1)'));
    await page.waitForTimeout(900);
    const last = await now(page, 'k-world');
    check(last.page === 1 && last.key === 1, 'two quick presses end where the second one went');
    const hit = await page.evaluate(([w, k]) => {
      const at = (el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); };
      return [at(document.querySelector(w)).closest('a')?.href, !!at(document.querySelector(k)).closest('[data-key]')];
    }, [card('k-world', '.window'), card('k-world', '[data-key]')]);
    check(hit[0] === 'https://k-world.beauty/' && hit[1], 'a press on the window opens the site, a press on a name doesn\'t');
    await centre(page, 'clean-team');
    await scrolls(page, 'clean-team');
    const ways = []; // where the page is after half its time, and three halves more
    for (let i = 0; i < 4; i++) { await page.clock.runFor(6_600); ways.push(Math.round((await now(page, 'clean-team')).y)); }
    check(!(await page.$(card('clean-team', '[data-key]'))) && ways[0] > 300 && ways[1] > ways[0] + 300 && ways[2] < ways[1] - 300 && ways[3] < ways[2] - 300, `Clean Team: its one page scrolls down, then up again (${ways.join(', ')} px)`);
    check(page.errors.length === 0 && page.foreign.length === 0, `no errors ${[...page.errors, ...page.foreign].join(' | ')}`);
    await leave(page);

    const phone = await visit('/ar/websites/', { ...PHONE, clock: true });
    await centre(phone, 'sqs');
    await scrolls(phone, 'sqs');
    const side = await phone.$eval(card('sqs', '.page:not(.now)'), (p) => new DOMMatrix(getComputedStyle(p).transform).e);
    await finish(phone, 'sqs');
    await reaches(phone, 'sqs', 2);
    const box = await phone.locator(card('sqs', '.window')).boundingBox();
    check(side < 0 && box.height > box.width && (await phone.$eval(card('sqs', '.page.now img'), (i) => i.currentSrc)).includes('page-sqs-2-ar-phone'), 'on a phone, right to left: an upright window, and the next page comes from the left');
    await leave(phone);

    const calm = await visit('/websites/', { reducedMotion: 'reduce', clock: true });
    await centre(calm, 'k-world');
    await calm.waitForTimeout(400);
    await calm.clock.runFor(5_000);
    check((await now(calm, 'k-world')).y === 0, 'asked for less motion: nothing scrolls by itself');
    await calm.click(card('k-world', '[data-key]:nth-child(2)'));
    await reaches(calm, 'k-world', 2);
    check((await now(calm, 'k-world')).y === 0, 'but a press on a name still changes the page');
    await calm.click(card('k-world', '[data-pause]'));
    await scrolls(calm, 'k-world');
    check(true, 'and its button starts it');
    await leave(calm);

    const thrifty = await browser.newContext({ viewport: { width: 1280, height: 800 } }), saver = await thrifty.newPage(), got = [];
    saver.setDefaultTimeout(WAIT);
    await saver.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
    saver.on('request', (r) => got.push(r.url().split('/').pop()));
    for (const kind of ['websites', 'games']) {
      await saver.goto(`${BASE}/${kind}/`, { waitUntil: 'load' });
      await saver.locator('.piece').first().scrollIntoViewIfNeeded();
      await saver.waitForTimeout(500);
    }
    check(got.some((f) => f.startsWith('page-k-world-1')) && !got.some((f) => /^page-k-world-2|\.mp4/.test(f)), 'with a data saver no second page and no clip is downloaded');
    await thrifty.close();
  },

  /* The games: four strips. The open one plays a silent scene, a press on it opens the whole film with sound. */
  async games(check) {
    const page = await visit('/games/'), ids = copy.en.work.items.filter((it) => it.kind === 'games').map((it) => it.id);
    if (!(await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"')))) {
      console.log('skip games: this browser has no H.264');
      return leave(page);
    }
    const strip = (id, n) => `[data-piece="${id}"] .strip:nth-child(${n})`;
    const centre = (page, id) => page.$eval(`[data-piece="${id}"] .strips`, (el) => el.scrollIntoView({ block: 'center' }));
    const runs = (page, selector, from = 0.2) => until(page, ([s, from]) => { const v = document.querySelector(s); return !v.paused && v.currentTime > from; }, [selector, from]);
    const isOpen = (page, id, n) => until(page, (s) => { const el = document.querySelector(s); return el.classList.contains('open') && el.ariaPressed === 'true' && el.parentElement.querySelectorAll('.open').length === 1; }, strip(id, n));
    /** Jumps to the last moment of a clip instead of waiting for it. */
    const finish = (page, selector) => page.$eval(selector, (v) => { v.currentTime = v.duration - 0.15; });

    for (const id of ids) {
      await centre(page, id);
      for (const n of [1, 2, 3, 4]) {
        await isOpen(page, id, n);
        await runs(page, `${strip(id, n)} video`);
        const clip = await page.$eval(`${strip(id, n)} video`, (v) => ({ quiet: v.muted, long: v.duration }));
        if (!clip.quiet || clip.long > 5) check(false, `${id}: strip ${n} plays ${clip.long} s, muted: ${clip.quiet}`);
        await finish(page, `${strip(id, n)} video`);
      }
      await isOpen(page, id, 1);
      check(true, `${id}: its four strips open and play by themselves, one after the other, and start again`);
    }
    await centre(page, 'belote');
    await page.hover(strip('belote', 3));
    await isOpen(page, 'belote', 3);
    await runs(page, `${strip('belote', 3)} video`);
    await finish(page, `${strip('belote', 3)} video`);
    await until(page, (s) => { const v = document.querySelector(s); return !v.paused && v.currentTime > 0.1 && v.currentTime < 2; }, `${strip('belote', 3)} video`);
    check(await is(page, strip('belote', 3), 'aria-pressed', 'true'), 'a strip opens when it is pointed at, and plays again as long as the pointer stays');
    const wide = await page.$$eval('[data-piece="belote"] .strip', (all) => all.map((s) => Math.round(s.getBoundingClientRect().width)));
    check(wide[2] > 5 * wide[0] && wide[0] === wide[1], `the open one is wide, the others narrow (${wide.join(', ')} px)`);
    await page.mouse.move(5, 5);
    await page.click('[data-piece="belote"] [data-pause]');
    await page.waitForTimeout(200);
    check(await page.$$eval('[data-piece="belote"] video', (all) => all.every((v) => v.paused)), 'its button stops it');
    await page.click('[data-piece="belote"] [data-pause]');
    await runs(page, '[data-piece="belote"] .strip.open video');
    await page.focus(strip('belote', 1));
    await page.keyboard.press('Tab');
    await isOpen(page, 'belote', 2);
    await page.keyboard.press('Tab');
    await isOpen(page, 'belote', 3);
    check(true, 'the keyboard goes from strip to strip and opens each');
    check(page.errors.length === 0, `no errors ${page.errors.join(' | ')}`);
    await leave(page);

    const phone = await visit('/fr/games/', PHONE);
    await centre(phone, 'untitled');
    await isOpen(phone, 'untitled', 1);
    const tall = () => phone.$eval('[data-piece="untitled"] .strips', (el) => el.getBoundingClientRect().height);
    const height = await tall();
    await phone.tap(strip('untitled', 3));
    await isOpen(phone, 'untitled', 3);
    await runs(phone, `${strip('untitled', 3)} video`);
    await phone.waitForTimeout(500); // until the strips have come to rest
    const flat = await phone.$$eval('[data-piece="untitled"] .strip', (all) => all.map((s) => Math.round(s.getBoundingClientRect().height)));
    check(!(await phone.$('dialog[open]')) && Math.abs(await tall() - height) < 1.5 && flat[2] > 3 * flat[0], `on a phone the strips lie one above the other, a tap opens one, and nothing below them moves (${flat.join(', ')} px)`);
    await finish(phone, `${strip('untitled', 3)} video`);
    await isOpen(phone, 'untitled', 4);
    await phone.$eval(strip('untitled', 4), (el) => el.click()); // a finger that comes down just as the strip opens by itself
    check(!(await phone.$('dialog[open]')), 'a finger that comes down just as a strip opens by itself does not start the film');
    await phone.waitForTimeout(800);
    await phone.tap(strip('untitled', 4));
    await runs(phone, '[data-film-box] video');
    check(await phone.$eval('[data-film-box] video', (v) => !v.muted), 'a tap on the open one starts the film, with sound');
    await leave(phone);

    const calm = await visit('/games/', { reducedMotion: 'reduce' });
    await centre(calm, 'ichir');
    await calm.waitForTimeout(500);
    check(await calm.$$eval('.strip video', (all) => all.every((v) => !v.src)), 'asked for less motion: no clip starts, none is even fetched');
    await calm.hover(strip('ichir', 4));
    await isOpen(calm, 'ichir', 4);
    check(!(await calm.$('dialog[open]')) && await calm.$eval(`${strip('ichir', 4)} video`, (v) => !v.src), 'but a strip still opens, with its still picture');
    await leave(calm);
  },

  /* The films of the games: whole, with sound, one after another. */
  async films(check) {
    const page = await visit('/games/');
    if (!(await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"')))) {
      console.log('skip films: this browser has no H.264');
      return leave(page);
    }
    const runs = (selector) => until(page, (s) => { const v = document.querySelector(s); return !v.paused && v.currentTime > 0.3; }, selector);
    for (const [id, way] of [['ichir', '.strips'], ['untitled', '.piece-words'], ['belote', '.strips']]) {
      const card = `[data-piece="${id}"]`;
      await page.$eval(card, (el) => el.scrollIntoView({ block: 'center' }));
      await runs(`${card} .strip.open video`);
      if (way === '.strips') { // the pointer opens the strip it lands on; the press then starts the film
        await page.hover(`${card} .strip:nth-child(2)`);
        await page.locator(`${card} .strip:nth-child(2).open`).waitFor();
        await page.waitForTimeout(600);
        await press(page, `${card} .strip:nth-child(2)`);
      } else await press(page, `${card} ${way}`);
      const before = await page.$eval('[data-film-box] video', (v) => v.readyState);
      await runs('[data-film-box] video');
      const film = await page.$eval('[data-film-box] video', (v) => ({ sound: !v.muted && v.volume > 0, long: Math.round(v.duration) }));
      const said = Number((await page.textContent(`#${id}-note`)).match(/\d+/)[0]);
      check(before === 0 && film.sound && film.long === said && await page.$eval('[data-film-box]', (d) => d.open), `${id}: a press on its ${way === '.strips' ? 'open strip' : 'words'} opens its whole film (${film.long} s, as its card says) with sound`);
      check(await page.$$eval('.strip video', (all) => all.every((v) => v.paused)), `${id}: the strips wait meanwhile`);
      if (id === 'untitled') await page.keyboard.press('Escape');
      else await page.click('[data-film-close]');
      await until(page, () => { const d = document.querySelector('[data-film-box]'); return !d.open && d.querySelector('video').paused; });
      await until(page, () => [...document.querySelectorAll('.strip video')].some((v) => !v.paused));
      check(true, `${id}: closing it stops it, and the strips go on`);
    }
    check(page.errors.length === 0, `no errors ${page.errors.join(' | ')}`);
    await leave(page);
  },

  /* The experiments: the tab in every language, by mouse and by finger, and the hands behind its button. */
  async hands(check) {
    const film = () => { const v = document.querySelector('.lab video'); return !v.paused && v.currentTime > 0.2; };
    await Promise.all(HOMES.map(async ([path, lang, dir]) => {
      const at = `${path}experimental/`, finger = lang !== 'en', page = await visit(at, finger ? PHONE : {}), t = copy[lang].lab, asked = [];
      page.on('request', (r) => { if (new URL(r.url()).pathname.startsWith('/hands/')) asked.push(r.url()); });
      check((await page.textContent('.lab h2')) === t.hands.name && (await page.$$eval('.next .offers h3', (all) => all.map((h) => h.textContent))).join() === t.next.items.map((it) => it.title).join(), `${at} shows the hands, and what comes next for them`);
      check(await fits(page) && !(await page.$('#stage')), `${at} fits the screen, no 3D`);
      if (await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"'))) {
        await page.$eval('.lab .view', (el) => el.scrollIntoView({ block: 'center' }));
        await until(page, film);
        await page.$eval('.lab [data-pause]', (b) => b.click());
        await until(page, () => document.querySelector('.lab video').paused);
        check(true, `${at} their film goes round while it is seen, and its button stops it`);
      }
      check(!asked.length, `${at} the hands themselves are not asked for before somebody wants them`);
      const button = '.lab .piece .btn.primary';
      await page.locator(button).scrollIntoViewIfNeeded();
      await (finger ? page.tap(button) : page.click(button));
      await page.waitForURL(`${BASE}/hands/${lang === 'en' ? '' : `${lang}/`}`);
      await until(page, () => window.hands?.ready);
      check(await page.evaluate(([l, d]) => document.documentElement.lang === l && document.documentElement.dir === d && !document.querySelector('#copy, #rate'), [lang, dir]), `${at} its button opens them in the same language, without the tools of the workshop`);
      const spot = await page.evaluate(() => { // a place on a card of the fan, where nothing lies over it
        for (let y = innerHeight * 0.2; y < innerHeight * 0.9; y += 6) for (let x = 8; x < innerWidth - 8; x += 6) {
          const id = hands.cardAt(x, y, 0);
          if (id !== null && hands.cardAt(x + 8, y + 8, 0) === id && document.elementFromPoint(x + 4, y + 4)?.id === 'view') return [x + 4, y + 4];
        }
      });
      await (finger ? page.touchscreen.tap(...spot) : page.mouse.click(...spot));
      await until(page, () => hands.play.fan.count === 7 && hands.play.table.length === 1);
      check(true, `${at} a ${finger ? 'tap' : 'click'} on a card plays it`);
      check(page.errors.length === 0 && page.foreign.length === 0, `${at} no errors ${[...page.errors, ...page.foreign].join(' | ')}`);
      await (finger ? page.tap('#home') : page.click('#home'));
      await page.waitForURL(BASE + at);
      check(true, `${at} and the arrow leads back`);
      await leave(page);
    }));

    /** Words and buttons that lie on one another. Words can stick out of their box; headlines are measured by theirs, since big letters bring empty space along. */
    const crossed = () => {
      const all = [...document.querySelectorAll('.lab :is(h1, h2, h3, p, .meta, .btn)')].filter((e) => e.checkVisibility()).map((e) => {
        const words = document.createRange(); words.selectNodeContents(e);
        return [e, (e.matches('.btn, h1, h2, h3') ? e : words).getBoundingClientRect()];
      });
      return all.flatMap(([a, p], i) => all.slice(i + 1).filter(([b, q]) => !a.contains(b) && !b.contains(a)
        && Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1)
        .map(([b]) => `${innerWidth}: ${[a, b].map((e) => (e.ariaLabel || e.textContent).trim().slice(0, 24)).join(' / ')}`));
    };
    await Promise.all(HOMES.map(async ([path]) => {
      const page = await visit(`${path}experimental/`, { reducedMotion: 'reduce' }), found = [];
      for (const width of [320, 360, 393, 430, 600, 760, 761, 900, 1024, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        if (!(await fits(page))) found.push(`${width}: wider than the screen`);
        found.push(...await page.evaluate(crossed));
      }
      check(!found.length, `${path}experimental/ no words lie on others, at any width ${found.join(', ')}`);
      await leave(page);
    }));

    const small = await visit('/hands/fr/', { ...PHONE, viewport: { width: 320, height: 568 } }), swipe = await small.context().newCDPSession(small);
    await until(small, () => window.hands?.ready);
    await small.tap('#t-moves');
    const free = () => document.getElementById('panel').getBoundingClientRect().top - document.getElementById('hide').getBoundingClientRect().bottom;
    const ends = () => { const all = [...document.querySelectorAll('#panel button')].filter((e) => e.checkVisibility()); return all.at(-1).getBoundingClientRect().bottom <= document.getElementById('panel').getBoundingClientRect().bottom; };
    const room = await small.evaluate(free), hidden = !(await small.evaluate(ends));
    await swipe.send('Input.synthesizeScrollGesture', { x: 160, y: 470, yDistance: -340, gestureSourceType: 'touch' });
    check(room > 150 && hidden && await small.evaluate(ends), `on the smallest phone the buttons leave room for the hands (${Math.round(room)} px), and a swipe reaches the last of them`);
    await leave(small);

    const calm = await visit('/experimental/', { reducedMotion: 'reduce' });
    await calm.$eval('.lab .view', (el) => el.scrollIntoView({ block: 'center' }));
    await calm.waitForTimeout(500);
    check(await calm.$eval('.lab video', (v) => !v.src), 'asked for less motion: the film is not even fetched, its still picture stays');
    await leave(calm);
    const nojs = await visit('/experimental/', { javaScriptEnabled: false });
    check(await nojs.isVisible('.lab .view img') && await nojs.isVisible('.lab .piece .btn.primary') && !(await nojs.isVisible('.lab [data-pause]')), 'without JavaScript everything is there to read, and no button that would do nothing');
    await leave(nojs);
  },

  /* The villa: cut the cloud (04), then tap its rooms and its gate (05). */
  async villa(check) {
    const page = await visit('/smart-home/');
    const night = () => page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--night')));
    await until(page, () => document.documentElement.style.getPropertyValue('--night') !== '');
    check(await night() > 0.95, 'the smart home opens with the villa at night');
    await middle(page, 'rented');
    await until(page, () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--night')) < 0.05);
    check(true, 'its story begins by day');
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

    const phone = await visit('/ar/smart-home/', PHONE);
    await middle(phone, 'control');
    await until(phone, () => document.querySelector('[data-scene-preset="arrive"]').getAttribute('aria-pressed') === 'true');
    await roofOff(phone);
    await tap(phone, 'courtyard', 26);
    check(!(await on(phone, 'courtyard')) && await on(phone, 'living'), 'on a phone, right to left: a tap on the pool turns off the garden alone');
    await leave(phone);
  },

  /* The chapters, as small lines at the edge of the screen. */
  async rail(check) {
    await Promise.all(['/smart-home/', '/ar/smart-home/'].map(async (path) => {
      const page = await visit(path);
      await middle(page, 'control');
      await until(page, () => document.querySelector('[data-rail="control"]').classList.contains('on'));
      const hidden = await page.$$eval('.rail a', (all) => all.every((a) => { // a point on every name, away from its line
        const r = a.getBoundingClientRect(), x = document.dir === 'rtl' ? r.right - 12 : r.left + 12;
        return !document.elementFromPoint(x, r.top + r.height / 2)?.closest('.rail');
      }));
      check(hidden, `${path} the hidden names let presses through, to the villa behind them`);
      const r = await page.locator('[data-rail="setup"]').boundingBox(), at = [path === '/smart-home/' ? r.x + r.width - 4 : r.x + 4, r.y + r.height / 2];
      await page.mouse.move(...at);
      await until(page, () => getComputedStyle(document.querySelector('[data-rail="setup"] .rail-label')).opacity === '1');
      await page.mouse.click(...at);
      await until(page, () => { const r = document.getElementById('setup').getBoundingClientRect(); return r.top < innerHeight / 2 && r.bottom > innerHeight / 2; });
      check(true, `${path} pointing at a line shows its name, and a press goes there`);
      await leave(page);
    }));
  },

  /* 06 Your setup. */
  async setup(check) {
    const page = await visit('/smart-home/');
    await middle(page, 'setup');
    check(await page.isVisible('[data-place="home"]') && !(await page.isVisible('[data-place="office"]')), 'the setup starts at home');
    await page.click('label.place:has(input[value="office"])');
    check(await page.isVisible('[data-place="office"]') && !(await page.isVisible('[data-place="home"]')), 'choosing Office shows the office');
    await leave(page);
  },

  /* The way back up. */
  async top(check) {
    const button = '[data-to-top]';
    for (const path of ['/', '/games/', '/fr/apps/']) {
      const page = await visit(path, { viewport: { width: 1000, height: path === '/games/' ? 400 : 600 } });
      check(!(await page.isVisible(button)), `${path} no button at the top of the page`);
      await page.evaluate(() => scrollTo(0, 3.2 * innerHeight));
      await page.locator(button).waitFor();
      if (path === '/games/') {
        await page.locator('.play').scrollIntoViewIfNeeded();
        await page.locator(button).waitFor({ state: 'hidden' });
        check(true, 'it keeps away from the small game');
        await page.evaluate(() => scrollTo(0, 3.2 * innerHeight));
      }
      await page.click(button);
      await until(page, () => scrollY === 0);
      await page.locator(button).waitFor({ state: 'hidden' });
      check(true, `${path} after three screens it is there, leads up, and leaves again`);
      await leave(page);
    }
    const phone = await visit('/smart-home/', PHONE);
    await phone.evaluate(() => scrollTo(0, 5 * innerHeight));
    await phone.waitForTimeout(500);
    const reading = await phone.isVisible(button);
    await phone.evaluate(() => scrollBy(0, -200));
    await phone.locator(button).waitFor();
    check(!reading, 'on a phone it waits until somebody turns back, so that it never lies on the words');
    await leave(phone);
  },

  /* The small game: it waits on the page, takes the whole screen, and is played to its end with keys and with one finger. */
  async game(check) {
    /** For every tick whether the arrow is held: always, but not while the camel walks. */
    const steps = (jumps) => { const g = begin(); return jumps.map((jump) => { const on = !(g.ride && g.camel.x !== g.camel.goal); tick(g, on ? 1 : 0, jump); return [on, jump]; }); };
    const ways = { keys: wayHome((g) => (g.ride && g.camel.x !== g.camel.goal ? 0 : 1)), finger: wayHome((g) => runs(g, 1)) };
    const covers = (page) => page.evaluate(() => { const r = document.getElementById('play').getBoundingClientRect(); return Math.abs(r.top) < 1 && Math.abs(r.left) < 1 && Math.abs(r.width - innerWidth) < 1 && Math.abs(r.height - innerHeight) < 1 && document.documentElement.classList.contains('playing') && document.elementFromPoint(innerWidth / 2, 20).closest('#play') !== null; });
    /** From here on the clock is ours: `play` presses and lets go, tick by tick. */
    const drive = (page) => page.evaluate(() => {
      let queue = [], now = performance.now() + 50, down = false;
      window.requestAnimationFrame = (f) => queue.push(f);
      window.cancelAnimationFrame = () => {};
      const canvas = document.querySelector('.play-canvas');
      canvas.setPointerCapture = () => {}; // there is no real finger
      window.key = (type, key) => canvas.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
      window.finger = (type, clientX = 200, clientY = 400) => canvas.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX, clientY, bubbles: true, cancelable: true }));
      window.frames_ = (n) => { for (let i = 0; i < n; i++) { now += 1000 / 60 + 1e-4; const due = queue; queue = []; due.forEach((f) => f(now)); } };
      window.play = (jumps, byKeys) => {
        for (const jump of jumps) {
          if (jump !== down) { down = jump; if (byKeys) key(down ? 'keydown' : 'keyup', ' '); else finger(down ? 'pointerdown' : 'pointerup'); }
          frames_(1);
        }
      };
    }).then(() => page.waitForTimeout(80)).then(() => page.evaluate(() => frames_(20)));
    await Promise.all([['/games/', {}, 'keys', 'You deserve sovereignty'], ['/ar/games/', PHONE, 'finger', 'أنت تستحق السيادة'], ['/fr/games/', { ...PHONE, viewport: { width: 844, height: 390 } }, 'finger', 'Vous méritez la souveraineté']].map(async ([path, options, how, words]) => {
      const page = await visit(path, options);
      await page.$eval('#play', (el) => el.scrollIntoView());
      await until(page, () => document.querySelector('.play-count').textContent !== '');
      const edge = await page.$eval('#play', (el) => { const r = el.getBoundingClientRect(); return Math.abs(r.left) < 1 && Math.abs(r.right - document.documentElement.clientWidth) < 1 && Math.abs(r.height - innerHeight) < 2; });
      check(edge && !(await page.$('.play-pad, .play-hint, #play .kicker')) && await page.isVisible('.play-start') && !(await page.isVisible('.play-close')), `${path} on the page it lies from edge to edge, with nothing but Play`);
      const before = await page.evaluate(() => scrollY);
      await page.mouse.move(300, 200);
      await page.mouse.wheel(0, 250).catch(() => page.evaluate(() => scrollBy(0, 250)));
      await page.waitForTimeout(200);
      check(await page.evaluate(() => scrollY) > before, `${path} and the page scrolls past it`);
      await page.click('.play-start');
      await page.waitForTimeout(500);
      check(await covers(page), `${path} Play fills the whole screen`);
      check(await page.$eval('#play', (el) => el.dataset.tip) === (how === 'keys' ? 'keys' : 'tap'), `${path} a hint says how`);
      await drive(page);
      if (how === 'finger') {
        await page.evaluate(() => frames_(120));
        check((await page.textContent('.play-count')).startsWith('0/'), `${path} he waits for the first tap`);
        await page.evaluate((jumps) => play(jumps), ways.finger.jumps);
      } else await page.evaluate((steps) => { for (const [on, jump] of steps) { key(on ? 'keydown' : 'keyup', 'ArrowRight'); play([jump], true); } }, steps(ways.keys.jumps));
      await page.evaluate(() => frames_(460));
      const all = ways.keys.g.stars.length;
      check(await page.textContent('.play-done') === words && await page.textContent('.play-count') === `${all}/${all}`, `${path} played with ${how}, he gets home with every star, and it says: ${words}`);
      await page.waitForTimeout(1000);
      const inside = await page.$eval('.play-again', (el) => { const r = el.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; });
      check(inside && await page.isVisible('.play-again') && /0:[345]\d/.test(await page.textContent('.play-end .play-result')), `${path} with his time, and a button to play again that fits the screen`);
      check(page.errors.length === 0 && page.foreign.length === 0, `${path} no errors ${[...page.errors, ...page.foreign].join(' | ')}`);
      if (how === 'keys') await page.keyboard.press('Escape');
      if (how === 'finger' || await page.evaluate(() => document.documentElement.classList.contains('playing'))) await page.$eval('.play-close', (b) => b.click());
      await page.waitForTimeout(300);
      check(await page.evaluate(() => !document.documentElement.classList.contains('playing') && !document.fullscreenElement && !document.querySelector('.bar').inert) && await page.isVisible('.play-start'), `${path} and back to the page`);
      await page.reload({ waitUntil: 'load' });
      await page.$eval('#play', (el) => el.scrollIntoView());
      await until(page, () => document.querySelector('#play > .play-best').textContent !== '');
      check((await page.textContent('#play > .play-best')).includes(`${all}/${all}`), `${path} the best result is remembered on this device`);
      await leave(page);
    }));

    // A finger that swipes turns him round, on an iPhone too, which has no full screen for websites.
    const phone = await visit('/games/', PHONE);
    await phone.evaluate(() => { delete Element.prototype.requestFullscreen; });
    await phone.$eval('#play', (el) => el.scrollIntoView());
    await until(phone, () => document.querySelector('.play-count').textContent !== '');
    await phone.tap('.play-start');
    await phone.waitForTimeout(400);
    check(await covers(phone) && !(await phone.evaluate(() => !!document.fullscreenElement)), 'without a full screen for websites it covers the whole page all the same');
    await drive(phone);
    const tip = () => phone.$eval('#play', (el) => el.dataset.tip);
    const first = ways.finger.jumps, wall = first.slice(0, 160); // over the first wall as before, but then past the box without a jump
    await phone.evaluate((jumps) => { play(jumps); play([false]); for (let i = 0; i < 200 && document.getElementById('play').dataset.tip !== 'swipe'; i++) frames_(1); }, wall);
    check(await tip() === 'swipe', 'a box was missed: a hint says how to turn back');
    await phone.evaluate(() => { finger('pointerdown', 300); finger('pointermove', 250); finger('pointermove', 200); finger('pointerup', 200); frames_(5); });
    const x = () => phone.$eval('.play-word', (el) => Number(el.style.transform.match(/-?[\d.]+/)[0])); // the word over the first box moves with the country
    const one = await x();
    await phone.evaluate(() => frames_(50));
    check(await x() > one + 5 && await tip() === '', 'a swipe turns him round, and the hint goes');
    check(phone.errors.length === 0, `no errors ${phone.errors.join(' | ')}`);
    await leave(phone);
  },

  /* The credits have a page of their own, and what could be saved on a device until 29 December 2026 goes. */
  async credits(check) {
    await Promise.all(HOMES.map(async ([path, lang]) => {
      const page = await visit(`${path}games/`, PHONE), t = copy[lang].credits;
      check(!(await page.$('.small-print')) && (await page.$$eval('.end a', (all) => all.at(-1).closest('.langs') !== null)), `${path} the page ends with the languages and our name, without small print`);
      await page.click(`.end a[href="${path}credits/"]`);
      await page.waitForURL(`${BASE}${path}credits/`);
      check((await page.$$eval('.credits li', (all) => all.map((li) => li.textContent))).join() === t.items.join() && await fits(page) && page.errors.length === 0, `${path} one word leads to the ${t.items.length} credits ${page.errors.join(' | ')}`);
      await leave(page);
    }));
    const page = await visit('/apps/');
    check(!(await page.evaluate(() => navigator.serviceWorker.getRegistration())), 'nothing is kept on the device');
    await page.evaluate(async () => {
      await (await caches.open('ark-offline')).put('/apps/', new Response('the old page'));
      await navigator.serviceWorker.register('/sw.js');
    });
    const gone = await comes(page, async () => !(await caches.keys()).length && !(await navigator.serviceWorker.getRegistration()));
    check(gone, 'and a copy from before is emptied');
    await leave(page);
  },

  /* Without JavaScript, or without 3D, the page is plain and everything is there to read. */
  async plain(check) {
    const nojs = { javaScriptEnabled: false };
    const page = await visit('/smart-home/', nojs);
    check(await page.isVisible('pre.art') && await page.isVisible('h1') && !(await page.isVisible('#stage')) && !(await page.isVisible('[data-spots]')), 'without JavaScript the story still reads');
    await page.click('.menu:not(.phones) summary');
    check(await page.isVisible('.menu:not(.phones) .menu-list a'), 'without JavaScript the globe still opens its list');
    await leave(page);
    const phone = await visit('/fr/games/', { ...PHONE, ...nojs, colorScheme: 'dark' });
    await phone.tap('.phones > summary');
    await phone.waitForTimeout(1200);
    check((await phone.$$eval('.sheet-names a', (all) => all.filter((a) => a.checkVisibility()).length)) === 5 && !(await phone.isVisible('.choose')) && await phone.evaluate(() => getComputedStyle(document.querySelector('.sheet')).color === getComputedStyle(document.documentElement).color && getComputedStyle(document.documentElement).colorScheme === 'dark'), 'the menu of a phone fills the screen too, as dark as the device');
    await phone.tap('.sheet-names li:first-child a');
    await phone.waitForURL('**/fr/smart-home/');
    await leave(phone);
    const home = await visit('/ar/', nojs);
    check(await home.isVisible('h1 .whole') && (await home.$$eval('.door h3, .founders li, .lit span, .steps-words, .end h2', (all) => all.filter((el) => el.checkVisibility() && getComputedStyle(el).opacity === '1').length)) === TABS.length + founders.length + copy.ar.home.goals.text.split(' ').length + 4, 'without JavaScript the home page still says it all');
    await leave(home);
    const apps = await visit('/fr/apps/', nojs);
    check((await apps.$$eval('.piece h2', (all) => all.filter((h) => h.checkVisibility()).length)) === copy.fr.work.items.filter((it) => it.kind === 'apps').length && await apps.isVisible('.trio img') && await apps.isVisible('.bag .phone img'), 'without JavaScript the projects still show');
    await leave(apps);
    const games = await visit('/games/', nojs);
    check(await games.isVisible('.strip.open img') && !(await games.isVisible('.keys')) && await games.getAttribute('[data-piece="ichir"] h2 a', 'href') === '/film/ichir.mp4', 'and no button that would do nothing: the name of a game leads to its film');
    await leave(games);

    const flat = await launch('--disable-3d-apis');
    const old = await visit('/smart-home/', {}, flat);
    await until(old, () => 'plain' in document.documentElement.dataset);
    check(await old.isVisible('pre.art') && !(await old.isVisible('#stage')) && old.errors.length === 0, 'without 3D the page turns plain by itself');
    await old.click('button[data-cut]');
    await old.click('[data-lights]');
    await until(old, () => /measured/.test(document.querySelector('[data-status]').textContent));
    check(true, 'and its buttons still work');
    await flat.close();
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
