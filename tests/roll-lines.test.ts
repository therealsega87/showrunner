import { describe, expect, it } from 'vitest';
import { midiHidesSave } from '../src/chat-kinds.js';
import { CHAT_LOOKS, cleanBlock, createBlock, LINE_PARTS, linesFrom, linesOf } from '../src/model.js';
import { pack, rowsOf, timeLeft, type Entry } from '../src/roll-lines.js';

const roll = (kind: any, total: string): any => ({ kind, formula: '1d20 + 10', total, mark: '' });
const entry = (id: string, rolls: any[], more: object = {}): Entry => ({ id, name: 'Odo', source: '+1 Maul', text: '', rolls, at: 0, actor: 'odo', origin: id, ...more });
const texts = (e: Entry, lines = linesFrom(CHAT_LOOKS.parchment)): string[][] => rowsOf(e, lines, (k) => k).map((r) => r.cells.map((c) => c.text));
const both = entry('a', [roll('attack', '26'), roll('damage', '12')]);

describe('the boxes', () => {
  it('writes the name and the cause once for an attack with its damage', () => {
    expect(texts(both)).toEqual([['Odo'], ['+1 Maul'], ['attack', '1d20 + 10', '26'], ['damage', '1d20 + 10', '12']]);
  });
  it('splits them when asked', () => {
    const [attack, damage] = pack([both], false);
    expect(texts(attack)).toEqual([['Odo'], ['+1 Maul'], ['attack', '1d20 + 10', '26']]);
    expect(texts(damage)).toEqual([['Odo'], ['+1 Maul'], ['damage', '1d20 + 10', '12']]);
  });
  it('joins an attack and a damage written in two messages, but only from the same use', () => {
    const attack = entry('a', [roll('attack', '26')], { origin: 'use', at: 1 });
    const other = entry('b', [roll('save', '9')], { origin: 'use', actor: 'wight' });
    const damage = entry('c', [roll('damage', '12')], { origin: 'use', at: 5 });
    const joined = pack([attack, other, damage], true);
    expect(joined.map((e) => e.rolls.map((r) => r.kind))).toEqual([['save'], ['attack', 'damage']]);
    expect(joined[1].at).toBe(5);
    expect(pack([attack, entry('d', [roll('damage', '3')])], true)).toHaveLength(2);
  });
  it('follows the order, and leaves no empty row', () => {
    const lines = linesFrom(CHAT_LOOKS.parchment).map((l) => ({ ...l, on: ['total', 'source'].includes(l.part), beside: false })).reverse();
    expect(texts(both, lines)).toEqual([['26'], ['+1 Maul'], ['12']]);
    expect(texts(entry('w', [], { source: '', text: 'Shall we go?' }))).toEqual([['Odo'], ['Shall we go?']]);
  });
});

it('keeps a message for its time, or for ever', () => {
  expect(timeLeft(1000, 30, 11000)).toBe(20000);
  expect(timeLeft(1000, 30, 40000)).toBeLessThan(0);
  expect(timeLeft(0, 0, 1e15)).toBe(Infinity);
});

describe('what is saved', () => {
  it('starts new chats from 30 seconds, and leaves the old ones as they were', () => {
    expect(cleanBlock(createBlock('chat', 'c', 'Chat'))!.fade).toBe(30);
    const old = cleanBlock({ id: 'c', kind: 'chat', chat: { custom: true } })!;
    expect([old.fade, old.chat.lines, old.lines, old.together]).toEqual([0, false, [], true]);
    expect(cleanBlock({ id: 'c', kind: 'chat', fade: 9999 })!.fade).toBe(600);
  });
  it('keeps every part once, whatever is in the file', () => {
    const block = cleanBlock({ id: 'c', kind: 'chat', lines: [{ part: 'total', size: '40', color: 'red' }, { part: 'total' }, { part: 'nonsense' }, 7] })!;
    expect(block.lines.map((l) => l.part)).toEqual(['total', 'name', 'source', 'kind', 'formula', 'message']);
    expect(block.lines[0]).toMatchObject({ size: 40, color: '#191813' });
    expect(linesOf(createBlock('chat', 'c', '')).map((l) => l.part)).toEqual([...LINE_PARTS]);
  });
  it('keeps the names of the rolls it knows', () => {
    expect(cleanBlock({ id: 'c', kind: 'chat', words: { attack: ' Attacco ', damage: '', nonsense: 'x', save: 3 } })!.words).toEqual({ attack: 'Attacco' });
  });
});

it('shows the save of a monster only when Midi-QOL would', () => {
  const save = { byPlayer: false, against: { byPlayer: true } };
  expect(midiHidesSave(save, { autoCheckSaves: 'all' }, 'player')).toBe(false);
  expect(midiHidesSave(save, { autoCheckSaves: 'all' }, 'none')).toBe(true);
  expect(midiHidesSave(save, { autoCheckSaves: 'allNoRoll' }, 'all')).toBe(true);
  expect(midiHidesSave(save, null, 'all')).toBe(true);
  expect(midiHidesSave({ ...save, byPlayer: true }, { autoCheckSaves: 'whisper' }, 'none')).toBe(false);
  expect(midiHidesSave({ byPlayer: false, against: null }, null, 'none')).toBe(false);
});
