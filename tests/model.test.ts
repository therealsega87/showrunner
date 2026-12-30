import { describe, expect, it } from 'vitest';
import { History } from '../src/history.js';
import { addBlock, arrange, BAR_LOOKS, cleanBlock, cleanFolder, cleanImages, cleanPage, cleanStyle, createBlock, createStyle, cropList, cropOf, emptyPage, freePlaces, itemsFor, matchAvatars, overlaps, PAGE, slotOf, snap, unsent, unusedPlaces, type Block, type PageData } from '../src/model.js';
import { tidyFormula } from '../src/formula.js';
import { adopt, fontsOf, merge, readShared, share } from '../src/share.js';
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

describe('cards', () => {
  const style = createStyle();
  const extra = { when: 'always' as const, image: '', slices: 1 };
  const card = (): Block => ({ ...createBlock('card', 'c', 'Card'), actors: ['a', 'b'], items: [
    { ...extra, id: 'i', field: 'avatar', text: '', x: 0, y: 0, width: 100, height: 100, style }, { ...extra, id: 'j', field: 'name', text: '', x: 10, y: 10, width: 80, height: 20, style },
  ] });

  it('gives one piece to each character, in the usual places', () => {
    const { pieces } = arrange({ ...emptyPage(), blocks: [card()] });
    expect(pieces.map((p) => p.key)).toEqual(['c:a', 'c:b']);
    expect(overlaps(pieces[0], pieces[1])).toBe(false);
  });

  it('lets one character differ and leaves the others alone', () => {
    const block = { ...card(), exceptions: { b: { j: { x: 5, y: 200, width: 60, height: 20, hidden: false }, i: { x: 0, y: 0, width: 1, height: 1, hidden: true } } } };
    expect(itemsFor(block, 'a')).toEqual(block.items);
    expect(itemsFor(block, 'b')).toMatchObject([{ id: 'j', x: 5, y: 200, width: 60 }]);
  });

  it('turning a grid into a card keeps its place, so the crops in OBS stay right', () => {
    const grid = { ...card(), kind: 'data' as const, items: [] };
    const before = arrange({ ...emptyPage(), blocks: [grid] });
    const after = arrange({ ...before.data, blocks: [{ ...before.data.blocks[0], ...card() }] });
    expect(after.data.places).toEqual(before.data.places);
    expect([...after.moved, ...after.resized]).toEqual([]);
  });

  it('survives damage', () => {
    const cleaned = cleanBlock({ ...card(), items: [{ id: 'x' }, 5, { ...card().items[0], x: 5000, style: { size: 'no', bar: 'cube', fill: 'red' } }], exceptions: { a: { gone: {} }, b: 3 } })!;
    expect(cleaned.items).toHaveLength(1);
    expect(cleaned.items[0]).toMatchObject({ x: 236, style: { size: 32, shape: 'bar', finish: 'flat', fill: '#15131a' } });
    expect(cleaned.exceptions).toEqual({});
  });

  it('snaps to the grid, to the others and to the center, and moves only the side being pulled', () => {
    const size = { width: 200, height: 200 };
    expect(snap({ x: 13, y: 48, width: 40, height: 20 }, [], size, 10, 0).rect).toEqual({ x: 10, y: 50, width: 40, height: 20 });
    expect(snap({ x: 78, y: 40, width: 40, height: 20 }, [], size, 10, 5)).toMatchObject({ rect: { x: 80 }, guides: [{ axis: 'x', at: 100 }] });
    expect(snap({ x: 13, y: 40, width: 41, height: 20 }, [{ x: 0, y: 0, width: 57, height: 5 }], size, 10, 5, 'e').rect).toEqual({ x: 13, y: 40, width: 44, height: 20 });
    expect(snap({ x: 13, y: 40, width: 41, height: 20 }, [], size, 10, 0, 'w').rect).toEqual({ x: 10, y: 40, width: 44, height: 20 });
  });
});

