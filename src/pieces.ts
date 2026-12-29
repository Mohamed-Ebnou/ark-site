// The projects of one kind, with their pictures, films and addresses, for the three project pages.
// To add one: an entry in work.items (src/i18n.ts, all three languages) and three pictures in src/assets/work/ named
// after its id: <id>-1.webp stands in the middle, -2 slides out before it and -3 after it. Then its address in
// src/site.ts, once it has one. A game also has its film: public/film/<id>.mp4, and <id>-loop.mp4 for its card.
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { copy, type Kind, type Lang } from './i18n';
import { links, quiet } from './site';

const pictures = import.meta.glob<{ default: ImageMetadata }>('./assets/work/*.webp', { eager: true });

const bright = ['ichir', 'sarag']; // films with sudden flashes: said before they are opened

/** The length of a film, from the header every mp4 carries, and its size. */
function film(id: string) {
  const file = `public/film/${id}.mp4`;
  if (!existsSync(file)) return;
  const b = readFileSync(file), at = b.indexOf('mvhd') + 16; // past the name, the version and two dates
  return { src: `/film/${id}.mp4`, loop: `/film/${id}-loop.mp4`, seconds: Math.round(b.readUInt32BE(at + 4) / b.readUInt32BE(at)), bytes: b.length, bright: bright.includes(id) };
}

/** The colours at the two sides of a picture, a little stronger: the card it stands on is painted with them. */
async function tints(id: string) {
  const [r, g, b, r2, g2, b2] = await sharp(`src/assets/work/${id}-1.webp`).removeAlpha().resize(2, 1, { fit: 'fill' }).modulate({ saturation: 1.5 }).raw().toBuffer();
  return `--a:rgb(${r} ${g} ${b});--b:rgb(${r2} ${g2} ${b2})`;
}

export const pieces = (lang: Lang, kind: Kind) =>
  Promise.all(copy[lang].work.items.filter((it) => it.kind === kind).map(async (it) => ({
    ...it,
    pictures: [1, 2, 3].map((n) => pictures[`./assets/work/${it.id}-${n}.webp`].default),
    tints: await tints(it.id),
    film: film(it.id),
    link: links[it.id] as string | undefined,
    quiet: quiet.includes(it.id),
  })));
