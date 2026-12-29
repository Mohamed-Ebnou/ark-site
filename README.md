# Ark Labs — website

The website of Ark Labs, who make smart homes, games, websites and mobile apps in Mauritania. Six pages, and one for the credits:

- **Home** says who Ark Labs are: what they make, what they want, who they are, and how they work.
- **[Smart home](#the-smart-home-scene-by-scene)** tells one story, whose motto is **tech sovereignty**: you pay for technology you never really own; Ark Labs puts the hardware in your house; your home keeps working without the cloud; you control all of it yourself, in your language; and the house does what *you* want.
- **[Games, Websites and Mobile apps](#the-three-project-pages)** show the projects.
- **[Experimental](#the-experiments)** shows what is still being tried out: for now two hands that play cards, to try in the browser, and what comes next for them.

Two names, not to be mixed: **Ark Labs** is the company, **Ark Home** is the system it puts in a house (and the app that goes with it).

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
npm run test:e2e     # browser tests against dist/ (needs Playwright + Chromium installed)
```

The output in `dist/` is plain static files and can go on any static host: see [Hosting](#hosting).

---

## Before going live

- [x] **Domain:** `arkmauritania.com`, set as `site` in `astro.config.mjs`. That is the only place: canonical links, language alternates, the share image, `sitemap.xml` and `robots.txt` all follow it.
- [x] **Contact details:** set in `src/site.ts`. They appear at the end of every page and in the menu of a phone.
- [ ] **An address at the domain:** Cloudflare's Email Routing is on for `arkmauritania.com`. Once the owner has pressed the link in Cloudflare's email, `contact@arkmauritania.com` gets its rule (it passes everything on to their mailbox), a test message, and then its place in `src/site.ts`. Until then the site shows the old address.
- [x] **Permission** from Alec Jacobson for *ascii3d*: the owner confirmed on 26 December 2026 having it (see [Assets and licences](#assets-and-licences)). Keep it on file.
- [ ] **One source by hand:** UN-ESCWA's page (the 2022 agenda) refuses automated visits. Open it once in a browser. The other seven were read in December 2026.
- [ ] **Native-speaker review** of the French and Arabic copy in `src/i18n.ts`.
- [ ] **Real devices:** an iPhone, a mid-range Android phone and a laptop. What was already checked, and on what, is under [Tests and checks](#tests-and-checks).
- [x] **Share pictures:** one for each page in `public/share/` (1200 × 630), taken from the pages themselves, with the name and the owner's own logo. They have no other words, so all three languages share them. Take new ones when a page changes its look.
- [ ] **Store links:** once an app or a game is out, add its address in `src/site.ts` (`links` for the App Store and for websites, `android` for Google Play); its link then shows by itself. Drive, El Wessit and Livrar were not found in either store on 29 December 2026.
- [ ] **The founders' names in Arabic letters:** the Arabic home page shows them in Latin letters until the owner sends the spelling (`founders` in `src/site.ts`).
- [ ] **Optional textures:** the free Studio Hosqo packs can be added; see [Assets and licences](#assets-and-licences).

### Hosting

The host is **Cloudflare Workers**, serving files only, with its settings in `wrangler.jsonc`. In this order:

1. **Domain.** Done on 26 December 2026: `arkmauritania.com` is in Cloudflare, and Spaceship, the registrar, points to its nameservers. Leave DNSSEC off at Spaceship. Cloudflare shows the domain as *Active* within a day; DNSSEC can then be turned on from there.
2. **Site.** In *Workers & Pages*, choose *Create application*, then *GitHub*, and pick this repository.
   - Name: `ark-site`. It must equal `name` in `wrangler.jsonc`.
   - Build command: `npm run build`, not `astro build`. Its second half compresses the 3D models and completes the security policy.
   - Deploy command: `npx wrangler deploy`, the default. Node comes from `.nvmrc`.
   - From then on every push to `main` goes live. Other branches get a test address of their own (`npx wrangler preview`, which needs the `previews` line in `wrangler.jsonc`). It answers only while *Preview* is on under *Domains* > *Worker URL*. Anyone with the link can then open it; search engines are told to stay away. The site's own `workers.dev` address is switched off (`workers_dev` in `wrangler.jsonc`).
3. **Address.** Once the domain is *Active*: in the Worker's *Settings*, under *Domains & Routes*, add `arkmauritania.com` and `www.arkmauritania.com` as custom domains.
4. **Always secure.** For the domain, under *SSL/TLS* > *Edge Certificates*, turn on *Always Use HTTPS*. The faster connections browsers use need https.
5. **No tracker.** Cloudflare adds its own analytics script to pages by default; the Content-Security-Policy blocks it, but this site promises none. Turn off *Web Analytics* for the domain. Where that switch is missing, as it was here, add a *Configuration Rule* under *Rules* instead: name `No analytics`, all incoming requests, *Disable Real User Monitoring (RUM)*. Then switch off *Network Error Logging* under *Network*, which asks browsers to report failed visits to Cloudflare. Both were done on 27 December 2026.
6. **Look.** Open `/`, `/fr/`, `/ar/`, `/smart-home/`, the three [project pages](#the-three-project-pages), `/experimental/` and the hands behind its button, `/projects/` (it should forward to `/games/`), a made-up address (it should say 404) and `/sitemap.xml`.

Good to know:
- **Headers:** `public/_headers` carries a strict Content-Security-Policy, privacy headers and caching, in the format Cloudflare and Netlify read. On another host, set the headers of the built `dist/_headers`, which has the fingerprint of the one inline script.
- **Two more sites at this domain,** each a Worker of its own from its own repository: `larkab.arkmauritania.com` and `clean-team.arkmauritania.com`. A push here doesn't touch them.
- **Old addresses:** until 29 December 2026 the story of the house was the home page. An old link to one of its chapters, such as `/#control`, is sent on by `src/scripts/main.ts`: Cinema to Tasufra on the apps page, the small game to the games page, the rest to `/smart-home/`. Until 28 December 2026 all projects were on one page. `public/_redirects` forwards `/projects/` to `/games/` in each language, in the format Cloudflare and Netlify read. `npm run preview` doesn't read it.
- **Email addresses** sit between `<!--email_off-->` comments. Cloudflare otherwise swaps every address for a code that its own script turns back, so without JavaScript nobody could read it.
- **HSTS** is left out on purpose. Browsers remember it, so it ties the domain to https for as long as it says. Turn it on once the site has settled.
- **`Cross-Origin-Opener-Policy`** is left out on purpose too. With it, Safari on the iPhone (simulator) waited about a second and a half before leaving any page of this site, also when the main address sends a French or Arabic phone to its own page. Without it, that page shows 0.1 seconds after the address is opened. What the header would add: a website that opened this one in a new tab could no longer send that tab somewhere else later.

---

## The home page

`src/components/Home.astro`. From top to bottom:

- **First screen:** the logo, very large, as a window. Inside it plays what the headline names: the villa, a scene of a game, a website scrolling by, the screens of the apps. *We make smart homes* turns into *games*, *websites* and *mobile apps*; word, picture, link and the colours behind the page change together, every 4 seconds, all from one place (`src/scripts/front.ts`), so they can't drift apart. The logo is cut out with CSS from the same points as everywhere (`windowClip` in `src/mark.ts`). Pointing at it holds the picture, a press opens that page, a button stops it. Each picture is fetched just before its turn. Without JavaScript or with reduced motion it stands still, and one sentence names all four; screen readers always get that sentence. This page needs no 3D engine.
- **Five doors,** each a link to its page: the villa with its lights coming on (a silent film of the 3D scene, `public/film/villa.mp4`), a scene of a game, a website scrolling by, phones rising from the bag, and, across the whole width, two hands playing cards (`public/film/hands.mp4`). They move only while they are on screen, and one button stops all of them.
- **What we want:** one text in very large letters. Its words start pale and light up one after the other on the way down, and stay lit.
- **Who we are:** the company in one large sentence, and small below it the founders and the partners, with the logos of Ark Labs and Overcode at the same height. The two are separate companies: the site says *Partners*, nothing more.
- **How we work** (`Steps.astro`): one phone stands still while the page scrolls. A message is written on it, the message becomes a pencil drawing of an app, and the drawing becomes the real app, Ark Home, line by line in the same places. Without JavaScript or with reduced motion there are three phones side by side.

Nothing on this page is counted, at the owner's wish: no numbers of projects, people or years.

The owner's rule for this page: nothing forced, because people feel when something isn't authentic. So it has no slogans about size, no invented history and nothing that can't be checked.

**Every page ends the same way** (`Contact.astro`, placed by `Layout.astro`): a large question that fits the page, WhatsApp and email, where else to go, and the name very large along the bottom edge. There is no small print any more, at the owner's wish. The licences of some models and films ask for their makers to be named on the site, so those stand on a page of their own, `/credits/`, behind the word *Credits* in the column *Company*. It stands directly on the flowing colours; the smart home gets them only here. The WhatsApp button brings a first sentence that fits the page, for example *Hello Ark Labs, I want a website*, in the visitor's language.

---

## The smart home, scene by scene

`/smart-home/`, `/fr/smart-home/` and `/ar/smart-home/`. Each chapter is a `<section>` in `src/components/SmartHome.astro`. Its text lives in `src/i18n.ts`, and its 3D scene in `src/scripts/gl/`. All text is real HTML, so it is readable, selectable and translatable. The 3D sits behind it on one canvas.

| Chapter | What the visitor sees | Built in |
|---|---|---|
| **Opening** | *Your home. Under your control*. The villa at night, seen from its garden: the lights come on one room after the other, under a clear sky. The first line turns from one place to the next: home, office, store, building. The counter shows how many requests this page has sent to other companies. | `gl/night.ts` |
| **01 Going digital** (الرقمنة) | *A country going digital, on tools made for somewhere else*. One argument in three beats. **The country:** in 2018 the only submarine cable was cut and Mauritania went offline; the answer was to build (the 2022 national agenda, records online through Houwiyeti and Khidmati in 2025, 800+ procedures on one platform in 2026). **The home:** *the country is building its own; at home, digital life is still rented from far away* shown as a **receipt** typed onto the page under the cloud it hangs from: Google Drive past 15 GB, Netflix US$ 7.99, Spotify US$ 3.29, Alexa with no Hassaniya, and *Owned at the end: 0*. It prints line by line as it scrolls in and drops away as it leaves. **The answer:** *progress should reach the light switch, too. Ark is made here, and it runs in your house*. Each fact has an object; the ones that hang from a cloud abroad pour away like sand as they scroll past. | `gl/rented.ts` |
| **02 Yours** | Grains of sand gather into the small machine Ark runs on (sand becomes silicon), then the machine opens into four labelled parts. **The one chapter in real 3D, not letters:** brushed titanium over graphite with a clear coat, a cool rim light, a soft contact shadow and a blue status light that blooms, standing on the page itself. | `gl/device.ts` |
| **03 Connected** | *Every device answers to the house*. Eight devices (bulb, camera, lock, speaker, screen, phone, air conditioner, gate) leave the machine and take their places around it, with light running along each link both ways. The speaker and the lamp are real models (Khronos glTF sample assets, reduced to their shape: about 45 KB each instead of 15 MB together); the rest are built in code. Drawn in letters, each device labelled with its name (following it in 3D, in three languages); it turns toward the pointer. | `gl/network.ts` |
| **04 Offline** | A modern villa at night under clouds, with threads running from its roof mast up into the cloud. *Turn the lights on* (a simulated trip to a server abroad, labelled as simulated), *then cut the cloud and try again*. The threads fall, the clouds clear to stars and a moon, and the house answers instantly. That time is **measured** on the visitor's device. | `gl/night.ts`, `gl/house.ts`, `scripts/main.ts` |
| **05 Control** | *The whole house, at your fingertips*. The same villa seen from above. Its roofs lift off as you arrive, and you look into the furnished rooms. Small glass dots show what answers: a room's light, the pool and garden, the gate. Pressing the house itself works too. Three buttons under the words set everything at once: *Arrive home*, *Night*, *Away*. The first time the chapter comes into view, *Arrive home* plays by itself, unless the visitor was quicker. The dots are real buttons, so they work with the keyboard and with screen readers. | `gl/night.ts`, `scripts/main.ts` |
| **06 Your setup** | Morning again. *Build your own setup, tailored to you*. Choose a place (Home, Apartment building, Office, Store): the list shows what Ark does there, and the place itself stands beside it, drawn in letters. Choosing another pours the old one away and the new one takes its place. Plain radio buttons and CSS `:has()`, so the list works without JavaScript. | `gl/places.ts`, Page markup, `site.css` |
| **07 Digital independence** | *Give an old computer a second life*. What a spare laptop or desktop can still do as a home server, and three reasons: keep useful hardware in service, choose what you pay for (Spotify's 2025 price rises, with their source), choose who you support. No 3D scene. | Page markup |
| **Dawn** | *Tech sovereignty starts at home*. The sun rises behind dunes and the villa, rays turning slowly, with a call to build your own setup. | `gl/dawn.ts` |
| **Start** | *Start with your place*: how it goes (we check, agree, install, show you), three offers (Ark Home, Tasufra, Installation) and contact. | Page markup |
| **The small game** | Not here any more: it closes the [games page](#the-three-project-pages). | `scripts/game-core.ts`, `scripts/game.ts` |

**The arc.** The page opens before the villa at night, then tells one day. Daylight for the country, the argument and the machine; night falls as you reach the house (*Cut the cloud* recalls 2018: the cable is cut again, on purpose, and the house keeps working), and morning returns for *Build your own setup*. The hero's promise, *nothing rented, everything yours*, is what chapter 01 sets up (everything at home is rented from abroad) and what chapters 02 to 05 answer one by one.

### The three project pages

`/games/`, `/websites/` and `/apps/`, and the same three under `/fr/` and `/ar/`. The tabs in the top bar and links in the footer lead there. They don't need the 3D engine and work without JavaScript.

The pictures stand on the page itself, without a box or a frame. Each page moves in its own way:

- **Games: strips that open.** One wide band per game, cut into four strips, each a different side of it. One is open and plays a silent scene of about four seconds; then the next one opens. Pointing at a strip, reaching it with the keyboard or tapping it opens it, and it plays again as long as the pointer or the keyboard stays. A press on the open strip starts the whole film, with sound. On a phone the strips lie one above the other.
- **Websites: a window that scrolls.** The real pages of each site scroll by from top to bottom, one page after the other. Their names under the window light up and can be pressed. A press on the window opens the site. The script moves the pages itself, on every frame: with a CSS animation Safari paints only the part of a tall picture that was in view at the start, and the rest of the window stays empty. On a phone the window stands upright and shows the site as a phone does. Each language shows the site in its own language; Clean Team and Larkab have one version for everybody. **Overcode** comes last, under the label *Our partner*.
- **Mobile apps: three phones side by side.** One stands in the middle. Point at it, or reach it with the keyboard, and two more slide out from behind it, straight and equally tall. On a touch screen that happens in the middle of the screen. An app with only one picture stands alone, its phone as large as the others.
- **Tasufra: three phones in a leather bag.** *Tasufra* is one name for three apps: music, films and books. Their phones stand in a leather bag with fringes, and only their tops show. At the same moments as above they rise out of it, each with its name; then each goes once through its three pictures and stops. The bag is two pictures, its far side behind the phones and its near side before them (see [The bag](#the-bag)).
- **Colours that flow.** Soft colours with a fine grain fill the page and melt into the next project's as you scroll: gold and night blue for *Ichir*, green for *Belote*, pink for K-world, blue for Ark Home. The home page and the experiments have them too. Where projects stand side by side, the one pointed at decides. Each has three colours for light and three for dark mode in `src/pieces.ts`. `src/scripts/flow.ts` draws them with a few lines of WebGL of its own, without the 3D engine; the browser's bars take a plain colour made of the first two (`ground.ts`; all three together would mix to grey). It rests while the page is hidden, or while the menu, a film or the small game fills the screen, stands still with reduced motion, and without WebGL or JavaScript there is a fixed gradient. The look follows Filip Panov's grainy gradients, which the owner likes; nothing of them is used.
- **With Overcode.** Seven of the apps were made with Overcode and say so in a small line, with a link (`withOvercode` in `src/site.ts`).
- **The small game** closes the games page, from edge to edge. A man in a blue boubou runs home from his tent while night falls: over dunes and the roofs of an old stone town, past an oasis, over a lake on a camel, and through a sandstorm that pushes him back. He opens three boxes that spell *You deserve sovereignty* and collects up to 33 stars. A scorpion or a rolling bush throws him back a little and costs three of them; a fall only costs the way back to the last box or flag. The villa's gate opens once all three boxes are open.
  - **One finger is enough.** On a touch screen he runs by himself; a tap is a jump, a longer press a higher one, a swipe turns him round. With a keyboard: arrow keys and space. In Arabic everything is mirrored.
  - ***Play* takes the whole screen.** An iPhone doesn't allow that to websites, so there the game covers the page. Esc or the X leads back. Before *Play* the page scrolls past it as past any picture.
  - **The end:** the lights come on, fireworks rise, and his stars fly up and form the logo, in gold if he has them all. His time and his best result stay on the visitor's own device.
  - The tune, the wind and all sounds are made in the browser, start with the first press and have a switch. With reduced motion nothing shakes.
  - Loaded only when it comes near. `scripts/game-core.ts` has the level and how things move, `scripts/game.ts` the drawing, sound, fingers and keys.
- **Nothing runs unseen.** A strip or a window moves only while it is on screen, never behind an open film, and each has a button that stops it. With reduced motion or a data saver nothing starts by itself; strips and pages still open with a press.
- **Labels.** An app shows its links, *App Store* and *Google Play*, or nothing. A press on its phones opens the App Store, or Google Play on an Android phone. A game says *Coming soon* until it has an address, except the untitled one (`quiet` in `src/site.ts`), whose name already says that it isn't finished.

**To add a project:** its words in `work.items` (`src/i18n.ts`, all three languages), its address in `src/site.ts` once it has one, its colours in `src/pieces.ts` if it is an app, and its pictures in `src/assets/work/`. Unit tests fail if one is missing or has the wrong shape.

| Kind | Pictures, named after the project's id | Also |
|---|---|---|
| App | `<id>-1.webp` stands in the middle, `-2` slides out before it, `-3` after it; all 600 × 1305, a whole iPhone screen. Or only `-1`: then its phone stands alone. Tasufra's are `music-…`, `films-…` and `books-…` | |
| Game | four stills, `<id>-1.webp` to `-4`, 16:9; the point a closed strip should show is in `focus` (`src/pieces.ts`) | four names in `parts`; in `public/film/` a silent clip for each strip (`<id>-1.mp4` to `-4`) and the film (`<id>.mp4`), whose length and size the build reads and writes on the page |
| Website | each page as one tall picture: `page-<id>-<n>-<language>.webp`, 1920 px wide, and `…-phone.webp`, 780 px wide; without the language if the site has only one | the names of its pages in `parts` |

### The experiments

`/experimental/`, `/fr/experimental/` and `/ar/experimental/` (`src/components/Experimental.astro`). For now there is one experiment: two hands that play cards, made for *Belote*.

- **The tab is light.** It shows a silent film of the hands, says what they are, and explains what their next version will bring. It needs no 3D and works without JavaScript.
- **The hands are a page of their own,** `/hands/`, `/hands/fr/` and `/hands/ar/`, and fill the whole window. They are downloaded only after a press on *Try the hands*: 9 MB on a computer, 7 MB on a phone. The button says so. An arrow leads back. They need WebGL 2, and say so where it is missing.
- **They are made in another repository, `card-hands`, which is private.** This one is public, so only the finished page comes here, packed. Nothing in `public/hands/` or `src/hands.json` is edited by hand.
- **To put a new version online,** once the owner has approved it: with both repositories side by side, run `npm run hands` here. It packs the page and writes the version and the sizes that the tab shows. Then look at the words in `lab` (`src/i18n.ts`): *next* tells what is still to come. The film and its still picture come from `clip.mjs` in the other repository.
- **Their words** in the three languages are in the other repository too (`site/words.js`).
- **What must never come here:** photos or films of the real hands that version 3 will be made from.

### Where there is no 3D

Without JavaScript or WebGL 2, in a browser too old for `@media (scripting)`, or when the 3D fails to load, the browser shows the whole story as a calm plain page. That happens by itself; the *Text mode* button that did it by hand was removed at the owner's request. Where JavaScript runs, the cloud demo, the three buttons of *Control* and the setup picker still work on the plain page, because they are plain HTML.

---

## How the 3D works

- **One canvas, one renderer.** `gl/stage.ts` owns a single full-screen WebGL canvas behind the page.
  - **Chapter selection:** it works out which chapter sits at the middle of the screen and how far through it you are (0 to 1), then renders only that chapter's scene. It fades through black at chapter edges.
  - **Lazy loading:** scenes load only as you approach them; the next one is prefetched. Its shaders are prepared in the background, so its first frame doesn't hold up the page.
- **Glyph renderer (`gl/glyphs.ts`).** Two GPU passes:
  1. One pass reads the rendered scene **once per character cell**, measures brightness in six regions of the cell (2 × 3), and picks the letter whose shape matches best. Matching on shape keeps edges crisp. The idea comes from Alec Jacobson's *ascii3d*, re-implemented here for the GPU; no code was copied.
  2. The second pass draws that letter from an atlas, tinted with the scene's own colour.

  The letters are the page's word: *sovereignty* in English, *souveraineté* in French, and *السيادة التقنية* in Arabic. In Arabic the scenes are literally drawn in Arabic letters.
- **Day and night** (`gl/stage.ts`, `site.css`). One number, `--night`, runs from 0 (day) to 1 (night). Chapters marked `data-sky="night"` (the villa's chapters) ask for 1, the others for 0. The change plays by the clock, in about a second, once a chapter crosses the middle of the screen. (Tied to the scroll, as it was at first, a page left resting on a seam stayed half-way, where no ink colour can be read.) Landing in the middle of a chapter, by a reload or a jump, switches at once. The page's own colours follow every second frame: recolouring everything is the dearest step of the loop. The stage writes it to the shaders and to the page, where every colour token is a `color-mix()` of its day and night value. Ink flips from dark to light quickly around dusk, so text never sits grey on grey. On phones the picture makes way for the words that scroll up through it: white letters behind white words could not be read. In dark mode it is night everywhere. Browsers without `color-mix` get the night palette throughout.
- **Passes** (`gl/glyphs.ts`).
  1. *Cells:* one texel per character cell (6 × 11 px, 8 × 13 in Arabic) picks the letter whose shape matches the scene there. Scenes drawn in letters render to a small target, one texel per tap of this pass, not at full retina size.
  2. *Base:* the page's paper and everything on it. By day the paper is a sky easing to white and the scene is blue ink; by night it is deep navy and letters (or the real 3D image, tone-mapped) give light. Mosaics and the text-side dimming live here. When no chapter seam is on screen, this pass goes straight to the screen.
  3. *Transition:* only near a chapter seam, the picture pixelates into blocks and resolves into the next chapter (Pixelize from gl-transitions, MIT).
- **Bloom.** Real 3D keeps its light above 1; the base pass adds a glow from the scene's blurred mip levels, so lamps, lit windows and the status light glow. Scenes without a background leave the page's paper showing through.
- **Glass on the page.** The header, buttons, choices and night headlines are glass drawn by the page itself (CSS), so they move with it while scrolling: frosted see-through for normal controls, bright blue glass for main actions, and a white-to-pale-blue sheen on headlines at night. (Painting them on the canvas, as an earlier round did, made them trail a frame behind the page.)
- **Readable letters.** Besides the page's word, the atlas has strokes (`- | / \\ _ : = #`), so edges and outlines are drawn as lines and silhouettes read as shapes. Very dim cells stay empty for a quieter background.
- **Flash.** Letters take a blue ramp by brightness (navy to electric blue by day; deep blue, Apple blue, cyan and white at night, with a faint glow per cell). A band of light sweeps across them every few seconds; the pointer lights and stirs the letters it passes; letters shuffle as a chapter arrives and leaves, then settle.
- **Pixel mosaics.** A few small clusters of square tiles in four blues (baby blue `#89cff0`, cyan `#64d2ff`, Apple blue `#2997ff`, deep blue `#0071e3`) sit in the background. They drift slowly, twinkle, and scroll at half the page's speed. They appear only where the scene is dark, so they never cover objects or letters, and mostly on the scene's side of the screen, away from the words. They're kept sparse on purpose: a couple of clusters per screen.
- **Crumbling.** The "pour away" effect shifts each column of character cells downward at its own speed and scrambles the letters as they fall. It costs almost nothing.
- **Comfort and speed:**
  - the sharpness follows the frame rate, measured against the shortest wait between two pictures this browser has managed so far. A slow graphics chip gets a smaller picture within a few frames. A browser that limits itself, for example to 30 pictures a second to save power, keeps the full sharpness;
  - the villa's lamps cost nothing, because their light was worked out in advance (see [The villa](#the-villa)). Only the moon casts a live shadow, redrawn while the gate or the roofs move. Phones get the plain kind of shadow: the soft kind needs something from the graphics chip that very old iPhones and Apple's simulator don't have;
  - nothing is drawn while no chapter needs a scene, and browsers pause the loop in hidden tabs;
  - device pixel ratio is capped;
  - `prefers-reduced-motion` freezes scene time and turns off the text focus effect.
- **Films** (`scripts/projects.ts`): a card's silent piece is fetched only when the card comes near, and the whole film only when asked. Safari plays a film only from a server that sends it in pieces. Cloudflare doesn't do that for these files (tried on the live site), so they are fetched whole and played from memory; that is what `media-src blob:` in `public/_headers` is for.
- **Fallbacks:** without WebGL 2, or after an error while starting the stage, the plain page stands in. Phones take the graphics away from a tab left in the background; when they come back, the stage starts afresh.

---

## The villa

The house is a modern villa. One script models it, furnishes it, works out its light and writes the file: `scripts/villa/build.py`, for Blender 4.5.

```bash
blender -b --factory-startup --python-exit-code 1 --python scripts/villa/build.py -- public/models/villa.glb --samples 640 --quality 76
```

- **What stands there:** white blocks with tall glass fronts and wooden slats, a bedroom block raised over the carport, a lit pool with a wooden deck, a lawn with low hedges and path lights, solar panels, and a slatted gate with two wings. Living room, kitchen and bedroom are furnished. No palm and no other tree, at the owner's request.
- **Light worked out in advance.** Blender follows the light of each group of lamps once and stores how much of it reaches every surface, in one grey picture with a tile per group: living room, bedroom, kitchen, garden, pool, and the night sky with the roofs on and off. The page multiplies each tile by how far that light is up. So light falls through the glass onto the garden as it would in a real house, and a room's lamp costs one number.
- **Surfaces** (plaster, stone, boards, grass, weave) are drawn by the page's own shader from where they are; no pictures of materials are downloaded. The water shows its floor, moving light, and the lit rooms lying on it.
- **What moves:** the roofs (they lift off in *Control*), the two wings of the gate, and the fan of the air conditioner.
- **The file** has about 14,000 triangles and weighs 646 KB, 369 KB as sent. It also says where each room and the gate are, so that a press finds them. The same file stands in the opening, in chapters 04, 05 and 06 and in the closing scene; in Arabic it is mirrored, like the page.
- **To change it,** edit the script and run it again (about two and a half minutes on an M-series Mac). `--look picture.png` renders a picture instead of the file.

**Why not `ARK.glb`** (the model the Ark Home app renders): it is an office interior exported from Sweet Home 3D, with office chairs, toilets, cabinets and stairs. It contains a third-party "MamaGreen" logo, and it would publish a real floor plan on a public site.

### The bag

`scripts/tasufra/build.py`, also for Blender 4.5, sews the leather bag of the apps page: painted leather with a pattern of diamonds and triangles, a stitched rim, tassels and fringes, all drawn by the script.

```sh
blender -b --factory-startup --python-exit-code 1 --python scripts/tasufra/build.py -- <folder> --samples 220 --width 1800
for side in back front; do cwebp -q 80 -alpha_q 90 -m 6 <folder>/$side.png -o src/assets/work/tasufra-$side.webp; done
```

It makes two transparent pictures of the same size, `back.png` and `front.png`. Everything in it is measured in widths of a phone, as in `site.css`: change one and look at the other.

---

## Design

The direction came from the owner's requests: a cool, edgy site, not literally a gallery; Apple-blue accent; text that comes from blurred to sharp as you scroll; no "AI-looking" cards; Mauritanian identity subtle, never on the nose. It also follows the **unslop** review rules.

- **Colour:** two palettes from one ramp, blended by time of day.
  - **Day:** sky `#b0daff` easing to paper `#f6faff`, ink `#0e2439`, secondary `#41566b`, muted `#5c7084`, hairlines at 12% ink. **Night:** background `#061322`, text `#f5f5f7`, secondary `#a1a1a6`, muted `#86868b`, hairlines at 10% white. The day sky is a tone shift inside one hue, kept to the scene; chrome stays neutral.
  - **One accent:** Apple blue. As ink it is `#0068d6` by day (5.3:1 on the paper) and `#2997ff` by night; filled buttons are `#0071e3` with white text in both.
  - Blue is used rarely: primary buttons, chapter numbers, the big fact years, selection, glass buttons and timeline figures, markers, a subtle drift in the letters, the status light on the device, and the network threads.
  - Warm amber exists only as **light**: the lit rooms, and the dots in *Control* that stand for a light that is on.
- **Light and dark.** The site is as dark as the device, until somebody presses the moon; then that counts, on this browser.
  - `src/scripts/theme.js` settles it in the head of the page, before anything is drawn, and follows the device while the page is open. Without JavaScript the same happens in CSS.
  - By day the page says `color-scheme: light only`, by night `dark`. Without *only*, Safari 27.3 on a dark phone recolours a light page by itself ([Adaptive Dark Mode](https://webkit.org/blog/18541/)): header, lines and logo, but not the canvas behind them. That is where grey came from.
- **Safari's strips.** On an iPhone, Safari fills the strips behind the clock and under its own bar with one plain colour, taken from what is fixed to the edges of the screen; what belongs to the page runs on under them. So there (`:root.under`, set by `theme.js`):
  - the colours lie on the page itself and are as long as it, drawn small, with their grain as a layer of its own. At both ends they melt into their ground;
  - behind the smart home the 3D has to stand still, so it melts into the page's plain colour, held above and below by an `.edge` 12 px high (Safari takes no notice of less than 11). At the end of the page both go;
  - the small game goes on above in the colour of its sky and below in that of its sand; around a film it is black;
  - after the menu or the game has gone, Safari keeps its colour until another layer comes. So one does, unseen, for a tenth of a second (`refresh` in `tint.ts`);
  - the header fades where it is instead of sliding over the edge, which left a flat strip behind.

  Android's bar takes the same colours through `theme-color`.
- **Type:** IBM Plex Sans, IBM Plex Sans Arabic and IBM Plex Mono, self-hosted.
  - Huge editorial headlines (up to 124 px, tight tracking in Latin; Arabic keeps normal spacing and taller lines).
  - Weights 400/500, sentence case, and no final period on headlines (a unit test enforces this).
- **No cards in the story.** Text sits directly on the scene. (The project pages do have tiles: there the pictures are the content.) Legibility comes from thinning the letters and dimming the image on the text side (inside the compositor, under the glass) and a soft halo behind copy, not boxes.
- **Focus pull.** Headline words, then paragraphs, come into focus once they are on screen.
  - An IntersectionObserver marks each one and CSS plays the change by the clock, so nothing ever rests half-clear.
  - It is not a CSS scroll timeline, on purpose. The CSS minifier turned the first version into a rule that browsers reject, so it never ran in the built site; repaired, it left text blurred wherever the page stopped.
  - If the script fails, all text simply stays visible. Off for reduced motion and on the plain page.
- **Layout:** the scene owns one half of the screen and the text the other, mirrored for Arabic. On phones the scene sits above and the text low on the screen.
  - A quiet chapter rail on the edge shows where you are and hides over the first screen. Only its small lines can be pressed; the names appear when a line is pointed at, and until then presses go through to what lies behind them.
  - The top bar holds the logo, the five tabs, a globe (the three languages), a moon (day or night) and *Talk to us*. It steps aside while reading down and returns on the way up.
  - **On phones,** and up to 1000 px wide, where the tabs no longer fit in French, it holds only the logo and one button (`PhoneMenu.astro`). The colours spread out from the button until they fill the screen, and the five pages rise in very large letters. A dot marks the page one is on; touching a name turns the colours into those of its page. Below stand the languages, *Day* and *Night*, WhatsApp and email. Everything fits without scrolling from 320 px on, in two columns when the phone is held sideways. The page behind holds still, the keyboard stays inside, and Escape shuts it. It is a plain `<details>`, so it opens without JavaScript too.
  - A small round button leads back to the top after about three screens. On phones it shows only on the way up or near the end, and it hides while the small game is on screen.
- **Motion:** one easing curve (`cubic-bezier(0.22, 1, 0.36, 1)`); only colour, opacity, transform and filter animate.
- **Mauritania, subtly:** nothing is labelled.
  - **Sand to silicon:** sand becoming the hardware.
  - **Stars:** the cleared sky over the house; Saharan caravans steered by the stars.
  - **The small game:** the blue boubou, a family tent, a caravan on the horizon, and roofs of dry stone as in the old towns.
  - **Arabic:** a first-class voice, down to the letters the scenes are drawn in.
- **The logo** is the owner's own drawing, point for point: one solid shape in one colour. `src/mark.ts` holds the points of the app icon's master file, and a unit test compares them. They feed the top bar, the window of the home page, the end of every page, the last picture of the small game, the tab icon and the plain page's drawing.

---

## Privacy, security

- **No third parties.** No CDNs, no Google Fonts, no analytics, no cookies. Fonts, scripts and everything else are served from the site itself. The counter on the first screen of the smart home page shows this live, from the browser's own record.
- **No offline copy any more.** Until 29 December 2026 a visitor could keep the site on a device. `public/sw.js` stays as a few lines that remove such a copy: without them its owner would see the old site forever. Don't delete it.
- **No one-file editions any more.** Their old addresses lead to the home page (`public/_redirects`).
- **Headers** (`public/_headers`):
  - Content-Security-Policy restricted to the site's own origin. Scripts are files, except the few lines that settle day or night, that pick the language and that fetch missing code again, which `scripts/postbuild.mjs` allows by their fingerprint;
  - `Referrer-Policy: no-referrer`;
  - `nosniff`;
  - a restrictive Permissions-Policy;
  - caching: built files (`/_astro/`) for a year, since their names change with their content; share pictures, films, models and the hands' files for a day; `sw.js` is always checked.
- **Repairs itself after an update.** For up to a minute after a deploy, Cloudflare can answer "not found" for a new file, and that answer carries the same one-year rule, so a browser would keep it. `src/scripts/repair.js`, written into every page, asks again past the browser's copy, up to four times in a minute, and opens the page once more if its main code was missing. When nothing is missing it does nothing.
- **External links** (fact sources, our websites) open with `noreferrer noopener`.
- **Names kept off the site.** The build fails if the output ever contains "Jellyfin" or "Home Assistant" (`scripts/postbuild.mjs`, also checked by a unit test).

---

## Languages

- **Copy:** all words live in `src/i18n.ts`, in English, French and Arabic. Change copy there; the pages pick it up. A unit test fails if any language is missing a key or has an empty string.
- **Routes:** `/` (English), `/fr/`, `/ar/`, and under each `smart-home/`, `games/`, `websites/`, `apps/` and `experimental/`. Arabic pages get `dir="rtl"` and the layout uses logical CSS properties, so everything mirrors, including the 3D composition, the villa, the rail, the fans and the small game. A wrong address gets one 404 page in all three languages.
- **The main address** (`/`) opens in the visitor's own language: the one they last chose on the site, or else the first language of their phone or computer that the site speaks, or else English. `/fr/` and `/ar/` never move anyone, so a shared link opens as it was shared. The choice is kept in the browser, like the moon's, not in a cookie. The code is `src/scripts/lang.js`.
- **Mixed text:** numbers and mixed-direction values that must stay left to right (like "7.6 MB") are marked so.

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
- The three media apps are all called *Tasufra* on the phone. The site shows them as one, with the names Music, Films and Books over the three phones.
- **Pictures of the apps** are the real apps, on an iPhone's screen, so that all phones stand equally tall. Ark Home runs with a made-up house (the photo of its living room is from Unsplash), the three Tasufra apps with a made-up library; no real home and nothing private. Diwan, Warsh Mushaf, B&M Rim and Moushriv use the owner's own store pictures. Seken's show its sample homes, read as a guest. Take new ones the same way.
  - Jaavar Jak's are from its store page and from Overcode's site, overcode.dev; Drive, El Wessit and Livrar have one picture each, from there too. Two more of any of them, and that app slides out like the others.
  - They were cut out of the adverts around them. The clock and battery at the top were redrawn, Drive's missing top strip was added, and the blue dot that showed where its phone was is gone.
  - Jaavar Jak's first picture still shows the name Alaadin. Livrar's shows sample shops with the names of real ones. Products and shops in these pictures belong to their owners.
- **Covers in the three Tasufra apps** are real: world-famous films, series, albums and books. They belong to studios, labels and publishers. On 29 December 2026 the owner of this site accepted the risk that one of them asks for a cover to be taken down; the footer says whose they are. To drop them, take new pictures of the apps. **Don't send these pictures to an app store:** developers [report](https://developer.apple.com/forums/thread/751452) that Apple [turned down](https://developer.apple.com/forums/thread/21550) pictures with other people's covers. The description of the book on one of them was written for this site.
- **Pictures of the websites** are screenshots of the live sites, taken on 29 December 2026. Take new ones when a site changes.
- The project pages link only to what is out. The rest says nothing, or *Coming soon* if it is a game (see [Labels](#the-three-project-pages)).
- **The untitled game is shown with the owner's own recording.** Shots in which the name or the emblem of a real hotel can be read were left out, and the scenes that play by themselves have no close-up violence and no flashes. The film flashes, so its page says so, like *Ichir*'s. Before the game itself is released, the origin of some of its animations has to be checked.
- **Larkab's picture** shows the front page of a news site, with photos of Mauritanian newspapers; they belong to them. **Overcode's** shows sites it made for its clients.
- **Jaavar Jak** is called *Alaadin by Overcode.dev* on Google Play. The owner confirmed that it is the same app.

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
| **The ChatGPT version** (branch `claude/chatgpt-version`) | The owner's own edit of an earlier build | **Adopted:** the light sky look (now the story's daytime, with night kept for the house), the dark toggle, the Houwiyeti fact, and the line *progress should reach the light switch, too*. **Not adopted:** the service cards, real film and album covers, uppercase labels and bold weights, and hedging copy. Its Netflix price and Google One claim could not be confirmed, so the page keeps the cautious wording. |
| **designeer.xyz** | Curated directory of design-engineering resources | Inspiration only. It answered 403 Forbidden even with its host allowed, so nothing was read or taken from it. |
| **Studio Hosqo** (Gumroad) | Free packs: 40 gradient maps, 20 glass-distortion textures, a displacement map, a MacBook mockup. Paid (US$5 each): Gradient Maps Vol. 1/2, Mixed Texture Pack, Mockup Pack 1. | **Not added yet.** Free Gumroad products still need a checkout with your email, which wasn't done on your behalf. Only Mockup Pack 1 states commercial use. To add them, download the packs and export what's needed as PNGs (the glass and displacement packs are Photoshop files), for example the gradients as small PNG strips. Natural uses are colour grading per scene, the glass refraction and the crumble. |
| **reactdrop.dev** | Couldn't be reached | Dropped at the owner's request. |
| **Ichir, the film** (`public/film/`) | The owner's own game film | Cut and compressed from `media/videos/hafid-teaser.mp4` in the game's repository. The sources it was made with ask for the credits in the footer; notices in `THIRD_PARTY_NOTICES.md`. Checked for flashing: no part of the picture flashes more than three times a second. |
| **The untitled game, the film** | The owner's own screen recording of the game | The best 29 seconds, and four silent scenes. Its sources ask for the credits in the footer; notices in `THIRD_PARTY_NOTICES.md`. |
| **Belote, the film and pictures** | Recorded from the owner's own game, four computer players at the table | Its three characters started as Blender Studio's Ellie, Rain and Snow rigs (CC BY 4.0), changed. Credited in the footer. |
| **Pictures of the apps and websites** (`src/assets/work/`) | The owner's own apps and sites | See [Content and claims](#content-and-claims). |
| **Covers inside the Tasufra pictures** | Real covers of world-famous films, series, albums and books, found through Apple's public search (music, books), TVmaze (series), Wikipedia (films) and Open Library | They belong to their owners; used at the owner's risk, see [Content and claims](#content-and-claims). Said in the footer and in `THIRD_PARTY_NOTICES.md`. |
| **The hands** (`public/hands/`, and their film) | The owner's own work, from the private repository `card-hands`. Their shape started as MakeHuman's (CC0); the cards are by Dmitry Fomin, their back by Austin Gabriel (both CC0) | Drawn with three.js r188 (MIT), which is packed into their script; its licence lies beside it. Notices in `THIRD_PARTY_NOTICES.md`; credited in the footer. |
| **The film of the villa, the share pictures** | Recorded and taken from this site itself | The first door of the home page; the pictures shown when a link is shared. |
| **A modern living room** (Andy Bob, [Unsplash](https://unsplash.com/photos/modern-living-room-with-beige-sofa-and-contemporary-lamp-e29s9vkVUIg)) | Free photo, Unsplash License | The room in one of Ark Home's pictures. |
| **Blender 4.5** | GPL tool; what is made with it is the maker's own | Made the villa and its light, and the bag. Nothing of Blender is in the site. |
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
  models/               3D models: the villa, and shapes for the timeline and Connected
  film/                 for each game, the film with sound and the four silent scenes of its strips; the villa and the hands of the home page
  share/                the picture of each page for shared links
  hands/                the hands that play cards, a page of their own; packed by `npm run hands`, never edited here
  _headers              CSP, privacy headers and caching (Netlify / Cloudflare format)
  _redirects            the old addresses of the projects and of the one-file editions
  sw.js                 removes the copy of the site that older versions kept on a device
  favicon.svg, apple-touch-icon.png
scripts/postbuild.mjs   compresses the 3D models and the hands; allows the inline scripts; fails on banned names; reminds of a missing domain or contact
scripts/single-file.mjs one self-contained page per language, for previews
scripts/villa/build.py  models, furnishes and lights the villa, in Blender
scripts/tasufra/build.py  makes the leather bag of the apps page, in Blender
src/
  i18n.ts               every word, in en / fr / ar
  site.ts               contact details, addresses of the projects in both stores, the partner, what was made with it, the founders
  pieces.ts             the projects of one kind with their pictures, films, colours and addresses
  hands.json            the version of the hands and their weight, written by `npm run hands`
  assets/work/          the pictures of the projects
  assets/home/          the still pictures of the villa's film and the hands'
  assets/partners/      Overcode's logo for light and dark, and its sign
  mark.ts               the logo's points (single source of truth)
  components/
    Layout.astro        what every page shares: head, top bar, back to top, footer
    Home.astro          the home page for one language
    SmartHome.astro     the story of the house for one language
    Contact.astro       the end of every page: the question, WhatsApp and email, the links, the name
    PhoneMenu.astro     the menu of a phone, which fills the screen
    Reach.astro         the two buttons WhatsApp and Email, for both of them
    Credits.astro       whose work the site uses
    Steps.astro         How we work: the message, the drawing, the app
    Turning.astro       a headline whose first line changes
    Projects.astro      one project page: games, websites or apps
    Experimental.astro  what is still being tried out: the hands, and what comes next for them
    Words.astro         headlines split into words for the focus pull
    Mark.astro          SVG logo
    ThemeScript.astro, LangScript.astro, RepairScript.astro    write theme.js, lang.js and repair.js into the page
  pages/
    index.astro, fr/, ar/      the home page in three languages
    smart-home.astro           the smart home, also in fr/ and ar/
    [kind].astro               the three project pages, also in fr/ and ar/
    experimental.astro         the experiments, also in fr/ and ar/
    credits.astro              the credits, also in fr/ and ar/
    404.astro                  wrong addresses, in all three languages
    sitemap.xml.ts, robots.txt.ts   for search engines, built from the site URL
  styles/
    site.css            tokens, layout, motion
    fonts.css           the eleven font files the site needs
  scripts/
    main.ts             top bar, menu, theme, focus pull, rail, cloud demo, Control, old links
    projects.ts         the strips, the windows, the phones on touch screens, the films, the five doors and the film of the hands
    front.ts            the home page: the logo as a window, the words that light up, the phone of How we work
    flow.ts             the colours that flow behind the pages
    ground.ts, tint.ts  the plain colour under them, and the bars of the browser
    theme.js            day or night, before anything is drawn
    game-core.ts, game.ts   the small game of the games page
    lang.js             opens the main address in the visitor's language
    repair.js           fetches code again that an update left missing
    home.ts             the demo house state shared by 3D and interface
    ledger.ts, ledger-core.ts   the count on the first screen
    gl/
      stage.ts          renderer, chapters, seams, the places of the dots, adaptive sharpness
      glyphs.ts, glyph-math.ts  the GPU glyph renderer and the compositor
      rented.ts, device.ts, network.ts, night.ts, places.ts, dawn.ts   the scenes
      house.ts          the villa: its surfaces, water and glass
      util.ts, types.ts
tests/
  unit/logic.test.mjs   the logo, the count, glyph maths
  unit/copy.test.mjs    translations complete, no empty strings, no banned names, no headline periods, chapters numbered, built output clean, models compressed
  unit/projects.test.mjs   pictures and their shapes, clips and films, languages, addresses, labels, the old address and the old name
  unit/hands.test.mjs   the hands' page: three languages, nothing private in it, its weight as the tab says it, compressed in the build
  unit/game.test.mjs    plays the small game to its end, with keys and with one finger
  unit/lang.test.mjs    the language the main address opens in
  unit/theme.test.mjs   day or night: the device, the visitor's choice, storage that is blocked
  unit/farewell.test.mjs   an old copy of the site is emptied, and signs off
  e2e/run.mjs           browser checks against the build
  way-home.mjs          finds a way through the small game, for both kinds of tests
```

About 4,400 lines in `src/` and 2,800 of tests. The packed hands are not counted.

---

## Tests and checks

- **Unit tests** (`npm test`): 59 tests, **all passing** at the last run.
  - The logo is the owner's drawing, point for point, in the page, in the window of the home page and in the tab icon.
  - The count on the first screen counts other companies only. It ignores `data:` URLs, and files that a visitor's own browser extensions add to every page: those had made the counter show 2 to someone with two of them.
  - The glyph shape vectors pick the right letter for darkness, edges and brightness.
  - All three languages have every key, with no empty strings, no banned names and no headline periods; the chapters are numbered 01 to 07.
  - Every project has its pictures and nothing lies around without a project. All pictures of the apps have the shape of the same phone. Every game has its film, and four strips with a name, a still and a short clip each. Every website has its address, and its pages in both sizes and in the language of the page. The two halves of the bag fit on each other. An app shows its links in the two stores or nothing, and has its colours. The old address of the projects leads to a page that exists, and the first name of the untitled game is nowhere on the site.
  - The small game can be finished with every star, with keys and with taps alone, in half a minute to a minute. A missed box can still be opened, water counts as a fall, the camel carries him, the storm only slows him down, and the gate stays shut while a box is closed.
  - The built site is clean, and its 3D models are compressed and unpack to the originals.
  - The site is as dark as the device unless the visitor chose, also where storage is blocked.
  - What is left of the offline copy empties it, signs off, and loads the open page once more.
  - The main address opens in the language of the device; a language chosen on the site wins; shared links stay as shared.
  - The hands have a page in each language, with nothing in it from their workshop, and the tab tells their version and weight as they are.
- **Build check:** `npm run build` fails on banned names.
- **Browser tests** (`npm run test:e2e`): **381 checks, all passing** on 29 December 2026, in 20 parts that run four at a time; about a minute on a Mac. `npm run test:e2e -- films game` runs only those two. The parts:
  - `home`: picture, word, link and colours of the first screen change together; the five doors, their films and links, the buttons that stop them, the words that light up, the founders and partners, the phone of *How we work*, old links to the chapters;
  - `languages`: every screen of the smart home page in each language, no errors, no request to another company, the right `lang` and `dir`;
  - `bar`: the tabs, the globe and the moon, by mouse, touch and keys, and nothing overlapping at any width;
  - `menu`: the menu of a phone in each language, on eleven sizes of screen upright and sideways, by finger and keyboard, with less motion; its colours, and that the 3D rests behind it;
  - `night`: every page is as dark as the device from its first moment, follows it and keeps the visitor's choice; a browser that darkens pages by itself (Chrome can be told to, as Safari does) changes nothing; the picture of the story makes way for its words;
  - `iphone`: the layout for Safari's strips, in a Chrome that takes itself for an iPhone: whatever lies at the edges ends in one plain colour, on the pages, in the menu, around a film and the game, and from the start to the end of the smart home;
  - `pages`: the nine project pages, their pictures, languages and labels, fitting a phone;
  - `apps`: the phones slide out straight and equally tall, by pointer, by keyboard and in the middle of a phone's screen; the bag opens the same three ways, and its phones go once through their pictures; an Android phone is sent to Google Play;
  - `flow`: the background takes the colours of what is in view, on every page that has it, in light and dark; it rests with reduced motion, and has its stand-in;
  - `windows`: the websites scroll, move on to the next page, stop with their button and follow a press on a name; from right to left in Arabic;
  - `games`: the strips open by themselves, by pointer, keyboard and finger, and stop with their button; a finger that comes down just as a strip opens by itself doesn't start the film;
  - `films`: the whole film with sound, one after another, while the strips wait;
  - `hands`: the tab in each language, its film and its button, and no words lying on others at any width; the hands are not fetched before the button is pressed, open in the same language, play the card that is pressed, and lead back; on the smallest phone their buttons leave room for them;
  - `villa`: the cloud demo, pressing rooms and the gate, the dots, the three buttons;
  - `rail`: the chapter names at the edge, out of the way until their line is pointed at;
  - `setup`, `top`, `game` (played through from start to end), `credits` (the page in each language, and a device with an old copy of the site) and `plain` (no JavaScript, and no WebGL).

  On a Mac the runner uses the real graphics chip. Elsewhere the processor draws the 3D, a few pictures a second, and every wait is six times as long. It looks after its own server.
- **Sixth round of 29 December 2026 (light and dark, the menu of a phone).**
  - **Safari on the iPhone simulator** (iOS 27.0), by day and by night: pages at their start, middle and end, the menu filmed as it opens and shuts, in English and Arabic, a film, and the small game. What Safari does with its strips was measured there; the rules are under [Design](#design).
  - **Not seen yet:** Adaptive Dark Mode itself. It needs iOS 27.3, which the simulator doesn't have. Chrome's own darkening stood in for it: it changed 13 % of a page that said only `light`, and nothing of the pages as they are now.
  - **Contrast** of 4,852 texts against the live picture behind them, by day and by night, on phone and computer, menu included. Taken over the whole of a text, all have at least 4.5:1, except the words of *What we want* that still wait to light up. Single spots are lower: about 4.2 behind large headlines at night and in the blue buttons, down to 3.1 behind a few small words of the smart home.
  - **As Cloudflare serves it** (`wrangler dev`): 42 visits, every page in three languages, light and dark, without an error.
  - **An old saved copy,** made with the version before: gone after the first visit, and the new site in its place.
- **Fifth round of 29 December 2026 (the logo as a window, colours everywhere, the longer game).**
  - **By eye:** all pages in light and dark, on a computer, a tablet and a phone width, with samples of the three languages; the home page also without JavaScript and with reduced motion.
  - **Contrast** of 962 texts against the picture behind them, on the six pages, in light and dark, on a computer and a phone: none below 4.5:1, except the words of *What we want* that wait to light up.
  - **Every link and button** of the pages was reached by a press on its middle, at three widths; no text lies over another at nine widths from 320 to 1001 px.
  - **Safari,** on the iPhone simulator (iOS 27), filmed: the logo and its pictures, the words, the phone, the closing scene, and the game from start to end with every star, upright and in a frame of a phone held sideways. The taps came from a script. Not tried on a real iPhone.
  - **Speed,** in Chrome with the processor slowed four times: 53 to 60 pictures a second on a phone's screen, 46 to 60 on a computer's; the game 60.
  - The test browser without a graphics chip paints black behind the first screen of the experiments, next to its film. With the graphics chip it doesn't. So **measure colours with the graphics chip on.**
- **Fourth round of 29 December 2026 (the experiments).**
  - **By eye:** the new page, the home page and the top bar, in three languages, in light and dark, on a computer, a tablet and a phone width. The bar on both sides of the width where it becomes a menu.
  - **The hands' page** in Chrome and in Safari's own engine on the Mac (WebKit), at a computer's and a phone's size, by mouse and by finger, in three languages, under the headers of the live site: nothing blocked, no errors, 60 pictures a second. In Safari on the iPhone simulator (iOS 27) the tab's film plays, the hands open in about two seconds, a tap plays its card, four fast taps play four, and after a visit to another app everything is still there; 46 to 59 pictures a second, on a Mac that was busy with other things. Not tried on a real phone; an old one may be slow.
  - **The live site,** in Chrome: the tab and the hands in three languages, by mouse and by finger, and eleven other pages. Nothing blocked, no errors.
- **Third round of 29 December 2026 (Ark Labs, the home page, the flowing background).**
  - **By eye:** the five pages on a computer, a tablet and a phone width, with samples of all three languages in light and dark.
  - **Contrast** on the flowing background, for the text of every app: never below 5.1:1.
  - **Safari,** on the iPhone simulator (iOS 27): the first screen, the doors with the villa's film, the numbers, the opening of the smart home, the small game, and the background with four apps. Not tried on a real iPhone.
  - **Speed,** in Chrome with the processor slowed four times: about 60 pictures a second on the home page and the apps page.
  - **The headers of the live site** (`public/_headers`), tried on five pages: nothing blocked, no errors.
- **Second round of 29 December 2026 (six apps and the bag).**
  - **By eye:** the apps page in three languages, light and dark, on a computer and a phone width.
  - **Safari,** on the iPhone simulator (iOS 27): the bag filmed while it opens and its pictures change, then other apps, in English and Arabic. Nothing turned blank. Not tried on a real iPhone.
  - **The headers of the live site** (`public/_headers`), tried on five pages at two sizes: nothing blocked, no errors.
- **Round of 29 December 2026 (the three project pages).**
  - **By eye:** all nine pages, in light and dark, on a computer, a tablet and a phone width, and on a low laptop screen.
  - **Safari,** on the iPhone simulator (iOS 27), filmed and with real touches: the strips and two films with sound, the pages of K-world from top to bottom and parts of SQS and Clean Team, the phones of the apps. The windows also on an iPad simulator. That is where the empty windows showed up (history, 18). Chrome never showed them, so **look at the windows in Safari after every change to them.** Not tried on a real iPhone or iPad.
  - **Speed:** 60 pictures a second on the three pages, in Chrome with the processor slowed four times.
- **Round of 28 December 2026.**
  - **By eye:** the home page screen by screen and the nine project pages, in light and dark, on a computer and a phone width. No text cut off, no sideways scrolling, no broken picture, no errors. The villa also at widths from 820 to 2560 px.
  - **Safari:** on the iPhone simulator (iOS 27) only the home page, because the Mac had no memory left for more. It showed a dark square under the villa. Phones have used the plain kind of shadow since; that could not be looked at again on the simulator. Then in Safari's own engine on the Mac (a phone-sized WebKit window, pressed with real mouse events): the cloud demo, the dots, the three buttons, the silent pieces, two films with sound one after the other, the lists of the top bar, the small game and the way back up.
  - **Speed:** chapters 04 and 05 run at 60 pictures a second in full sharpness, in Chrome and in Safari's engine on the Mac. In a browser held to 30 pictures a second they are just as sharp; before, they fell to 55%.
- **Launch check (December 2026):** on a Mac, in Chrome with its real graphics chip and in Safari on the iPhone simulator (iOS 27).
  - **The whole page, screen by screen,** in twelve mixes of language, width (320 to 1920 px), theme and plain page: no text cut off or over other text, no sideways scrolling, no errors.
  - **Contrast** of each text against the live picture behind it, at 37 scroll positions: none below 4.5:1 (3:1 for large text), in English and Arabic, on phone and laptop, and in the dark theme.
  - **Keyboard:** every control can be reached, forwards and backwards, and none hides under the header.
  - **Offline copy** with three real builds: saving, updating, a broken update, removing.
  - **Trouble on purpose:** the 3D failing to download, the graphics taken away and given back, the cloud cut in the middle of a trip, browsers too old for the 3D.
  - **Language:** devices set to French, Arabic, English, Spanish and German, the language links, blocked storage and no internet, in Chrome; an iPhone simulator set to French and to Arabic.
  - **Speed,** with the processor slowed four times. On slow 4G: first text after 0.3 seconds, buttons ready after 0.4 (Arabic 0.5), the 3D after 1.9 (Arabic 2.5). Scrolling through the whole page: 59 frames a second.
- **Lighthouse** (Google's audit, desktop preset, run on the built site): accessibility **100**, best practices **100**, SEO **100**, in English and Arabic, at launch; not run again since. Fixed on the way: headline labels now use visually hidden text instead of `aria-label` on a paragraph, and the receipt is a list (a `<dl>` couldn't hold its notes). Performance is not scored here: the test browser has no graphics chip.
- **Visual review:** every chapter was screenshotted in headless Chromium at desktop (1440 × 900), phone (390 × 844) and in Arabic, and reviewed after each change. Those runs showed no console errors and **no third-party requests**.

---

## Sizes (last build)

| File | Size |
|---|---|
| HTML per page (CSS inlined) | home 93 KB, smart home 95 KB, project pages 78–83 KB, experiments 74 KB, credits 73 KB; 18–23 KB compressed |
| Main script | 11 KB, 4 KB compressed |
| 3D engine incl. three.js (`stage` and `util`, loaded in the background) | ~650 KB, ~165 KB compressed |
| Scenes, each loaded when reached | rented 18 KB, house 11 KB, night 8 KB, device 8 KB, network 3 KB, places 3 KB, dawn 2 KB; the 46 KB model loader is shared |
| Villa | 646 KB, 369 KB as sent, once for all its scenes |
| Small game | 29 KB, 13 KB compressed |
| Project pages: script | 5 KB, 2 KB compressed |
| Flowing background | 5 KB, 2 KB compressed |
| Home page: script | 3 KB, 2 KB compressed |
| Films | with sound: *Ichir* 4.4 MB, the untitled game 7.6 MB, *Belote* 5.6 MB, only when asked; the twelve silent scenes 4.5 MB together (0.25 to 0.65 MB each), one by one as their strips open; the villa of the home page 0.5 MB, the hands 0.7 MB |
| The hands, only after a press on their button | 9.4 MB on a computer, 6.9 MB on a phone: their shape 3.8 MB, the skin 3.5 MB (0.9 MB on a phone), the cards 1 MB |
| Pages of the websites | 1.2 to 1.4 MB for a computer, 0.9 to 1.0 MB for a phone; only in the visitor's own language and size, each fetched just before its turn |
| Fonts | 11 files, ~300 KB; a visitor gets 170 KB of them (en, fr) or 235 KB (ar) |
| Share pictures, and the other 3D models | 70 to 200 KB each, never loaded by the pages; 180 KB together (the build compresses the models: Cloudflare doesn't) |

What a phone downloads, measured in Chrome from a server that compresses what Cloudflare does:

| Page | First screen | To the end |
|---|---|---|
| Home | 2.4 MB (ar 2.5 MB), with the first two films of the logo | 3.2 MB (ar 3.3 MB), films of the doors included |
| `/smart-home/` | 0.8 MB (ar 0.9 MB) | 0.9 MB (ar 1.0 MB) |
| `/games/` | 1.3 MB | 4.3 MB after half a minute; 5.8 MB if every scene has played |
| `/websites/` | 1.3 MB | 1.4 MB, more as further pages scroll by |
| `/apps/` | 1.6 MB (ar 1.7 MB) | 2.0 MB (ar 2.1 MB) |
| `/experimental/` | 0.8 MB (ar 0.9 MB) | the same: its film is on the first screen |

`/games/` is the heaviest because its scenes play by themselves; with a data saver they don't.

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
17. **Three tabs, a villa and a real little game (28 December 2026).** "Remove the coming soon label from Ark Home. I want 3 tabs, one for games, one for websites and one for mobile apps. When you hover over a project 3 images show, one on the right and one on the left. Remove the project section from home. A video of a game should be playing by itself; when clicked you watch the video. You haven't added [the shooter]. Fix the logo, you changed it. Remove the phone and the tree, improve the 3D model of the house, remove the 10 Proof section and Text mode. I don't like the place of language and dark mode. Add a button to go to the top. Improve this game."
   - **Logo:** the earlier one had been redrawn from the app icon, with slightly different corners and a second shade. It is now the owner's master drawing.
   - **Top bar:** tabs, a globe, a moon. **Pages:** three instead of one, with a fan of cards; Belote, the shooter, Diwan, Warsh Mushaf and Seken joined; the old address forwards.
   - **Home:** *Our work*, *Proof*, the phone and *Text mode* went, and the chapters are numbered 01 to 08. *Control* is now the house itself.
   - **House:** a modern villa instead of the courtyard house, lit in advance in Blender.
   - **Game:** from three boxes on flat sand to a level with a beginning, a fall and a homecoming.
   - **Found on the way, and fixed:** the house looked jagged in browsers that limit their own frame rate, because the page took that for a slow graphics chip, lowered the sharpness to 55% and never raised it again. Apple's simulator showed a dark square under the villa. The film player showed the film before for a moment. The one-file preview stopped with an error in English when opened from the disk. The hidden chapter names at the edge of the screen caught presses, so one meant for the villa's gate could jump to another chapter.
18. **Three pages, three ways to move (29 December 2026).** "Change its name to *Untitled game (work in progress)*. I don't like the grey container in the background, and the Seken app has a very small phone. The images coming from the right and left I only want in the app page, and I don't want them rotated, make it straight. The website pages need a different animation for showing pages. The harsh black line border, the same thing. The game page needs another animation to show the different aspects of it. And I want to show real media in the Tasufra apps, the most popular." The owner chose the scrolling window, the opening strips, real covers and world hits from the ideas offered.
   - **No boxes, no frames:** the tinted tiles and the black rims went. Pictures stand on the page with a soft shadow and a hair-thin line.
   - **Apps** kept the two pictures that slide out, now straight and equally tall. Seken's pictures were short Android screens; new ones were taken on an iPhone's. The three Tasufra apps show famous films, series, albums and books.
   - **Websites:** tall pictures of each page, in three languages and two sizes, scroll through one large window per site. They replace a computer with two phones.
   - **Games:** twelve silent scenes replace the three loops. *Belote*'s are cut so that none of the game's own buttons gets in the way of ours.
   - **Found on the way, and fixed:** the phones pushed the header off a phone's screen; a press on a window or on Diwan's phones didn't reach the link, because the pictures lay above it (new tests hold both). In Safari on the iPhone the windows of the websites went blank after the first screenful, and a finger that came down just as a strip opened by itself started the film, with sound.
19. **Six more apps, and a bag for Tasufra (29 December 2026).** "This is my other company, add the six apps to this website, same design. If it has a link on the App Store show it, if not don't show coming soon. I want something to be shown here, not just lines." And on the three Tasufra apps: "Is there an idea to show them as a bundle? Make a design specifically for Tasufra." The owner chose the bag from the ideas offered, and a modern living room for the picture with the lines.
   - **Added:** B&M Rim, Moushriv, Jaavar Jak, Drive, El Wessit and Livrar; links to the App Store for the first three and for Warsh Mushaf.
   - **Tasufra** became one place with three phones in a leather bag, instead of three places in the list. *Coming soon* left the apps page.
   - **Ark Home:** the living room shows a room. Before, the made-up house had only a drawing of lines there.
   - **Found on the way, and fixed:** two names in the new styles were already taken. One showed the phone menu on computers, the other kept the pictures in the bag from changing (a new test holds that). On a laptop the names over the phones were hidden behind the header, so the bag now also looks at the height of the window.
20. **Ark becomes Ark Labs (29 December 2026).** "I want to change the name to Ark Labs, because we are not just smart homes, we dabble in all the projects from games to mobile apps. I want a new tab for smart home and add to it the 3D house and all its parts. Our home page should tell something about Ark, what are our goals, achievements. I also want to change the background for the mobile apps page, it's bland, just a color." The owner chose the four doors, the goals and numbers, the four names, colours that follow the app, and the new addresses from the ideas offered.
   - **The name:** the company is Ark Labs, the system in the house stays Ark Home. A Bitcoin company is called Ark Labs too, so the page titles add *Mauritania*. The logo is unchanged.
   - **Pages:** a new home page; the story of the house moved to a tab of its own and now opens with the villa at night. *Cinema* went, with its covers. The small game moved to the games page.
   - **Apps:** a background that flows, and links to Google Play for Diwan, B&M Rim, Moushriv and Jaavar Jak.
   - **Websites:** Larkab, put online at an address of its own without a change to its page, and Overcode as a partner. Clean Team has an address here too.
   - **Found on the way, and fixed:** on phones the buttons of the first screen touched its lower edge. On the iPhone the strips under Safari's bars stayed white on the apps page. Many of Larkab's photos no longer exist at their source, so its picture here shows a section where they do.
21. **A tab for experiments (29 December 2026).** "This is perfect. Can you create a private repo of this and add it to my arkmauritania.com website as a new tab called experimental or something like that, and explain what version 3 is going to do in it." The owner said this of the second version of two hands that play cards, which until then only they could open. They approved the plan and its English words.
   - **The page:** a silent film of the hands, a button that opens them, and what version 3 will do. A fifth tab, a fifth door on the home page across the whole width, and a first sentence of its own for WhatsApp.
   - **The hands** got a private repository of their own. Only their finished page comes here.
   - **The page doesn't say whose hands** version 3 will be made from. It says that the photos and the film stay private and that the fingerprints will be made up.
   - **Found on the way, and fixed:** five tabs in French no longer fitted beside the button below 1000 px, so the bar becomes a menu a little earlier. The wide door cut the top off the right hand, so it shows a higher part of the film. On phones the words *Version 2* lay under the pause button in French; that was seen only when the page was already live. On the smallest phones the buttons under *Moves* covered the hands. New tests hold both.
22. **A home page with a face (29 December 2026).** "I want the colouring to be added to the website and games pages. Remove the words on the cards. The *Talk to us* section and the footer look odd. *Who we are* looks like just a four-member team. *How we work* is bland. Remove the *So far* section, I don't want to be measured or counted." And of the small game: "This should be full screen, and when you beat it there should be some effect. On a phone it is not playable." The owner chose the ideas from those offered.
   - **Home:** the logo became a window onto the real work, and the letters in 3D went, with the engine they needed here. *So far* went with its counting. *What we want* lights up word by word, *Who we are* speaks of the company and names founders and partners, *How we work* shows a message becoming a drawing and the drawing an app.
   - **The end of every page** is one scene instead of a box and a grey strip.
   - **Colours** flow behind the games, the websites, the home page and the experiments too.
   - **The small game** fills the screen, is twice as long, and needs one finger. Before, a phone needed two at once, so the first wall stopped anyone with one finger.
   - **Found on the way, and fixed:** the large name at the end lay invisibly over the button that saves the site on the device, so it did nothing (the test caught it). The new first screen loaded 4.3 MB on a phone, because films came twice and small pictures came large; now 2.4 MB. A jump over a flag didn't count it. A very short tap was lost. In the dark, blue-black boxes stood behind the text of the experiments. On the narrowest phones *Notre partenaire* slid under the pause button.
23. **No more grey, and a menu that fills the screen (29 December 2026).** "There's grey colour that's not supposed to be there when light and dark conflict; this happens on mobile. Also the navigation menu needs improvement. Check the whole site. Why the coordinates and the other buttons?" The owner chose the site's own night colours for dark phones, the menu with big names, and to remove all of the small print.
   - **The grey** came from Safari, which since version 27.3 recolours light pages on a dark phone, but not the picture behind them. Now the site follows the device and says so.
   - **The strips** behind the clock and under Safari's bar go with the page everywhere: along the pages, in the menu, around a film, above and below the small game.
   - **The menu of a phone** fills the screen with flowing colours; the header there is the logo and one button.
   - **The small print went:** the coordinates, the copy for a device, the one-file editions, the two lines about cookies and Mauritania. The credits have a page of their own.
   - **Found on the way, and fixed:** Safari took the colour of its strips while night turned into day, and kept that grey. After the menu had shut, its colour stayed there too. The film stood black between beige strips. On phones, white words of the story crossed white letters at night.

---

## Known limitations and next steps

- **Not yet tested** on a real phone or in Firefox, the hands included. What Safari has seen of the site since the villa came is under [Tests and checks](#tests-and-checks).
- **Speed on phones** is unmeasured: a slowed-down Mac says little about a phone's graphics chip. Check the villa's chapters (real 3D) on a mid-range phone first. The sharpness goes down by itself when frames are slow.
- **Accessibility:** structure, focus styles, reduced motion, the plain page and labelled controls are in place; glass headlines keep their real words in the page. A pass with a real screen reader is still to do.
- **iPhone, Adaptive Dark Mode** (Safari 27.3) could only be tested in a stand-in (see [Tests and checks](#tests-and-checks)); a real phone has the last word.
- **`npm audit`** lists five advisories in the SVG optimiser that Astro brings along for building. None of it reaches visitors. Don't run `npm audit fix --force`: it would replace Astro 7 with Astro 5. Update Astro once a release clears them.
- **Before launch:** native review, real phones and one source to open by hand (see [Before going live](#before-going-live)).
- **Optional:** add the Studio Hosqo free packs; add a WebGPU layer with the `shaders` library; a Mauritanian artist collaboration; real photography or footage if wanted later.

---

## Credits

- **Type:** IBM Plex Sans, IBM Plex Sans Arabic and IBM Plex Mono, SIL Open Font License
- **3D:** three.js, MIT
- **Glyph rendering** after ascii3d by Alec Jacobson, with his support
- **Liquid glass** after LiquidGlass by @ybouane, MIT
- **Fluted glass seams** after the shaders library by Shader Effects Inc., MIT
- **Design review:** unslop by Damir Sokolovsky, CC BY 4.0
- **The hands:** shape from MakeHuman, cards by Dmitry Fomin and Austin Gabriel, all CC0
- **Engineering approach:** ponytail by Dietrich Gebert, MIT