it('keeps overlays made before 0.5.0 as they were', () => {
  const old = { id: 'o', name: 'Old', kind: 'data', fields: ['hpBar'], actors: ['a'], width: 300, height: 60, style: { columns: 1, labels: 'none', box: 'dark', align: 'left', font: 'Signika', size: 32, color: '#ffffff' } };
  expect(cleanBlock(old)).toMatchObject({ kind: 'data', items: [], exceptions: {}, chat: { custom: false }, style: { box: 'dark', radius: 4, border: 0, shape: 'bar', finish: 'flat', barText: 'none' } });
  expect(cleanBlock({ ...old, style: { ...old.style, box: 'dark', radius: 0 } })!.style.radius).toBe(0);
  expect(cleanBlock(cleanBlock(old))).toEqual(cleanBlock(old));
});

it('counts only what OBS has to be told', () => {
  const { pieces, data } = arrange({ ...emptyPage(), blocks: [{ ...createBlock('data', 'd', ''), actors: ['a', 'b'] }] });
  expect(unsent(pieces, data.places)).toBe(0);
  expect(unsent(pieces.map((p) => ({ ...p, block: { ...p.block, style: { ...p.block.style, color: '#000000' } } })), data.places)).toBe(0);
  expect(unsent([{ ...pieces[0], width: 5 }], data.places)).toBe(2);
});

describe('sharing overlays', () => {
  const style = { ...createStyle(), font: 'Mine' };
  const card = (): Block => ({ ...createBlock('card', 'c', 'Card'), actors: ['a', 'b'], slots: { b: 5 }, items: [{ id: 'i', field: 'avatar', text: '', when: 'turn', image: '', slices: 1, x: 0, y: 0, width: 50, height: 50, style }], exceptions: { b: { i: { x: 9, y: 9, width: 50, height: 50, hidden: false } } } });
  const source = (): PageData => arrange({ ...emptyPage(), blocks: [card(), createBlock('chat', 'k', 'Chat')] }).data;
  const names: Record<string, string> = { a: 'Akra', b: 'Wendel Marrowfield' };
  const file = (only?: string): string => JSON.stringify(share(source(), (id) => names[id], null, only));

  it('comes back identical in its own world, so the crops in OBS stay right', () => {
    const people = Object.entries(names).map(([id, name]) => ({ id, name }));
    const back = merge(source(), adopt(readShared(file()), people, people), true, () => 'new');
    expect({ ...back, refresh: 0 }).toEqual(source());
  });

  it('finds the characters by name in another world, with their own layout and their part of the strip', () => {
    const people = [{ id: 'z', name: 'Extra' }, { id: 'x', name: 'wendel  marrowfield' }, { id: 'y', name: 'Àkra' }];
    const { blocks, missing } = adopt(readShared(file()), people, people);
    expect(blocks[0]).toMatchObject({ actors: ['y', 'x'], slots: { x: 5 }, exceptions: { x: { i: { x: 9 } } } });
    expect(missing).toEqual([]);
  });

  it('gives a template to the whole party when nobody is in common', () => {
    const party = ['p', 'q', 'r'].map((id) => ({ id, name: `New ${id}` }));
    const { blocks, missing } = adopt(readShared(file()), party, party);
    expect(blocks[0]).toMatchObject({ actors: ['p', 'q', 'r'], slots: { q: 5 }, exceptions: {} });
    expect(missing).toEqual(['Akra', 'Wendel Marrowfield']);
  });

  it('adds without touching what is there', () => {
    const before = source();
    const after = arrange(merge(before, adopt(readShared(file('c')), [], []), false, () => 'new'));
    expect(after.data.blocks.map((b) => b.id)).toEqual(['c', 'k', 'new']);
    for (const [key, place] of Object.entries(before.places)) expect(after.data.places[key]).toEqual(place);
  });

  it('refuses what is not ours, and names the fonts it needs', () => {
    for (const [text, problem] of [['{', 'file'], ['{"blocks":[]}', 'file'], ['{"type":"showrunner-graphics","format":9}', 'newer'], ['{"type":"showrunner-graphics","format":1,"blocks":[7]}', 'empty']]) {
      expect(() => readShared(text)).toThrow(problem);
    }
    expect(fontsOf(source().blocks)).toEqual(['Mine']);
    expect(file()).not.toContain('password');
  });

  it('gives each character its part of the strip', () => {
    expect(['a', 'b'].map((id) => slotOf(card(), id))).toEqual([0, 4]);
  });
});

