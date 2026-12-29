// The projects of one kind, with their pictures, films and addresses, for the three project pages.
// To add one: an entry in work.items (src/i18n.ts, all three languages), its address in src/site.ts once it has one, and
// its pictures in src/assets/work/, named after its id:
//   an app      <id>-1.webp stands in the middle, -2 slides out before it and -3 after it. All in the shape of a phone.
//               With only one picture the phone stands alone. Tasufra is three apps in one bag: see `bag` below.
//   a game      <id>-1.webp to -4, one still for each strip, with its point below in `focus`. What moves is in public/film/:
//               a short silent clip for each strip (<id>-1.mp4 to -4), and the whole film (<id>.mp4).
//   a website   each page as one tall picture, the way a computer shows it and the way a phone does:
//               page-<id>-<n>-<language>.webp and …-phone.webp. A picture without a language is for every language that has none of its own.
import { existsSync, readFileSync } from 'node:fs';
import { copy, type Kind, type Lang } from './i18n';
import { groundOf, rgb } from './scripts/ground';
import { android, links, partners, quiet, withOvercode } from './site';

const files = import.meta.glob<{ default: ImageMetadata }>('./assets/work/*.webp', { eager: true });
const picture = (name: string) => files[`./assets/work/${name}.webp`]?.default;

const bright = ['ichir', 'untitled']; // films with sudden flashes: said before they are opened

/** A closed strip shows only a sliver of its still. This point is in it, counted from the left and from the top (0 to 1). */
const focus: Record<string, [x: number, y: number][]> = {
  ichir: [[0.285, 0.33], [0.545, 0.62], [0.525, 0.45], [0.5, 0.14]],
  untitled: [[0.54, 0.66], [0.27, 0.42], [0.55, 0.6], [0.445, 0.55]],
  belote: [[0.5, 0.28], [0.15, 0.36], [0.505, 0.86], [0.87, 0.34]],
};

/** The colours that flow behind a project on its page: three for the day, three for the night (src/scripts/flow.ts). */
export const colours: Record<string, string[]> = {
  ichir: ['#ffcf73', '#fff1cf', '#8fb0ff', '#7a4e0a', '#080a1a', '#1c2f7a'],
  untitled: ['#eebb88', '#fbecd6', '#e8956f', '#7a3a16', '#130a06', '#5c4a18'],
  belote: ['#66c890', '#e8f8e2', '#ecd27a', '#0b5a35', '#04120a', '#6a4a08'],
  'k-world': ['#ff9fc4', '#ffeaf1', '#ffd08a', '#8a1c50', '#170610', '#6a3a10'],
  sqs: ['#9fb4e6', '#f7f1e2', '#e3bf7c', '#15285e', '#050a18', '#6a4a14'],
  'clean-team': ['#6fd2e4', '#e6fbff', '#a9b8ff', '#0a5568', '#03131a', '#1c2f86'],
  larkab: ['#f3a592', '#fbf0de', '#ead19c', '#7a1c28', '#140808', '#5a4210'],
  overcode: ['#6cc0ee', '#fff3d3', '#ffb07a', '#0e4f86', '#070c14', '#7a3412'],
  'ark-home': ['#5cb8ff', '#d9f1ff', '#8f9cff', '#0a3a86', '#04101f', '#0f6f9c'],
  tasufra: ['#ff9d5c', '#ffe9c9', '#ff7f7a', '#8a3410', '#180a06', '#7a1f3a'],
  diwan: ['#f3c04e', '#fff3d0', '#e59a6b', '#6d4a08', '#130d04', '#7a3512'],
  warsh: ['#58cf9a', '#e3f9e6', '#b5d95a', '#0b5a41', '#03130f', '#3d5a10'],
  seken: ['#4fd0cf', '#e2fbf4', '#7fb8ff', '#075862', '#03131a', '#12408a'],
  bmrim: ['#ff8fc0', '#ffe6f0', '#c79bff', '#8a1c56', '#17060f', '#4c2690'],
  moushriv: ['#8fa2ff', '#ebeaff', '#66c9f5', '#2c3596', '#080a1f', '#0e5c88'],
  jaavar: ['#ff8d6b', '#fff0d6', '#ffc04a', '#8c2a18', '#180806', '#7a4a06'],
  drive: ['#ffd145', '#fff7d1', '#a5d86a', '#6a5203', '#121003', '#305812'],
  elwessit: ['#6fb1ff', '#e4f0ff', '#62d6c0', '#123f86', '#050e1c', '#0a5b52'],
  hands: ['#5fbf94', '#f4efdc', '#dfa06c', '#0c5238', '#04120c', '#6b3914'], // the green of the table, and its wood
  livrar: ['#ff9b86', '#ffeadd', '#f48fc2', '#8a2a24', '#170806', '#6c1f58'],
};

/** One plain colour for the ground under them, by day and by night. */
export const ground = (id: string) => ({ day: groundOf(colours[id].slice(0, 3).flatMap(rgb)), dark: groundOf(colours[id].slice(3).flatMap(rgb)) });
/** All of them for the stylesheet, which shows them standing still until flow.ts draws them (.flow-still). */
export const asStyle = (id: string) =>
  [...colours[id].map((hex, i) => `--${i < 3 ? 'day' : 'dark'}-${(i % 3) + 1}:${hex}`), `--day-0:${ground(id).day}`, `--dark-0:${ground(id).dark}`].join(';');

/** The length of a film, from the header every mp4 carries, and its size. */
function film(id: string) {
  const file = `public/film/${id}.mp4`;
  if (!existsSync(file)) return;
  const b = readFileSync(file), at = b.indexOf('mvhd') + 16; // past the name, the version and two dates
  return { src: `/film/${id}.mp4`, seconds: Math.round(b.readUInt32BE(at + 4) / b.readUInt32BE(at)), bytes: b.length, bright: bright.includes(id) };
}

const scenes = (id: string, names: string[] = []) =>
  names.map((name, i) => ({ name, still: picture(`${id}-${i + 1}`), clip: `/film/${id}-${i + 1}.mp4`, focus: focus[id][i] }));

const pages = (id: string, lang: Lang, names = ['']) =>
  names.map((name, i) => {
    const own = `page-${id}-${i + 1}-${lang}`, file = picture(own) ? own : `page-${id}-${i + 1}`;
    return { name, wide: picture(file), phone: picture(`${file}-phone`) };
  });

/** Tasufra: a leather bag with a phone for each of its three apps, and three pictures for each phone. */
const bag = (names: string[] = []) => ({
  back: picture('tasufra-back'), front: picture('tasufra-front'),
  phones: ['music', 'films', 'books'].map((app, i) => ({ name: names[i], screens: shots(app) })),
});

const shots = (id: string) => [1, 2, 3].map((n) => picture(`${id}-${n}`)).filter(Boolean);

export const pieces = (lang: Lang, kind: Kind) =>
  copy[lang].work.items.filter((it) => it.kind === kind).map((it) => ({
    ...it,
    screens: kind === 'apps' && it.id !== 'tasufra' && shots(it.id),
    bag: it.id === 'tasufra' && bag(it.parts),
    scenes: kind === 'games' && scenes(it.id, it.parts),
    pages: kind === 'websites' && pages(it.id, lang, it.parts),
    film: film(it.id),
    link: links[it.id] as string | undefined,
    play: android[it.id] as string | undefined,
    partner: partners.includes(it.id),
    withOvercode: withOvercode.includes(it.id),
    colours: colours[it.id],
    quiet: quiet.includes(it.id),
  }));
