# Ark — website

The website for Ark. Its motto is **tech sovereignty**. It tells one story in nine scenes:

1. you pay for technology you never really own;
2. Ark puts the hardware in your house;
3. your home keeps working without the cloud;
4. you control it from your phone, in your language;
5. your films, music and books live at home too;
6. the same hands also make games, websites and apps;
7. the house does what *you* want;
8. and the page itself proves it practises what it says.

It's a static site in **English, French and Arabic** (right to left). It sends **no cookies, no trackers and no requests to other companies**.

Status: built, then checked and repaired for launch in December 2026. Live at [arkmauritania.com](https://arkmauritania.com) since 27 December 2026. What is still open: [Before going live](#before-going-live).

---

## Quick start

Needs Node 22.23.4 or newer (Astro 7.4's minimum). `.nvmrc` names the version it was last built and tested with.

```bash
npm install
npm run dev          # local development server
npm run build        # static site in dist/ (also runs scripts/postbuild.mjs)
npm run preview      # serve dist/ locally
npm run build:single # one self-contained page per language in dist-single/ (for previews where only inline code runs)
npm test             # unit tests (node:test, no extra packages)
node tests/e2e/run.mjs   # browser tests against dist/ (needs Playwright + Chromium installed)
```

The output in `dist/` is plain static files and can go on any static host: see [Hosting](#hosting).

---

## Before going live

- [x] **Domain:** `arkmauritania.com`, set as `site` in `astro.config.mjs`. That is the only place: canonical links, language alternates, the share image, `sitemap.xml` and `robots.txt` all follow it.
- [x] **Contact details:** set in `src/site.ts`. They appear on the page and in the one-file editions.
- [x] **Permissions:** the owner confirmed on 26 December 2026 having them for the eight real covers in `public/media` and from Alec Jacobson for *ascii3d* (see [Assets and licences](#assets-and-licences)). Keep them on file. To drop a cover, take its title out of `ART` in `src/scripts/gl/cinema.ts` and delete its file: the title gets a generated cover, like the others.
- [ ] **One source by hand:** UN-ESCWA's page (the 2022 agenda) refuses automated visits. Open it once in a browser. The other seven were read in December 2026.
- [ ] **Native-speaker review** of the French and Arabic copy in `src/i18n.ts`.
- [ ] **Real devices:** an iPhone, a mid-range Android phone and a laptop. What was already checked, and on what, is under [Tests and checks](#tests-and-checks).
- [x] **Share image:** `public/og.png` (1200 × 630), rendered from the hero as it was at launch. It shows *Nothing rented. Everything yours*, which now opens the line under the title: a still picture can't show a title that changes.
- [ ] **Optional textures:** the free Studio Hosqo packs can be added; see [Assets and licences](#assets-and-licences).

### Hosting

The host is **Cloudflare Workers**, serving files only, with its settings in `wrangler.jsonc`. In this order:

1. **Domain.** Done on 26 December 2026: `arkmauritania.com` is in Cloudflare, and Spaceship, the registrar, points to its nameservers. Leave DNSSEC off at Spaceship. Cloudflare shows the domain as *Active* within a day; DNSSEC can then be turned on from there.
2. **Site.** In *Workers & Pages*, choose *Create application*, then *GitHub*, and pick this repository.
   - Name: `ark-site`. It must equal `name` in `wrangler.jsonc`.
   - Build command: `npm run build`, not `astro build`. Its second half writes the offline copy's file list and completes the security policy.
   - Deploy command: `npx wrangler deploy`, the default. Node comes from `.nvmrc`.
   - From then on every push to `main` goes live. Other branches get a test address of their own (`npx wrangler preview`, which needs the `previews` line in `wrangler.jsonc`). It answers only while *Preview* is on under *Domains* > *Worker URL*. Anyone with the link can then open it; search engines are told to stay away. The site's own `workers.dev` address is switched off (`workers_dev` in `wrangler.jsonc`).
3. **Address.** Once the domain is *Active*: in the Worker's *Settings*, under *Domains & Routes*, add `arkmauritania.com` and `www.arkmauritania.com` as custom domains.
4. **Always secure.** For the domain, under *SSL/TLS* > *Edge Certificates*, turn on *Always Use HTTPS*. The offline copy, and the faster connections browsers use, need https.
5. **No tracker.** Cloudflare adds its own analytics script to pages by default; the Content-Security-Policy blocks it, but this site promises none. Turn off *Web Analytics* for the domain. Where that switch is missing, as it was here, add a *Configuration Rule* under *Rules* instead: name `No analytics`, all incoming requests, *Disable Real User Monitoring (RUM)*. Then switch off *Network Error Logging* under *Network*, which asks browsers to report failed visits to Cloudflare. Both were done on 27 December 2026.
6. **Look.** Open `/`, `/fr/`, `/ar/`, `/projects/`, a made-up address (it should say 404) and `/sitemap.xml`.

Good to know:
- **Headers:** `public/_headers` carries a strict Content-Security-Policy, privacy headers and caching, in the format Cloudflare and Netlify read. On another host, set the headers of the built `dist/_headers`, which has the fingerprint of the one inline script.
- **Email addresses** sit between `<!--email_off-->` comments. Cloudflare otherwise swaps every address for a code that its own script turns back, and the offline copy and the one-file edition don't have that script.
- **HSTS** is left out on purpose. Browsers remember it, so it ties the domain to https for as long as it says. Turn it on once the site has settled.
- **`Cross-Origin-Opener-Policy`** is left out on purpose too. With it, Safari on the iPhone (simulator) waited about a second and a half before leaving any page of this site, also when the main address sends a French or Arabic phone to its own page. Without it, that page shows 0.1 seconds after the address is opened. What the header would add: a website that opened this one in a new tab could no longer send that tab somewhere else later.

---

## The story, scene by scene

Each chapter is a `<section>` in `src/components/Page.astro`. Its text lives in `src/i18n.ts`, and its 3D scene in `src/scripts/gl/`. All text is real HTML, so it is readable, selectable and translatable. The 3D sits behind it on one canvas.

| Chapter | What the visitor sees | Built in |
|---|---|---|
| **Hero** | *Your home. Under your control*. The first line turns from one place to the next every 3 seconds: home, office, store, building. All four stand on the same spot, so nothing around them moves; only opacity and position change, which the graphics chip does alone, and it rests while out of sight. Screen readers, text mode and pages without JavaScript get one sentence with all four; with reduced motion the title stands still. By day: a vivid sky easing to white, the Ark mark and its rippling outline drawn in blue letters (the letters of *sovereignty*), with a bold ink headline. The mark leans toward the pointer; scrolling flies the camera through its window. | `gl/hero.ts` |
| **01 Going digital** (الرقمنة) | *A country going digital, on tools made for somewhere else*. One argument in three beats. **The country:** in 2018 the only submarine cable was cut and Mauritania went offline; the answer was to build (the 2022 national agenda, records online through Houwiyeti and Khidmati in 2025, 800+ procedures on one platform in 2026). **The home:** *the country is building its own; at home, digital life is still rented from far away* shown as a **receipt** typed onto the page under the cloud it hangs from: Google Drive past 15 GB, Netflix US$ 7.99, Spotify US$ 3.29, Alexa with no Hassaniya, and *Owned at the end: 0*. It prints line by line as it scrolls in and drops away as it leaves. **The answer:** *progress should reach the light switch, too. Ark is made here, and it runs in your house*. Each fact has an object; the ones that hang from a cloud abroad pour away like sand as they scroll past. | `gl/rented.ts` |
| **02 Yours** | Grains of sand gather into the small machine Ark runs on (sand becomes silicon), then the machine opens into four labelled parts. **The one chapter in real 3D, not letters:** brushed titanium over graphite with a clear coat, a cool rim light, a soft contact shadow and a blue status light that blooms, standing on the page itself. | `gl/device.ts` |
| **03 Connected** | *Every device answers to the house*. Eight devices (bulb, camera, lock, speaker, screen, phone, air conditioner, gate) leave the machine and take their places around it, with light running along each link both ways. The speaker and the lamp are real models (Khronos glTF sample assets, reduced to their shape: about 45 KB each instead of 15 MB together); the rest are built in code. Drawn in letters, each device labelled with its name (following it in 3D, in three languages); it turns toward the pointer. | `gl/network.ts` |
| **04 Offline** | A courtyard house at night under clouds, with blue threads running from its roof mast up into the cloud. *Turn the lights on* (a simulated trip to a server abroad, labelled as simulated), *then cut the cloud and try again*. The threads fall, the clouds clear to stars and a moon, and the house answers instantly. That time is **measured** on the visitor's device. | `gl/night.ts`, `gl/house.ts`, `scripts/main.ts` |
| **05 Control** | The same house seen from above with its roof off, beside a working Ark Home phone mock. It has rooms, AC with temperature, a gate that **asks before opening**, scenes, a live courtyard camera drawn in letters, and its own EN / FR / ع switch. Tapping a room in the 3D house works too. The first time the chapter comes into view, "Arrive home" runs by itself, unless the visitor has already used the phone or the cloud demo. | `gl/night.ts`, Page phone markup, `scripts/main.ts` |
| **06 Cinema** | *Your home cinema. Offline*. A ribbon of covers: real artwork for eight titles (the owner holds the rights), generated covers for the rest, in Latin and Arabic script flowing along a dune-shaped curve, with the three Tasufra apps. | `gl/cinema.ts` |
| **07 Our work** | *Made here, too*. Still night. **A film** across the whole screen: a silent 11-second loop of the boy and the sword from the game *Ichir*, melting into the page above and below; *Watch with sound* opens all 26 seconds. **Then one wheel** of games, websites and mobile apps on a turning cylinder, from the owner's K-world website. It turns slowly until the visitor takes hold of it: drag, arrows, keys, or *Games · Websites · Mobile*. The name, a line and the link of the card in front stand below it, then a button to [the projects page](#the-projects-page). No 3D scene here, so the graphics rest. | `Work.astro`, `scripts/work.ts` |
| **08 Your setup** | Morning again. *Build your own setup, tailored to you*. Choose a place (Home, Apartment building, Office, Store): the list shows what Ark does there, and the place itself stands beside it, drawn in letters. Choosing another pours the old one away and the new one takes its place. Plain radio buttons and CSS `:has()`, so the list works without JavaScript. | `gl/places.ts`, Page markup, `site.css` |
| **09 Digital independence** | *Give an old computer a second life*. What a spare laptop or desktop can still do as a home server, and three reasons: keep useful hardware in service, choose what you pay for (Spotify's 2025 price rises, with their source), choose who you support. No 3D scene. | Page markup |
| **10 Proof** | *This page does what it says*. The page's own record, kept by the visitor's browser: requests to other companies, cookies, trackers, and what was downloaded, with the full list of files behind a press (written only while it is open). The one-file edition is offered here too. No 3D scene. | `scripts/ledger.ts` |
| **Dawn** | *Tech sovereignty starts at home*. The sun rises behind dunes and the house, rays turning slowly, with a call to build your own setup. | `gl/dawn.ts` |
| **Start** | *Start with your place*: how it goes (we check, agree, install, show you), three offers (Ark Home, Cinema, Installation) and contact. | Page markup |
| **Play** | A small pixel game closes the page: a man in a blue boubou walks the dunes and jumps under three boxes that spell *You deserve sovereignty*. Arrow keys, or buttons on a phone. Loaded only when it comes near. | `scripts/game.ts` |

**The arc.** The home page is one day. It opens in daylight (the country, the argument, the machine), night falls as you reach the house (*Cut the cloud* recalls 2018: the cable is cut again, on purpose, and the house keeps working), stays dark for the phone, the cinema and our work, and morning returns for *Build your own setup*. The hero's promise, *nothing rented, everything yours*, is what chapter 01 sets up (everything at home is rented from abroad) and what chapters 02 to 05 answer one by one.

### The projects page

`/projects/`, `/fr/projects/` and `/ar/projects/`: every piece of *Our work* on one page, with games, websites and mobile apps each in a section of their own. The header, the footer and the button under the wheel lead there. It has no 3D, so no *Text mode* either, and it works without JavaScript.

The wheel and this page show the same list. To add a piece: its words in `work.items` (`src/i18n.ts`, all three languages), a picture named after its id in `src/assets/work/` (4:5), and its address in `src/site.ts` once it is out. It then shows in both.

### Text mode
A **Text mode** switch in the header turns off the 3D and shows the whole story as a calm document, light on mobile data. It is also what visitors get without JavaScript or WebGL, in a browser too old for `@media (scripting)`, or if the 3D fails to load. It is chosen automatically when the browser asks to save data. The interactive parts (cloud demo, phone, setup picker) are plain HTML and still work in text mode. *Our work* becomes a still picture and a plain list, and its film plays only when asked.

---

## How the 3D works

- **One canvas, one renderer.** `gl/stage.ts` owns a single full-screen WebGL canvas behind the page.
  - **Chapter selection:** it works out which chapter sits at the middle of the screen and how far through it you are (0 to 1), then renders only that chapter's scene. It fades through black at chapter edges.
  - **Lazy loading:** scenes load only as you approach them; the next one is prefetched. Its shaders are prepared in the background, so its first frame doesn't hold up the page.
- **Glyph renderer (`gl/glyphs.ts`).** Two GPU passes:
  1. One pass reads the rendered scene **once per character cell**, measures brightness in six regions of the cell (2 × 3), and picks the letter whose shape matches best. Matching on shape keeps edges crisp. The idea comes from Alec Jacobson's *ascii3d*, re-implemented here for the GPU; no code was copied.
  2. The second pass draws that letter from an atlas, tinted with the scene's own colour.

  The letters are the page's word: *sovereignty* in English, *souveraineté* in French, and *السيادة التقنية* in Arabic. In Arabic the scenes are literally drawn in Arabic letters.
- **Day and night** (`gl/stage.ts`, `site.css`). One number, `--night`, runs from 0 (day) to 1 (night). Chapters marked `data-sky="night"` (the two house chapters, the cinema and our work) ask for 1, the others for 0. The change plays by the clock, in about a second, once a chapter crosses the middle of the screen. (Tied to the scroll, as it was at first, a page left resting on a seam stayed half-way, where no ink colour can be read.) Landing in the middle of a chapter, by a reload or a jump, switches at once. The page's own colours follow every second frame: recolouring everything is the dearest step of the loop. The stage writes it to the shaders and to the page, where every colour token is a `color-mix()` of its day and night value. Ink flips from dark to light quickly around dusk, so text never sits grey on grey. The header's theme button pins night everywhere (remembered per browser). The phone mock is always a night object. Browsers without `color-mix` get the night palette throughout.
- **Passes** (`gl/glyphs.ts`).
  1. *Cells:* one texel per character cell (6 × 11 px, 8 × 13 in Arabic) picks the letter whose shape matches the scene there. Scenes drawn in letters render to a small target, one texel per tap of this pass, not at full retina size.
  2. *Base:* the page's paper and everything on it. By day the paper is a sky easing to white and the scene is blue ink; by night it is deep navy and letters (or the real 3D image, tone-mapped) give light. Mosaics and the text-side dimming live here. When no chapter seam is on screen, this pass goes straight to the screen.
  3. *Transition:* only near a chapter seam, the picture pixelates into blocks and resolves into the next chapter (Pixelize from gl-transitions, MIT).
- **Bloom.** Real 3D keeps its light above 1; the base pass adds a glow from the scene's blurred mip levels, so lamps, lit windows and the status light glow. Scenes without a background leave the page's paper showing through.
- **Glass on the page.** The header, buttons, choices and night headlines are glass drawn by the page itself (CSS), so they move with it while scrolling: frosted see-through for normal controls, bright blue glass for main actions, and a white-to-pale-blue sheen on headlines at night. (Painting them on the canvas, as an earlier round did, made them trail a frame behind the page.)
- **The glass ripples (hero).** One shader on a plane behind the mark. The mark's silhouette is the union of two convex blocks; taking the mitred distance to each block (the furthest of its edge lines) and the nearer of the two gives offsets that keep the steps and the chamfer sharp at every size. Bands of that distance flow outward over time, with a slow liquid wobble. Each band is shaded as a rounded glass tube: Fresnel rims, a highlight from the top left, and dispersion (red, green and blue see the tube slightly wider or narrower, so its edges fringe). Letters need more light than eyes, so the ribbons are wide and bright and the outer ones fade early, keeping the headline side readable. Each chapter can set its own letter exposure (`gain`); the hero uses 2.2.
- **Readable letters.** Besides the page's word, the atlas has strokes (`- | / \\ _ : = #`), so edges and outlines are drawn as lines and silhouettes read as shapes. Very dim cells stay empty for a quieter background.
- **Flash.** Letters take a blue ramp by brightness (navy to electric blue by day; deep blue, Apple blue, cyan and white at night, with a faint glow per cell). A band of light sweeps across them every few seconds; the pointer lights and stirs the letters it passes; letters shuffle as a chapter arrives and leaves, then settle.
- **Pixel mosaics.** A few small clusters of square tiles in four blues (baby blue `#89cff0`, cyan `#64d2ff`, Apple blue `#2997ff`, deep blue `#0071e3`) sit in the background. They drift slowly, twinkle, and scroll at half the page's speed. They appear only where the scene is dark, so they never cover objects or letters, and mostly on the scene's side of the screen, away from the words. They're kept sparse on purpose: a couple of clusters per screen.
- **Crumbling.** The "pour away" effect shifts each column of character cells downward at its own speed and scrambles the letters as they fall. It costs almost nothing.
- **Phone camera feed.** The courtyard is rendered from a second camera into a tiny target and run through the same glyph pass. It refreshes every 150 ms, only while the phone is on screen, and is drawn into the phone's canvas from the same atlas. The picture is collected once the graphics chip has it ready; the page never waits for it.
- **Comfort and speed:**
  - resolution adapts to the frame rate: in small steps, or in one big step when nearly every frame is late;
  - nothing is drawn while no chapter needs a scene, and browsers pause the loop in hidden tabs;
  - device pixel ratio is capped;
  - `prefers-reduced-motion` freezes scene time and turns off the text focus effect.
- **Films** (`scripts/work.ts`): fetched only when the chapter is near, and the whole film only when asked. Safari plays a film only from a server that sends it in pieces. Cloudflare doesn't do that for these files (tried on the live site), so they are fetched whole and played from memory; that is what `media-src blob:` in `public/_headers` is for. With reduced motion, a data saver or text mode nothing plays by itself.
- **Fallbacks:** no WebGL 2, or an error while starting the stage, switches to text mode instead of breaking. Phones take the graphics away from a tab left in the background; when they come back, the stage starts afresh.

---

## The house model

The house is modelled in code (`gl/house.ts`) as a Sahel courtyard house:
- **Walls and roof:** thick plaster walls with softly bevelled edges, a back block of living room, bedroom and kitchen facing a tiled courtyard, and a roof terrace whose parapets have **stepped crenellations**, as in the old Adrar towns.
- **Openings:** recessed windows with frames, sills and open wooden shutters; doors with frames; a lamp over each door.
- **Outside:** an outside stair to the terrace, a stair house, a water tank on legs, solar panels, an AC unit with a fan that spins when the AC is on, and a mast with a dish (the cloud threads start here).
- **Courtyard and interiors:** courtyard walls with crenellations, a two-leaf barred steel gate that swings open, a pedestrian door, a date palm, planters, and a shade sail over floor seating with cushions and a striped rug. Inside: low seating along the walls with cushions and a rug, a TV, a bed and wardrobe, kitchen counters and a fridge.
- **Generated textures:** the tile and rug patterns are drawn in code, nothing downloaded. They use terracotta, cream, indigo and red, in the spirit of hand-painted walls rather than copying any motif.
- **Light:** moonlight casts shadows. Each room has its own warm light; its windows glow when the room's light is on and spill light onto the courtyard.
- **Efficiency:** static parts are merged into one mesh per material, so the many small pieces (crenellations, stair steps, palm fronds) draw as a few meshes. Moving or tappable parts stay separate: gate leaves, fan, window glass per room, the roof layer that hides in the top-down view, and one floor per room for tapping. The merged shapes are made once and shared by the three scenes that show the house.

**Why not `ARK.glb`** (the model the Ark Home app renders): it is an office interior exported from Sweet Home 3D, with office chairs, toilets, cabinets and stairs. It contains a third-party "MamaGreen" logo, and it would publish a real floor plan on a public site.

---

## Design

The direction came from the owner's requests: a cool, edgy site, not literally a gallery; Apple-blue accent; text that comes from blurred to sharp as you scroll; no "AI-looking" cards; Mauritanian identity subtle, never on the nose. It also follows the **unslop** review rules.

- **Colour:** two palettes from one ramp, blended by time of day.
  - **Day:** sky `#b0daff` easing to paper `#f6faff`, ink `#0e2439`, secondary `#41566b`, muted `#5c7084`, hairlines at 12% ink. **Night:** background `#000`, text `#f5f5f7`, secondary `#a1a1a6`, muted `#86868b`, hairlines at 10% white. The day sky is a tone shift inside one hue, kept to the scene; chrome stays neutral.
  - **One accent:** Apple blue. As ink it is `#0068d6` by day (5.3:1 on the paper) and `#2997ff` by night; filled buttons are `#0071e3` with white text in both.
  - Blue is used rarely: primary buttons, chapter numbers, the big fact years, selection, glass buttons and timeline figures, markers, a subtle drift in the letters, the status light on the device, and the network threads.
  - Warm amber exists only as **light inside the 3D** (lit windows), never in the interface.
- **Type:** IBM Plex Sans, IBM Plex Sans Arabic and IBM Plex Mono, self-hosted.
  - Huge editorial headlines (up to 124 px, tight tracking in Latin; Arabic keeps normal spacing and taller lines).
  - Weights 400/500, sentence case, and no final period on headlines (a unit test enforces this).
- **No cards.** Text sits directly on the scene. Legibility comes from thinning the letters and dimming the image on the text side (inside the compositor, under the glass) and a soft halo behind copy, not boxes.
- **Focus pull.** Headline words, then paragraphs, come into focus once they are on screen.
  - An IntersectionObserver marks each one and CSS plays the change by the clock, so nothing ever rests half-clear.
  - It is not a CSS scroll timeline, on purpose. The CSS minifier turned the first version into a rule that browsers reject, so it never ran in the built site; repaired, it left text blurred wherever the page stopped.
  - If the script fails, all text simply stays visible. Off for reduced motion and in text mode.
- **Layout:** the scene owns one half of the screen and the text the other, mirrored for Arabic. On phones the scene sits above and the text low on the screen.
  - A quiet chapter rail on the edge shows where you are and hides over the hero.
- **Motion:** one easing curve (`cubic-bezier(0.22, 1, 0.36, 1)`); only colour, opacity, transform and filter animate.
- **Mauritania, subtly:** nothing is labelled.
  - **Rings:** the concentric rings of the Eye of the Sahara (Richat Structure), echoed by the glass ripples around the mark in the hero.
  - **Sand to silicon:** sand becoming the hardware.
  - **Stars:** the cleared sky over the house; Saharan caravans steered by the stars.
  - **The house:** Adrar-style crenellations, the date palm, and courtyard living with floor seating.
  - **Arabic:** a first-class voice, down to the letters the scenes are drawn in.
  - **Footer:** the coordinates of the Richat rings as a quiet easter egg, `21.12° N · 11.40° W`.
- **The mark** was rebuilt from the app icon: two identical chamfered L shapes, each the other turned 180°, locking around a 2:1 window. The polygons live once in `src/mark.ts` and feed the SVG logo, the 3D chrome mark, the favicon, the touch icon and the text-mode drawing (the mark written in its own word).

---

## Privacy, offline, security

- **No third parties.** No CDNs, no Google Fonts, no analytics, no cookies. Fonts, scripts and everything else are served from the site itself. The hero's counter shows this live, and *10 Proof* lists every file.
- **Offline copy, only on request.** "Keep this site on this device" (a footer link) registers `public/sw.js`, which downloads the file list written at build time by `scripts/postbuild.mjs` (62 files, about 1.1 MB to download, at the last build). From then on the copy answers first. A second press removes it all.
  - **All or nothing:** if a file still fails on the second try, nothing is kept and the visitor is told.
  - **Updates:** every build puts a new fingerprint in `sw.js`, so a saved copy notices a newer site, downloads it behind the page and shows it on the next visit. An update that fails leaves the old copy whole.
- **One-file edition.** `/edition/en/`, `/edition/fr/` and `/edition/ar/` are complete, self-contained HTML files: inline CSS, system fonts, no scripts, no requests. They download as `ark-en.html` and so on.
- **Headers** (`public/_headers`):
  - Content-Security-Policy restricted to the site's own origin. Scripts are files, except the few lines that pick the language and those that fetch missing code again, which `scripts/postbuild.mjs` allows by their fingerprint;
  - `Referrer-Policy: no-referrer`;
  - `nosniff`;
  - a restrictive Permissions-Policy;
  - caching: built files (`/_astro/`) for a year, since their names change with their content; covers and models for a day; `sw.js` is always checked.
- **Repairs itself after an update.** For up to a minute after a deploy, Cloudflare can answer "not found" for a new file, and that answer carries the same one-year rule, so a browser would keep it. `src/scripts/repair.js`, written into every page, asks again past the browser's copy, up to four times in a minute, and opens the page once more if its main code was missing. When nothing is missing it does nothing.
- **The films stay out of the offline copy:** they weigh seven times as much as the rest. Without the internet their still picture stands in.
- **External links** (fact sources, our websites) open with `noreferrer noopener`.
- **Names kept off the site.** The build fails if the output ever contains "Jellyfin" or "Home Assistant" (`scripts/postbuild.mjs`, also checked by a unit test).

---

## Languages

- **Copy:** all words live in `src/i18n.ts`, in English, French and Arabic. Change copy there; the pages pick it up. A unit test fails if any language is missing a key or has an empty string.
- **Routes:** `/` (English), `/fr/`, `/ar/`. Arabic pages get `dir="rtl"` and the layout uses logical CSS properties, so everything mirrors, including the 3D composition, the rail and the phone. A wrong address gets one 404 page in all three languages.
- **The main address** (`/`) opens in the visitor's own language: the one they last chose on the site, or else the first language of their phone or computer that the site speaks, or else English. `/fr/` and `/ar/` never move anyone, so a shared link opens as it was shared. The choice is kept in the browser, like the Dark button's, not in a cookie. The code is `src/scripts/lang.js`.
- **Phone mock:** it has its own language switch to show the app in all three languages and both directions without leaving the page.
- **Mixed text:** numbers and mixed-direction values that must stay left to right (like "364 KB") are marked so.

---

## Content and claims

The eight sourced facts in *Going digital* (two bridge lines between them carry no claim and no source):
- **2018:** the only submarine cable linking Mauritania to the internet (ACE) was cut near Nouakchott; the country was offline for almost 48 hours. [Fortune](https://fortune.com/2018/04/09/mauritania-cable-break-internet), citing Dyn's measurements.
- **2022:** Mauritania adopted its *Agenda national de transformation numérique 2022–2025*. [UN-ESCWA's national plans repository](https://andp.unescwa.org/plans/1516).
- **2025:** since March 2025, criminal records can be requested online through Houwiyeti, the national identity app, which already handles civil-status documents. [We Are Tech](https://www.wearetech.africa/en/fils-uk/news/public-management/mauritania-digitizes-criminal-record-access-launches-online-service), relaying the Ministry of Digital Transformation.
- **2026:** more than 800 administrative procedures gathered on one online platform. [Managers.tn, 21 Feb 2026](https://managers.tn/2026/02/21/mauritanie-plus-de-800-demarches-administratives-desormais-centralisees-et-numerisees/).
- **15 GB:** Google Drive is free up to 15 GB, then a monthly subscription. [Google One plans](https://one.google.com/about/plans). Whether Google One is sold in Mauritania could not be confirmed, so the copy doesn't claim a local price.
- **$7.99:** Netflix's standard plan in Mauritania, in US dollars. [World Price Index](https://worldpriceindex.org/subscriptions/netflix/mauritania), which collects Netflix's own regional pricing pages and last checked this one on 24 December 2026. The US$2.99 to US$9.99 in the ChatGPT version is the range of all four plans, not another price. Netflix shows prices by the visitor's location, so look again from Mauritania now and then.
- **$3.29:** Spotify Premium Individual on Spotify's own Mauritania page, in US dollars, after a free first month for newcomers. [Spotify](https://www.spotify.com/mr-en/premium/).
- **2021:** Alexa learned Standard Arabic and the Gulf dialect, launched for Saudi Arabia and the UAE; Hassaniya is not among its languages. [Amazon Science](https://www.amazon.science/latest-news/how-alexa-learned-arabic).

GDP and bank-account statistics were drafted and then removed at the owner's request; the chapter is about digitalization (الرقمنة), not economics.

How they were checked: first through search results quoting the pages, several independent ones where available; then, in December 2026, by reading the pages themselves. Seven of the eight support what the site says (the Alexa line was corrected on the way). The eighth, UN-ESCWA's, refuses automated visits: **open it once by hand before launch.** One idea was dropped: "speech recognition doesn't cover Mauritania" turned out to be false, because Google's speech service lists Arabic (Mauritania). Government internet shutdowns were deliberately left out as politically sensitive for a Mauritanian company.

The four services are named on the receipt, each linked to its source.

**Other rules followed:**
- No claims that couldn't be checked (no "no subscription", no device counts).
- The cloud latency is labelled *simulated*; the local one is *measured*.
- The three media apps are all called *Tasufra* on the phone. The site tells them apart as Tasufra films, music and books. Their screenshots, and Ark Home's, are the real apps with a made-up library and a made-up house: only covers the owner has cleared or the site generates, no other company's posters, no real home and nothing private. Each screen stands in a drawn phone on night blue that runs off the bottom of the 4:5 card. Take new ones the same way.
- *Our work* links only to what is out. The rest says *Coming soon* until its address is added in `src/site.ts`.
- *Sarag* is not shown yet: a picture of it is still missing, and the origin of some of its animations has to be checked before the game is released.
- The cinema shows real artwork for eight titles; the owner states they hold the rights. Other titles get generated covers.

---

## Assets and licences

| Asset | What it is | How it's used |
|---|---|---|
| **ascii3d** (Alec Jacobson) | C++ tool that ray-traces meshes into ASCII in a terminal. **No licence file.** | Its idea (matching glyph shapes) was re-implemented on the GPU; no code copied. The owner reports the author supports the project. Ask him for written permission or a licence file before launch. Credited in the footer. |
| **unslop** (Damir Sokolovsky) | An AI design-review skill, CC BY 4.0 | Used as the design rulebook: one accent, no cards or glows, sentence case, no trailing periods, 4px grid, one easing curve. Credited in the footer. |
| **ponytail** (Dietrich Gebert) | MIT "write less code" rules for agents | Used as the engineering rulebook: native scrolling and controls, no animation or smooth-scroll libraries, one stylesheet, reuse of three.js add-ons, tests for non-trivial logic. Credited in the footer. |
| **LiquidGlass** (@ybouane) | MIT library that renders glass panels over HTML by screenshotting the page into its own WebGL context | **Its optics are used, its runtime isn't.** The glass maths (bevel, refraction, dispersion, Fresnel, highlights, rim) was ported into the site's own composite shader, so it refracts the live 3D scene with no page capture, no second WebGL context and no extra download. Notice in `THIRD_PARTY_NOTICES.md`; credited in the footer. The repo states "MIT" without a copyright name, so the notice names the author by handle. |
| **Khronos glTF Sample Assets** | Reference 3D models, each with its own licence | **Used:** BoomBox (CC0) as the speaker and LightsPunctualLamp by DGG (CC BY 4.0) as the lamp in *Connected*, stripped to geometry with gltf-transform. AntiqueCamera was skipped: it carries a company trademark. Notices in `THIRD_PARTY_NOTICES.md`; credited in the footer. |
| **gl-transitions** | MIT collection of 200+ GLSL transitions | **Used:** Pixelize, adapted as the chapter transition. Notice in `THIRD_PARTY_NOTICES.md`; credited in the footer. |
| **shaders** (Shader Effects Inc.) | MIT library of 200+ WebGPU effects | Its FlutedGlass effect was the model for an earlier chapter transition, since replaced by Pixelize. Not bundled. |
| **The ChatGPT version** (branch `claude/chatgpt-version`) | The owner's own edit of an earlier build | **Adopted:** the light sky look (now the story's daytime, with night kept for the house and cinema), the dark toggle, the Houwiyeti fact, and the line *progress should reach the light switch, too*. **Not adopted:** the service cards, real film and album covers, uppercase labels and bold weights, and hedging copy. Its Netflix price and Google One claim could not be confirmed, so the page keeps the cautious wording. |
| **designeer.xyz** | Curated directory of design-engineering resources | Inspiration only. It answered 403 Forbidden even with its host allowed, so nothing was read or taken from it. |
| **Studio Hosqo** (Gumroad) | Free packs: 40 gradient maps, 20 glass-distortion textures, a displacement map, a MacBook mockup. Paid (US$5 each): Gradient Maps Vol. 1/2, Mixed Texture Pack, Mockup Pack 1. | **Not added yet.** Free Gumroad products still need a checkout with your email, which wasn't done on your behalf. Only Mockup Pack 1 states commercial use. To add them, download the packs and export what's needed as PNGs (the glass and displacement packs are Photoshop files), for example the gradients as small PNG strips. Natural uses are colour grading per scene, the glass refraction and the crumble. |
| **reactdrop.dev** | Couldn't be reached | Dropped at the owner's request. |
| **Ichir, the film** (`public/film/`) | The owner's own game film | Cut and compressed from `media/videos/hafid-teaser.mp4` in the game's repository. The sources it was made with ask for the credits in the footer; notices in `THIRD_PARTY_NOTICES.md`. Checked for flashing: no part of the picture flashes more than three times a second. |
| **Belote, the picture** | Taken from the owner's own game | Its three characters started as Blender Studio's Ellie, Rain and Snow rigs (CC BY 4.0), changed. Credited in the footer. |
| **K-world's wheel** | From the owner's own website | Ported to `src/scripts/work.ts` and `site.css`. |
| IBM Plex fonts | SIL Open Font License | Self-hosted through `@fontsource`. |
| three.js | MIT | The 3D engine and its add-ons (RoundedBoxGeometry, MeshSurfaceSampler, RoomEnvironment, BufferGeometryUtils). |

---

## Project structure

```
astro.config.mjs        site URL, CSS inlined, scripts kept as files
wrangler.jsonc          Cloudflare Workers settings
.nvmrc                  the Node version it was last built and tested with
THIRD_PARTY_NOTICES.md  licence notices for what was adapted from others
public/
  media/                cover artwork for the cinema
  models/               3D models for the timeline and Connected (geometry only)
  film/                 the Ichir film: loops for wide screens and phones, and the whole of it with sound
  _headers              CSP, privacy headers and caching (Netlify / Cloudflare format)
  sw.js                 offline copy, installed only on request
  favicon.svg, apple-touch-icon.png, og.png
scripts/postbuild.mjs   compresses the 3D models; writes the offline file list; allows the inline script; fails on banned names; reminds of a missing domain or contact
scripts/single-file.mjs one self-contained page per language, for previews
src/
  i18n.ts               every word, in en / fr / ar
  site.ts               contact details, addresses for Our work, footer coordinates
  pieces.ts             the pieces of Our work with their pictures, for the wheel and the projects page
  assets/work/          pictures for Our work, resized by the build
  mark.ts               the Ark mark's geometry (single source of truth)
  components/
    Layout.astro        what every page shares: head, header, footer
    Page.astro          the whole home page for one language
    Projects.astro      the projects page for one language
    Work.astro          07 Our work: the film and the wheel
    Words.astro         headlines split into words for the focus pull
    Mark.astro          SVG logo
    LangScript.astro    writes lang.js into the page
  pages/
    index.astro, fr/, ar/      the three languages, each with its projects/
    edition/[lang].astro       the one-file editions
    404.astro                  wrong addresses, in all three languages
    sitemap.xml.ts, robots.txt.ts   for search engines, built from the site URL
  styles/
    site.css            tokens, layout, modes, motion
    fonts.css           the eleven font files the site needs
  scripts/
    main.ts             mode switch, focus pull, rail, cloud demo, phone, offline copy
    work.ts             the film and the wheel
    game.ts             the small game at the end
    lang.js             opens the main address in the visitor's language
    home.ts             the demo house state shared by 3D and interface
    ledger.ts, ledger-core.ts   the live record: the hero's count, and the figures and list in 10 Proof
    gl/
      stage.ts          renderer, chapters, glass panels and headline mask, seams, markers, camera feed, adaptive resolution
      glyphs.ts, glyph-math.ts  the GPU glyph renderer and the liquid-glass compositor
      hero.ts, rented.ts, device.ts, network.ts, night.ts, cinema.ts, places.ts, dawn.ts   the scenes
      house.ts          the courtyard house
      util.ts, types.ts
tests/
  unit/logic.test.mjs   mark, ledger, glyph maths
  unit/copy.test.mjs    translations complete, no empty strings, no banned names, no headline periods, built output clean, models compressed
  unit/lang.test.mjs    the language the main address opens in
  unit/offline.test.mjs the offline copy: all or nothing, safe updates, answers without the internet
  e2e/run.mjs           browser checks against the build
```

About 5,000 lines of source in total.

---

## Tests and checks

- **Unit tests** (`npm test`): 17 tests, **all passing** at the last run.
  - The mark's halves are exact 180° turns, with an open window and cut corners.
  - The text-mode mark is written in its word.
  - The ledger counts other companies and only Ark's bytes. It ignores `data:` URLs, and files that a visitor's own browser extensions add to every page: those had made the counter show 2 to someone with two of them.
  - The glyph shape vectors pick the right letter for darkness, edges and brightness.
  - All three languages have every key, with no empty strings, no banned names and no headline periods.
  - The built site is clean, and its 3D models are compressed and unpack to the originals.
  - The offline copy, run outside a browser: a first save is all or nothing, an update that fails leaves the old copy whole, a finished one drops files nobody needs, and saved pages answer without the internet.
  - The main address opens in the language of the device; a language chosen on the site wins; shared links stay as shared.
- **Build check:** `npm run build` fails on banned names.
- **Browser tests** (`node tests/e2e/run.mjs`): written to check
  - each language for console errors, zero third-party requests and correct `lang`/`dir`;
  - the cloud demo (simulated, then measured);
  - the gate asking before it opens;
  - text mode hiding the stage;
  - nothing installed before the visitor asks, then the offline copy opening with the network off;
  - no-JS rendering, and the one-file edition having no scripts or external files;
  - the projects page in each language: the three kinds apart, Ark Home first among the mobile apps, screenshots and not icons, the link to Clean Team, fitting a phone, no 3D, no errors, and its way home keeping the language;
  - the lens being gone, headlines painted as glass while the words stay in the page, and the setup picker switching places.

  **All 31 checks of the time passed** in November 2026 with this runner, and again in December 2026, after the launch fixes, repeated by hand-written scripts in Chrome (Playwright wasn't on that computer). The runner's headless browser emulates the GPU in software (under one frame a second in the night-house chapters), so it scrolls instantly and gives clicks up to two minutes to see steady frames; one earlier run still timed out on a wait. The runner owns its preview server (`--ignore-lock`, its own process group).
- **Launch check (December 2026):** on a Mac, in Chrome with its real graphics chip and in Safari on the iPhone simulator (iOS 27).
  - **The whole page, screen by screen,** in twelve mixes of language, width (320 to 1920 px), theme and text mode: no text cut off or over other text, no sideways scrolling, no errors.
  - **Contrast** of each text against the live picture behind it, at 37 scroll positions: none below 4.5:1 (3:1 for large text), in English and Arabic, on phone and laptop, and in the dark theme.
  - **Keyboard:** every control can be reached, forwards and backwards, and none hides under the header.
  - **Offline copy** with three real builds: saving, updating, a broken update, removing.
  - **Trouble on purpose:** the 3D failing to download, the graphics taken away and given back, *Text mode* pressed while loading, the cloud cut in the middle of a trip, browsers too old for the 3D.
  - **Language:** devices set to French, Arabic, English, Spanish and German, the language links, blocked storage and no internet, in Chrome; an iPhone simulator set to French and to Arabic.
  - **Speed,** with the processor slowed four times. On slow 4G: first text after 0.3 seconds, buttons ready after 0.4 (Arabic 0.5), the 3D after 1.9 (Arabic 2.5). Scrolling through the whole page: 59 frames a second.
- **Our work (27 December 2026),** checked before it was put online, from a server that behaves like Cloudflare (same security policy, no files in pieces). In Chrome: every control of the film and the wheel in the three languages, on phone and laptop sizes, by mouse, touch and keys; text mode, dark theme, reduced motion, data saver, no JavaScript, a lost and a slow connection, a phone held sideways. In Safari on the iPhone simulator (iOS 27): the loop, the film with sound, the buttons. Scrolling through the whole page with the processor slowed four times: 60 frames a second.
- **Lighthouse** (Google's audit, desktop preset, run on the built site): accessibility **100**, best practices **100**, SEO **100**, in English and Arabic. Fixed on the way: headline labels now use visually hidden text instead of `aria-label` on a paragraph, the phone mock's grey labels were lifted above 4.5:1 contrast, and the receipt is a list (a `<dl>` couldn't hold its notes). Performance is not scored here: the test browser has no graphics chip.
- **Visual review:** every chapter was screenshotted in headless Chromium at desktop (1440 × 900), phone (390 × 844) and in Arabic, and reviewed after each change. Those runs showed no console errors and **no third-party requests**.

---

## Sizes (last build)

| File | Size |
|---|---|
| HTML per language (CSS inlined) | 85–89 KB, ~21 KB compressed |
| Main script (interface, demos, ledger) | ~11 KB, ~4 KB compressed |
| 3D engine incl. three.js (`stage` and `util`, loaded in the background) | ~650 KB, ~155 KB compressed |
| Scenes, each loaded when reached | hero 4 KB, rented 18 KB, device 8 KB, network 3 KB, night + house 15 KB, cinema 6 KB, places 2 KB, dawn 2 KB; rented and network share a 45 KB model loader |
| Our work: script, pictures | 5 KB and 160 KB, loaded when reached |
| Our work: film | loop 1.1 MB (0.8 MB on phones) when reached; the whole film, 4.4 MB, only when asked |
| Game at the end | ~4 KB |
| Fonts | 11 files, 290 KB; a visitor gets 170 KB of them (en, fr) or 235 KB (ar) |
| Covers and 3D models | 200 KB and 180 KB (the build compresses the models: Cloudflare doesn't) |
| One-file edition | 16–18 KB |

Measured in Chrome from a server that compresses what Cloudflare does: about 420 KB for the first screen and what is fetched right behind it (Arabic 530 KB), and 790 KB by the end of the page (Arabic 860 KB), before *Our work* was added. With it, on a phone: 3 KB more for the first screen, and 1.7 MB by the end of the page, of which 0.8 MB is the film's loop. The changing title and chapters 09 and 10 added 2 KB to that first screen, and nothing measurable to its speed (ten loads of each version on a slowed-down phone: 84 and 88 ms until the title shows; 59 to 60 frames a second in both).

---

## How it was built: decisions and fixes, in order

1. **Concept, before any code.**
   - The owner's assets were researched.
   - Sources were gathered on bricked devices, revocable "purchases", local-first software, the Open Home Foundation's principles, digital sovereignty, Chinguetti's family libraries, the Richat Structure, Oualata's painted houses and Saharan star navigation.
   - Award winners were studied (Igloo Inc, Site of the Year 2024; abeto's *Messenger*).
   - A first "gallery in six rooms" concept was revised into this eight-scene story after the owner asked for something edgier, subtle on Mauritania, and Jellyfin / Home Assistant never mentioned.
2. **Environment.** To read designeer.xyz, the Studio Hosqo store and reactdrop.dev, a personal cloud environment named `arkhome-swift` was created, adding only those hosts to its network allowlist. The Gumroad store could then be read; the other two could not.
3. **First build.**
   - Astro static site, copy in three languages, the logo rebuilt from the icon.
   - Text mode as the default layout, so no-JS visitors get a document, and the cinematic layout only when scripting is on.
   - The GPU glyph renderer, five scenes, the phone mock, the rule poster, the ledger.
4. **Bugs found in the first screenshots and fixed:**
   - The lens's default position was projected before the camera matrices existed. The division by zero produced NaN, which also cancelled the glyph mix. The stage now updates camera matrices before projecting and ignores non-finite values.
   - Glyph indices were written as `(index + 0.5) / 255` into an 8-bit texture, which can round to the next letter. They are now stored exactly as `index / 255` and rounded on read.
   - The glyph atlas measured coverage from the alpha of white-on-transparent text, which loses anti-aliasing. It now uses white on black and reads the red channel, and atlas sampling is clamped so letters don't bleed into neighbours.
   - Fact spacing broke on a CSS specificity clash, the cloud in *Rented* read as a second object (now dimmed to a ghost), and bright surfaces collapsed to one dense letter (a gain control now spreads the alphabet).
5. **The owner's feedback round:** "no AI-looking cards, text from blurred to clear, Apple blue, cooler, a better house."
   - Cards were removed.
   - The scroll-driven focus pull and Apple blue were added, with bigger editorial type, the chapter rail and blue numerals.
   - The boxy house was replaced by the modelled courtyard house with moon shadows.
   - The night was relit and reframed, so the camera sees over the courtyard wall to the facade.
   - "Arrive home" now plays itself on first view of *Control*.
6. **Second review fixes:**
   - chrome inside the lens toned down (it was blown out);
   - the rail hidden over the hero and reduced to the current chapter;
   - "364 KB" stopped flipping to "KB 364" in Arabic;
   - a soft text shadow added for copy over the lit house on phones.
7. **Finishing:**
   - opt-in offline copy, one-file editions, security headers, icons from the mark geometry;
   - unit tests, the build check, the browser test;
   - committed as `59fed5d` and pushed once the Claude GitHub App had access;
   - draft pull request #1.
8. **Second feedback round:** "the square should be smaller and liquid glass; holding it should expand it and turn everything 3D, pressing again turns it back; the timeline should talk about Mauritania's digitalization and Western services not made for Mauritanian users."
   - The lens became a smaller liquid-glass piece with hold-to-flood and press-to-return.
   - The timeline was rewritten around Mauritania, in three languages, with new objects.
   - The browser test was fixed and extended, and passes in full for the first time.
9. **Third feedback round:** "remove the square; headlines in liquid glass, a bit white for clarity; more liquid glass elements and subtle glass transitions; subtle blue in the letters; more readable shapes; the timeline about Mauritania's digitalization and foreign services from Google Drive to Netflix, Spotify and Alexa; replace 06 and 07 with *build your own setup*", then "no GDP; section 02 in letters".
   - The lens and hold-to-flood were removed.
   - Headlines, the header, buttons and choices became liquid glass; chapter seams pass as a faint glass rod.
   - Stroke glyphs, smaller cells and a quieter background make shapes read; a subtle blue drift runs through the letters.
   - The timeline now covers 2018 to 2026 and the four services, with eight objects; no GDP or bank statistics.
   - Sections 06 (rule builder) and 07 (proof) became *Build your own setup*; the offline copy and one-file edition moved to quiet footer links.
   - Section 02 is drawn in letters.
10. **Pixel mosaics:** "pixel mosaics in shades of blue, baby blue, cyan and Apple blue for background elements, but not a lot". A first pass covered too much and sat behind the words, so the second has fewer, smaller clusters on the scene side only.
11. **Fourth round:** "look into the ChatGPT work and the previous work, create and improve; if the narrative doesn't make sense, make it make sense; use the tools from the repositories".
   - **Story:** chapter 01 became one argument (the country builds its own; the home still rents; Ark answers), in chronological order with two bridge lines; *Cut the cloud* now recalls 2018; the page became one day, with night for the house and cinema.
   - **Look:** ChatGPT's light sky merged with the glass: day and night palettes blended by the story, stained-glass headlines by day, frosted panels with shadows, a theme button.
   - **Glass:** rebuilt as three passes, with real frost from mip levels, pointer-following light and fluted-glass seams; about 70% faster in the test renderer.
   - **Setup:** the chosen place now stands beside the list, drawn in letters, and pours away when another is chosen.
   - **From the repos:** LiquidGlass optics (extended with shadow and frost), the shaders library's FlutedGlass model, unslop's rules (sentence case, two weights, one accent, quiet chrome, no hue gradients on chrome, "let a few cells change slowly" from its glyph notes) and ponytail's (native controls, one stylesheet, one easing).
   - **Fixed on the way:** glass headlines were misplaced on phones (the text mask's texture kept its first size when resolution adapted); mosaics no longer land on a real 3D image.
   - Found on the way: clearing a multisampled render target doesn't update its texture, so sections without a scene showed a stale cinema frame (now an empty render); and the page's scrim had been dimming the glass (now inside the compositor).

12. **Fifth round:** "study the ChatGPT version, I'm very fond of it; learn from both". What it does better, and what was taken from it:
   - **Solid, bold headlines.** By day, headlines are weight 700, crisp dark ink drawn by the page itself. Liquid glass takes over only at night, where it reads well on dark. (The earlier day glass was soft and weaker.)
   - **A vivid sky at the top only**, easing to clean white paper below; night is deep navy `#061322`, not black.
   - **The four services as one group**: *Today: Global services. Local compromises*, four cards (Google Drive, Netflix, Spotify, Alexa) you can scan at once, while their objects take turns beside them.
   - **Details:** uppercase chapter labels, a header that steps aside while reading down and returns on the way up, a labelled Dark button, the current language as a pill, a footer on its own surface, and real titles in the cinema (on generated covers; no artwork is copied).
   - **Kept from this version:** night for the house and cinema, the setup scene, the story order, sourced figures only.
   - These choices override some of the unslop rules used earlier (no cards, sentence-case labels, weights up to 600): the owner's preference wins.
13. **Sixth round and after:**
   - **Glass that moves with the page:** the header, buttons and night headlines moved from the canvas to CSS; they had trailed behind the page while scrolling.
   - **Smaller, flashier letters:** 6 × 11 px cells, a blue ramp by brightness, a sweeping band of light, the pointer lighting and stirring letters, and a shuffle as chapters change.
   - **Faster:** letter scenes render small, one pass instead of two when no seam is on screen, house shadows only when the gate or roof moves, no backdrop blur over the canvas, blur only on headline words. Letter chapters went from about 5–7 to about 12 frames a second in the software renderer used for testing.
   - **Phones:** letters stay out of the half where the words sit; the setup's text slides over its place; the hero's counter line is hidden.
   - **The receipt** replaces the four service cards.
   - **New scenes:** *03 Connected* (devices around the machine, light along the links) and *Dawn* (sunrise over dunes and the house) before the last section; chapters renumbered.
   - **Real covers** in the cinema, at the owner's request.
14. **Launch check and fixes (December 2026).** The whole site was checked in real browsers, then repaired.
   - **Phones:** words no longer run over the cinema covers, the machine in *Yours* or the device names in *Connected*, and they stay readable over the lit rooms in *Control*.
   - **Lost in the build:** the CSS minifier had dropped the focus pull everywhere, and the frosted glass in some browsers. It now gets a list of browsers to build for.
   - **Night:** the sheen cut the tails off headline letters, and text could rest grey on grey between day and night.
   - **Arabic:** taller lines, headlines that break where they should, joined letters in small labels, prices that keep their order.
   - **Behaviour:** *Text mode* pressed while loading, cutting the cloud during a trip, lost graphics, old browsers, the whole page by keyboard.
   - **Offline copy** rewritten: a save is all or nothing, and an update can't break it.
   - **Language:** the main address opens in the visitor's own.
   - **For hosting:** the domain set in one place, a sitemap, a 404 page, caching, `.nvmrc`, 200 KB fewer fonts, a security update of Vite.
   - **Speed:** a third less to download for the first screen (the 3D models went from 450 to 180 KB), the script asked for before the fonts, the house's shapes made once instead of three times, shaders prepared in the background, and no `Cross-Origin-Opener-Policy`, for iPhones (see [Hosting](#hosting)).
15. **Brought over from the later ChatGPT version (27 December 2026).** That site, at `ark-tech-sovereignty.starryfinch16.chatgpt.site`, had moved on since the copy of 10 November in pull request #2. At the owner's request, everything it had and this one lacked was added:
   - **Added:** the changing title, *Give an old computer a second life*, *This page does what it says* (which had left this version in November), the steps in *Start*, a computer you already own in *Yours*, the right to store media in *Cinema*, and the ministry's own page as the source for online criminal records.
   - **Left out:** four more real covers (the permission covers eight), and Google One's limited support in Mauritania (no source confirmed it).
16. **A page of projects (28 December 2026).** "Add Clean Team to the carousel; a page dedicated to projects; separate mobile from websites from games."
   - **Added:** Clean Team on the wheel, the projects page in three languages, and links to it from the header, the footer and the wheel. The group *Apps* is now called *Mobile*.
   - **Shared:** the head, header and footer moved from `Page.astro` to `Layout.astro`; the pictures and addresses of the pieces to `pieces.ts`. The home page itself changed only where the wheel and the links did.
   - **Then:** "Mobile apps: add Ark Home and show screenshots from the apps, not these app icons." Ark Home joined the group, and the four apps show their real screens.

---

## Known limitations and next steps

- **Not yet tested** on a real phone, in Firefox, or in Safari outside the iPhone simulator.
- **Speed on phones** is unmeasured: a slowed-down Mac says little about a phone's graphics chip. Check the two night-house chapters (real 3D with shadows) on a mid-range phone first. The adaptive resolution lowers the render size when frames are slow.
- **Accessibility:** structure, focus styles, reduced motion, text mode and labelled controls are in place; glass headlines keep their real words in the page. A pass with a real screen reader is still to do.
- **iPhone, night chapters:** the strip behind the clock stays light. Safari picks its colour once, when the page opens.
- **The share image** is in English for all three languages.
- **`npm audit`** lists five advisories in the SVG optimiser that Astro brings along for building. None of it reaches visitors. Don't run `npm audit fix --force`: it would replace Astro 7 with Astro 5. Update Astro once a release clears them.
- **Before launch:** native review, real phones and one source to open by hand (see [Before going live](#before-going-live)).
- **Optional:** add the Studio Hosqo free packs; add a WebGPU layer with the `shaders` library; a Mauritanian artist collaboration for the house patterns; real photography or footage if wanted later.

---

## Credits

- **Type:** IBM Plex Sans, IBM Plex Sans Arabic and IBM Plex Mono, SIL Open Font License
- **3D:** three.js, MIT
- **Glyph rendering** after ascii3d by Alec Jacobson, with his support
- **Liquid glass** after LiquidGlass by @ybouane, MIT
- **Fluted glass seams** after the shaders library by Shader Effects Inc., MIT
- **Design review:** unslop by Damir Sokolovsky, CC BY 4.0
- **Engineering approach:** ponytail by Dietrich Gebert, MIT