it('writes formulas people can read', () => {
  const plus = { operator: '+' }, minus = { operator: '-' };
  const die = (number: number, faces: number, ...modifiers: string[]) => ({ number, faces, modifiers });
  const f = (...terms: any[]): string => tidyFormula({ formula: 'raw', terms });
  expect(f(die(1, 20, 'r1=1'), plus, { number: 5 }, plus, { number: 6 }, plus, { number: 0 })).toBe('1d20 + 11');
  expect(f(die(2, 20, 'kh'), minus, { number: 1 })).toBe('2d20kh - 1');
  expect(f(die(2, 6), plus, die(1, 4))).toBe('2d6 + 1d4');
  expect(f(die(1, 6), { operator: '*' }, { number: 2 })).toBe('raw');
  expect(f({ rolls: [] })).toBe('raw');
  expect(tidyFormula({ formula: '1d6' })).toBe('1d6');
});

it('turns the bars made before 0.7.0 into the same ones', () => {
  const style = (raw: object): object => cleanStyle(raw);
  expect(style({ bar: 'solid', numbers: true, temp: 'over' })).toMatchObject({ shape: 'bar', finish: 'flat', notches: false, barText: 'full', temp: 'over' });
  expect(style({ bar: 'gradient', numbers: false })).toMatchObject({ shape: 'bar', finish: 'glossy', barText: 'none' });
  expect(style({ bar: 'segments', segments: 8 })).toMatchObject({ shape: 'bar', notches: true, segments: 8 });
  expect(style({ bar: 'vertical' })).toMatchObject({ shape: 'vertical' });
  expect(style({ bar: 'ring' })).toMatchObject({ shape: 'ring' });
  // What was saved after the change wins over what is left from before.
  expect(style({ bar: 'ring', shape: 'bar', numbers: true, barText: 'percent' })).toMatchObject({ shape: 'bar', barText: 'percent' });
  expect(cleanStyle({ bar: 'constructor' })).toEqual(createStyle());
});

it('starts a bar from a look without touching its text', () => {
  for (const look of Object.values(BAR_LOOKS)) {
    for (const key of ['font', 'size', 'color', 'barText', 'temp', 'columns']) expect(look).not.toHaveProperty(key);
    expect(cleanStyle({ ...createStyle(), ...look })).toEqual({ ...createStyle(), ...look });
  }
});

describe('undo', () => {
  const history = (): History<number[]> => new History<number[]>((v) => JSON.stringify(v), 3);
  it('goes back and forward', () => {
    const h = history();
    h.add([1], [2]); h.add([2], [3]);
    expect([h.step('undo', [3]), h.step('undo', [2]), h.step('undo', [1])]).toEqual([[2], [1], null]);
    expect(h.step('redo', [1])).toEqual([2]);
    h.add([2], [9]);
    expect(h.canRedo).toBe(false);
  });
  it('gives up when somebody else changed the overlays', () => {
    const h = history();
    h.add([1], [2]);
    expect(h.step('undo', [7])).toBeNull();
    expect([h.canUndo, h.canRedo]).toEqual([false, false]);
  });
  it('ignores what changes nothing, and forgets the oldest', () => {
    const h = history();
    h.add([1], [1]);
    expect(h.canUndo).toBe(false);
    for (let i = 0; i < 5; i++) h.add([i], [i + 1]);
    let now = [5], steps = 0;
    for (let next = h.step('undo', now); next; next = h.step('undo', now)) { now = next; steps++; }
    expect([steps, now]).toEqual([3, [2]]);
  });
});
