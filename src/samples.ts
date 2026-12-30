/** Made-up characters for the overlays that greet a new world. They exist only in the editor, and are never saved nor shown on stream. */
import { blockOf, type Block, type Layout, type PageData } from './model.js';

const make = (id: string, name: string, picture: string, value: number, max: number, temp: number, ac: number): any => {
  const img = `icons/environment/people/${picture}.webp`;
  return {
    id, name, img, sample: true, type: 'character', documentName: 'Actor', statuses: new Set<string>(), classes: {}, items: [],
    // Whatever the game system is, its hit points can be read from the bar of the token.
    prototypeToken: { name, texture: { src: img }, bar1: { attribute: 'attributes.hp' }, bar2: { attribute: null } },
    system: {
      attributes: { hp: { value, max, temp }, ac: { value: ac }, init: { total: 2 }, prof: 3, movement: { walk: 30 }, spellcasting: '', death: { success: 0, failure: 0 } },
      details: { level: 5 }, abilities: {}, skills: { prc: { passive: 13 } }, spells: {},
    },
  };
};
export const SAMPLE_PEOPLE: any[] = [
  make('sample-1', 'Brann', 'infantry-armored', 44, 52, 8, 18),
  make('sample-2', 'Vesper', 'cleric-orange', 17, 38, 0, 15),
  make('sample-3', 'Elia', 'archer', 41, 41, 0, 16),
  make('sample-4', 'Tobin', 'spearfighter', 8, 45, 0, 14),
];

/** A character of this world, or one of the made-up ones. */
export const personOf = (id: string | null | undefined): any => game.actors.get(id) ?? SAMPLE_PEOPLE.find((a) => a.id === id);

export const SAMPLE_TURNS = [
  { name: 'Elia', count: 1, current: false, down: false },
  { name: 'Brann', count: 1, current: true, down: false },
  { name: 'Goblin', count: 5, current: false, down: false },
  { name: 'Vesper', count: 1, current: false, down: false },
  { name: 'Goblin Boss', count: 1, current: false, down: true },
  { name: 'Tobin', count: 1, current: false, down: false },
];

/** What may leave the editor: everything but the samples. */
export const onAir = (layout: Layout): Layout => ({ ...layout, pieces: layout.pieces.filter((p) => !p.block.sample) });

const without = (data: PageData, gone: (key: string) => boolean): PageData['places'] => Object.fromEntries(Object.entries(data.places).filter(([key]) => !gone(key)));

/** They were never in OBS, so their room is free again at once. */
export function dropSamples(data: PageData): void {
  const ids = new Set(data.blocks.filter((b) => b.sample).map((b) => b.id));
  data.places = without(data, (key) => ids.has(blockOf(key)));
  data.blocks = data.blocks.filter((b) => !b.sample);
}

/** The samples become real overlays, with the players' characters in place of the made-up ones. */
export function adoptSamples(data: PageData, party: string[]): void {
  const mine = data.blocks.filter((b): b is Block => b.sample);
  const ids = new Set(mine.map((b) => b.id));
  data.places = without(data, (key) => ids.has(blockOf(key)) && key.includes(':'));
  for (const block of mine) {
    block.sample = false;
    if (block.kind === 'data' || block.kind === 'card') Object.assign(block, { actors: [...party], exceptions: {}, slots: {} });
  }
}
