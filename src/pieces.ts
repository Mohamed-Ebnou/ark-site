// The pieces of Our work with their pictures and addresses: for the wheel on the home page, and for the projects page.
// To add one: an entry in work.items (src/i18n.ts, all three languages), a picture in src/assets/work/ named after its
// id (4:5), and its address in src/site.ts once it has one. It then shows in both places.
import { getImage } from 'astro:assets';
import { copy, type Lang } from './i18n';
import { links } from './site';

const files = import.meta.glob<{ default: ImageMetadata }>('./assets/work/*.webp', { eager: true });
export const pic = async (id: string, width: number, quality = 72) => {
  const src = files[`./assets/work/${id}.webp`].default;
  const at = async (w: number) => (await getImage({ src, width: Math.min(w, src.width), format: 'webp', quality })).src;
  return { src: await at(width), w: src.width, h: src.height };
};

export const pieces = (lang: Lang) =>
  Promise.all(copy[lang].work.items.map(async (it) => ({ ...it, link: links[it.id] as string | undefined, ...(await pic(it.id, 640)) })));
