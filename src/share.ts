/** Overlays in a file, to keep a copy or to bring them to another world. No Foundry code here. */
import { cleanImages, cleanPage, isObject, letters, linesOf, type Block, type PageData, type Rect, type SharedImages } from './model.js';

const TYPE = 'showrunner-graphics';
const FORMAT = 1;

export interface Shared {
  type: typeof TYPE;
  format: number;
  /** The names of the characters: another world knows them by other ids. */
  actors: Record<string, string>;
  blocks: Block[];
  places: Record<string, Rect>;
  images: SharedImages | null;
}

export type ShareProblem = 'file' | 'newer' | 'empty';
export class ShareError extends Error {
  constructor(public problem: ShareProblem) { super(problem); }
}

const usedActors = (blocks: Block[]): string[] => [...new Set(blocks.flatMap((b) => [...b.actors, ...Object.keys(b.exceptions), ...Object.keys(b.slots)]))];

/** All the overlays, or one of them. Only the look: no password, no observer, nothing from the sheets but the names. */
export function share(data: PageData, name: (id: string) => string | undefined, images: SharedImages | null, only?: string): Shared {
  // The samples of a new world are not worth keeping, unless one is asked for by name.
  const blocks = data.blocks.filter((b) => (only ? b.id === only : !b.sample)).map((b) => ({ ...b, sample: false }));
  const mine = (key: string): boolean => blocks.some((b) => b.id === key.split(':')[0]);
  return {
    type: TYPE, format: FORMAT,
    actors: Object.fromEntries(usedActors(blocks).map((id) => [id, name(id) ?? ''])),
    blocks, places: Object.fromEntries(Object.entries(data.places).filter(([key]) => mine(key))), images: only ? null : images,
  };
}

export function readShared(text: string): Shared {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new ShareError('file'); }
  if (!isObject(raw) || raw.type !== TYPE) throw new ShareError('file');
  if (typeof raw.format === 'number' && raw.format > FORMAT) throw new ShareError('newer');
  const { blocks, places } = cleanPage(raw);
  for (const block of blocks) block.sample = false;
  if (!blocks.length) throw new ShareError('empty');
  const actors = Object.fromEntries(Object.entries(isObject(raw.actors) ? raw.actors : {}).filter((e): e is [string, string] => typeof e[1] === 'string'));
  return { type: TYPE, format: FORMAT, actors, blocks, places, images: isObject(raw.images) ? cleanImages(raw.images) : null };
}

interface Person { id: string; name: string; token?: string }
/** By the name of the sheet, or by the one of its token, which is often shorter. */
const byName = (list: Person[], name: string): Person | undefined => (letters(name)
  ? list.find((a) => letters(a.name) === letters(name)) ?? list.find((a) => letters(a.token ?? '') === letters(name)) : undefined);

/**
 * Gives the overlays to the characters of this world: the same one, or one with the same name. A character that is not
 * here leaves its place to the next of the party that has none. Its own layout is dropped, because it was made for its picture.
 */
export function adopt(shared: Shared, world: Person[], party: Person[]): { blocks: Block[]; places: Record<string, Rect>; missing: string[] } {
  const same = new Map<string, string>();
  const missing = new Set<string>();
  for (const [id, name] of Object.entries(shared.actors)) {
    const found = world.find((a) => a.id === id && (!name || a.name === name)) ?? byName(party, name) ?? byName(world, name);
    if (found) same.set(id, found.id);
  }
  const places: Record<string, Rect> = {};
  const blocks = shared.blocks.map((block) => {
    const taken = new Set(block.actors.map((id) => same.get(id)).filter((id) => id !== undefined));
    const free = party.filter((a) => !taken.has(a.id)).map((a) => a.id);
    const known = block.actors.some((id) => same.has(id));
    const actors: string[] = [];
    const slots: Block['slots'] = {};
    const move = (from: string, to: string): void => {
      if (actors.includes(to)) return;
      actors.push(to);
      if (block.slots[from]) slots[to] = block.slots[from];
      const place = shared.places[`${block.id}:${from}`];
      if (place) places[`${block.id}:${to}`] = place;
    };
    for (const id of block.actors) {
      const to = same.get(id) ?? free.shift();
      if (!same.has(id) && shared.actors[id]) missing.add(shared.actors[id]);
      if (to) move(id, to);
    }
    // Nobody in common: it is a template, and the whole party gets it.
    if (block.actors.length && !known) for (const id of free) if (!actors.includes(id)) actors.push(id);
    if (shared.places[block.id]) places[block.id] = shared.places[block.id];
    const exceptions = Object.fromEntries(Object.entries(block.exceptions).filter(([id]) => same.has(id)).map(([id, own]) => [same.get(id)!, own]));
    return { ...block, actors, slots, exceptions };
  });
  return { blocks, places, missing: [...missing] };
}

/** Replacing keeps ids and places, so a copy put back in its own world still matches the crops in OBS. */
export function merge(data: PageData, incoming: { blocks: Block[]; places: Record<string, Rect> }, replace: boolean, newId: () => string): PageData {
  if (replace) return { ...data, blocks: incoming.blocks, places: incoming.places, refresh: data.refresh + 1 };
  // The places of the file are only a wish here: what is already on the page keeps its own.
  const ids = new Map(incoming.blocks.map((b) => [b.id, newId()]));
  const places = Object.fromEntries(Object.entries(incoming.places).map(([key, place]) => [key.replace(/^[^:]+/, (id) => ids.get(id) ?? id), place]));
  return { ...data, blocks: [...data.blocks, ...incoming.blocks.map((b) => ({ ...b, id: ids.get(b.id)! }))], places: { ...places, ...data.places }, refresh: data.refresh + 1 };
}

export const fontsOf = (blocks: Block[]): string[] => [...new Set(blocks.flatMap((b) => [
  ...(b.kind === 'card' ? b.items.map((i) => i.style.font) : b.kind === 'chat' ? [] : [b.style.font]),
  ...(b.kind === 'chat' && b.chat.custom ? b.chat.lines ? linesOf(b).filter((l) => l.on).map((l) => l.font) : [b.chat.nameFont, b.chat.titleFont, b.chat.textFont, b.chat.totalFont] : []),
]))];
export const picturesOf = (blocks: Block[]): string[] => [...new Set(blocks.flatMap((b) => b.items.map((i) => i.image)).filter(Boolean))];
