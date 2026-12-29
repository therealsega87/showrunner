import { describe, expect, it } from 'vitest';
import { addBlock, arrange, cleanFolder, cleanImages, cleanPage, createBlock, cropList, cropOf, emptyPage, freePlaces, matchAvatars, overlaps, PAGE, unusedPlaces, type Block, type PageData } from '../src/model.js';
import { isPublic } from '../src/secrets.js';

const data = (id: string, actors: string[], width = 240, height = 200): Block => ({ ...createBlock('data', id, id), actors, width, height });
const page = (...blocks: Block[]): PageData => ({ ...emptyPage(), blocks });
const at = (layout: ReturnType<typeof arrange>, key: string) => layout.pieces.find((p) => p.key === key);

describe('an empty page', () => {
  it('has nothing on it: no block is ever added on its own', () => {
    expect(arrange(cleanPage(undefined)).pieces).toEqual([]);
    expect(createBlock('data', 'a', '').fields).toEqual([]);
  });
});

describe('places', () => {
  it('makes one piece per character, or one for the whole game', () => {
    const layout = arrange(page(data('hp', ['x', 'y']), createBlock('chat', 'chat', '')));
    expect(layout.pieces.map((p) => p.key)).toEqual(['hp:x', 'hp:y', 'chat']);
  });

  it('never overlaps pieces or leaves the page', () => {
    const { pieces } = arrange(page(data('a', [...'12345']), data('b', [...'12345'], 300, 90), createBlock('chat', 'c', ''), createBlock('turns', 't', '')));
    pieces.forEach((p, i) => {
      expect(p.x >= 0 && p.y >= 0 && p.x + p.width <= PAGE.width && p.y + p.height <= PAGE.height).toBe(true);
      pieces.slice(i + 1).forEach((q) => expect(overlaps(p, q)).toBe(false));
    });
  });

  it('adding a block or a character moves nothing', () => {
    const before = arrange(page(data('a', ['1', '2']), createBlock('chat', 'c', '')));
    const after = arrange({ ...before.data, blocks: [data('new', ['1']), data('a', ['0', '1', '2']), before.data.blocks[1]] });
    for (const p of before.pieces) expect(at(after, p.key)).toMatchObject({ x: p.x, y: p.y });
    expect(after.moved).toEqual([]);
  });

  it('a character that comes back finds the same place', () => {
    const before = arrange(page(data('a', ['1', '2', '3'])));
    const without = arrange({ ...before.data, blocks: [data('a', ['1', '3']), data('b', ['1'])] });
    const again = arrange({ ...without.data, blocks: [data('a', ['1', '2', '3']), data('b', ['1'])] });
    expect(at(again, 'a:2')).toMatchObject({ x: at(before, 'a:2')!.x, y: at(before, 'a:2')!.y });
    expect(at(again, 'b:1')).toMatchObject({ x: at(without, 'b:1')!.x, y: at(without, 'b:1')!.y });
  });

  it('growing a block moves only what no longer fits, and says so', () => {
    const before = arrange(page(data('a', ['1']), data('b', ['1'])));
    const after = arrange({ ...before.data, blocks: [data('a', ['1'], 400, 200), before.data.blocks[1]] });
    expect(after.moved).toEqual(['a:1']);
    expect(at(after, 'b:1')).toMatchObject({ x: at(before, 'b:1')!.x, y: at(before, 'b:1')!.y });
  });

  it('says when a piece keeps its place but needs a new crop', () => {
    const before = arrange(page(data('a', ['1'])));
    const after = arrange({ ...before.data, blocks: [data('a', ['1'], 400, 200)] });
    expect([after.resized, after.moved]).toEqual([['a:1'], []]);
  });

  it('never puts a new block in the crop of a deleted one while there is other room', () => {
    const before = arrange(page(data('old', ['1'])));
    const after = arrange({ ...before.data, blocks: [data('new', ['1'])] });
    expect(overlaps(at(after, 'new:1')!, at(before, 'old:1')!)).toBe(false);
    expect(after.reused).toEqual([]);
  });

  it('uses reserved room only when the page is full, and reports what does not fit', () => {
    const full = arrange(page(data('a', ['1', '2'], 960, 1080)));
    const swap = arrange({ ...full.data, blocks: [data('a', ['1'], 960, 1080), data('b', ['1', '2'], 960, 1080)] });
    expect(at(swap, 'b:1')).toMatchObject({ x: 960, y: 0 });
    expect(swap.reused).toEqual(['b:1']);
    expect(swap.unplaced).toEqual(['b:2']);
  });

  it('is stable: arranging twice changes nothing', () => {
    const once = arrange(page(data('a', ['1', '2']), createBlock('turns', 't', '')));
    expect(arrange(once.data).data).toEqual(once.data);
  });
});

it('gives OBS a crop that leaves exactly the piece', () => {
  const c = cropOf({ x: 240, y: 200, width: 300, height: 90 });
  expect(c).toEqual({ left: 240, top: 200, right: 1380, bottom: 790 });
  expect([PAGE.width - c.left - c.right, PAGE.height - c.top - c.bottom]).toEqual([300, 90]);
});

describe('saved data', () => {
  it('survives damage', () => {
    expect(cleanPage('x')).toEqual(emptyPage());
    const clean = cleanPage({ blocks: [null, { id: 'a:b' }, { id: 'a', kind: '?', width: 'x', height: 9999, style: { color: 'red;}', size: null } }, { id: 'a' }], places: { a: { x: 'x' } } });
    expect(clean.blocks).toHaveLength(1);
    expect(clean.blocks[0]).toMatchObject({ kind: 'data', width: 320, height: 1080, live: true, style: { color: '#ffffff', size: 32 } });
    expect(clean.places).toEqual({});
  });
  it('keeps the order the GM chose', () => {
    expect(cleanPage({ blocks: [{ id: 'a', fields: ['ac', 'name', 'ac'] }] }).blocks[0].fields).toEqual(['ac', 'name']);
  });
});

it('keeps whispers and secret rolls off the page', () => {
  expect(isPublic({ whisper: [] })).toBe(true);
  expect(isPublic({ whisper: ['gm'] })).toBe(false);
  expect(isPublic({ whisper: [], blind: true })).toBe(false);
});

describe('avatars', () => {
  const actors = [{ id: '1', name: 'Akra' }, { id: '2', name: "Sir Élan d'Orò" }, { id: '3', name: 'Bob Red' }, { id: '4', name: 'Bob Blue' }, { id: '5', name: 'Krusk the Bold' }];
  it('finds name_obs whatever the case, accents, spaces or image type', () => {
    expect(matchAvatars(actors, ['a/AKRA_OBS.png', 'a/Sir%20%C3%89lan%20d%27Or%C3%B2_obs.jpg'])).toEqual({ 1: 'a/AKRA_OBS.png', 2: 'a/Sir%20%C3%89lan%20d%27Or%C3%B2_obs.jpg' });
  });
  it('takes a first name only when it is not shared', () => {
    expect(matchAvatars(actors, ['a/krusk_obs.webp', 'a/bob_obs.webp', 'a/bob_blue_obs.webp'])).toEqual({ 4: 'a/bob_blue_obs.webp', 5: 'a/krusk_obs.webp' });
  });
  it('ignores other files and prefers webp', () => {
    expect(matchAvatars(actors, ['a/akra.webp', 'a/akra_obs.txt', 'a/akra_obs.png', 'a/akra_obs.webp', 'a/%_obs.png'])).toEqual({ 1: 'a/akra_obs.webp' });
    expect(cleanFolder('/a/b/')).toBe('a/b');
  });
});

it('writes the list the OBS script reads', () => {
  expect(cropList([{ x: 0, y: 1, width: 20, height: 30 }, { x: 5, y: 6, width: 7, height: 8 }])).toBe('0,1,20,30;5,6,7,8');
});

it('makes a new chat shorter instead of leaving it out', () => {
  const crowded = arrange(page(data('a', ['1'], 1920, 500))).data;
  const layout = arrange(addBlock(crowded, createBlock('chat', 'c', '')));
  expect(at(layout, 'c')).toMatchObject({ y: 500, height: 550 });
  expect(addBlock(emptyPage(), createBlock('chat', 'c', '')).blocks[0].height).toBe(700);
});

it('gives back the places of removed pieces only when asked', () => {
  const before = arrange(page(data('old', ['1']), data('a', ['1', '2'])));
  const { data: after } = arrange({ ...before.data, blocks: [data('a', ['1'])] });
  expect(unusedPlaces(after).sort()).toEqual(['a:2', 'old:1']);
  expect(Object.keys(freePlaces(after).places)).toEqual(['a:1']);
});

it('keeps shared images inside the page', () => {
  expect(cleanImages(null)).toMatchObject({ on: true, x: 460, y: 140, width: 1000, height: 800, seconds: 0, withWindow: true });
  expect(cleanImages({ x: 5000, y: -4, width: '600', height: 9999 })).toMatchObject({ x: 1320, y: 0, width: 600, height: 1080 });
});
