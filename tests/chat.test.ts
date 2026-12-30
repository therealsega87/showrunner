import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cleanShow, midiHides, ROLLS, SHOW, sortMessage, USUAL, verdict } from '../src/chat-kinds.js';
import { cleanBlock } from '../src/model.js';
import { turnRows } from '../src/turns.js';

const roll = (rollType?: string): object => ({ options: { rollType } });
const kinds = (message: object): string[] => [...sortMessage(message).kinds];

describe('what a message is', () => {
  // Read from the chat of a real game: D&D 5e 6.1.2, Midi-QOL 14.7.5, Flash Rolls 5e 1.30.9.
  const midi = { type: 'usage', isRoll: false, rolls: [roll('attack'), roll('damage')], flags: { 'midi-qol': { messageType: 'attack' } } };

  it('finds the attack and the damage in one card of Midi-QOL, which says it is not a roll', () => {
    expect(kinds(midi)).toEqual(['attack', 'damage']);
    expect(verdict(sortMessage(midi), ['attack', 'damage'])).toBe('all');
    expect(verdict(sortMessage(midi), ['attack'])).toBe('some');
    expect(verdict(sortMessage(midi), ['save', 'text'])).toBe('none');
  });
  it('finds a group roll of Flash Rolls 5e, which has no rolls', () => {
    expect(kinds({ type: 'base', rolls: [], content: '<div>', flags: { 'flash-rolls-5e': { isGroupRoll: true, rollData: { rollType: 'initiative' } } } })).toEqual(['initiative']);
  });
  it('knows the hit points of a monster, and never shows them unless asked', () => {
    const message = { type: 'hitPoints', rolls: [{ options: {} }] };
    expect(kinds(message)).toEqual(['hitPoints']);
    expect(verdict(sortMessage(message), USUAL)).toBe('none');
  });
  it('tells saves, checks and initiative apart', () => {
    expect(kinds({ type: 'save', rolls: [roll('save')] })).toEqual(['save']);
    expect(kinds({ type: 'check', rolls: [roll()], system: { type: 'ability' } })).toEqual(['check']);
    expect(kinds({ type: 'check', rolls: [roll('check')], system: { type: 'initiative' } })).toEqual(['initiative']);
    expect(kinds({ type: 'base', rolls: [roll()], flags: { core: { initiativeRoll: true } } })).toEqual(['initiative']);
  });
  it('never takes a roll it does not know for an attack', () => {
    for (const type of ['utility', 'constructor', 'toString', undefined]) expect(kinds({ type: 'usage', rolls: [roll(type)] })).toEqual(['otherRoll']);
  });
  it('tells a card from what somebody wrote', () => {
    expect(kinds({ type: 'base', rolls: [], content: '<p>Shall we go?</p>' })).toEqual(['text']);
    expect(kinds({ type: 'base', rolls: [], content: '<div class="dnd5e chat-card item-card">' })).toEqual(['card']);
    expect(kinds({ type: 'usage', rolls: [], content: '' })).toEqual(['card']);
  });
});

describe('the choice of an overlay', () => {
  it('keeps "Rolls Only" of the versions before, without the hit points', () => {
    const block = cleanBlock({ id: 'c', kind: 'chat', rollsOnly: true })!;
    expect(block.show).toEqual(ROLLS.filter((k) => k !== 'hitPoints'));
    expect(block).not.toHaveProperty('rollsOnly');
    expect(cleanBlock({ id: 'c', kind: 'chat', rollsOnly: false })!.show).toEqual(USUAL);
  });
  it('accepts nothing at all, and drops what it does not know', () => {
    expect(cleanShow([], true)).toEqual([]);
    expect(cleanShow(['text', 'nonsense', 'attack'], undefined)).toEqual(['attack', 'text']);
    expect(cleanShow([...SHOW], undefined)).toEqual([...SHOW]);
  });
});

describe('the turn order', () => {
  const one = (id: string, name: string, more: object = {}): any => ({ id, name, hidden: false, isDefeated: false, getGroupingKey: () => null, ...more });
  const cur = (id: string, more: object = {}): any => one(id, 'Gloomhound Cur', { getGroupingKey: () => 'band', group: { id: 'band', name: 'Secret band 1' }, ...more });

  it('puts a band on one row, with those still standing', () => {
    const turns = [one('a', 'Rotbeast', { isDefeated: true }), one('b', 'Wendel'), ...[1, 2, 3, 4].map((n) => cur(`g${n}`, { isDefeated: n === 1 })), one('c', 'Odo')];
    expect(turnRows({ turns, combatant: turns[4] })).toEqual([
      { name: 'Rotbeast', count: 1, current: false, down: true },
      { name: 'Wendel', count: 1, current: false, down: false },
      { name: 'Gloomhound Cur', count: 3, current: true, down: false },
      { name: 'Odo', count: 1, current: false, down: false },
    ]);
  });
  it('turns a band gray only when the last one falls', () => {
    expect(turnRows({ turns: [cur('1', { isDefeated: true }), cur('2', { isDefeated: true })] })[0]).toMatchObject({ count: 0, down: true });
  });
  it('never tells that somebody hidden is there', () => {
    const turns = [cur('1'), cur('2', { hidden: true }), cur('3', { hidden: true }), one('x', 'Ambusher', { hidden: true })];
    expect(turnRows({ turns, combatant: turns[1] })).toEqual([{ name: 'Gloomhound Cur', count: 1, current: false, down: false }]);
  });
  it('never shows the name of a band', () => {
    const named = (id: string, name: string): any => cur(id, { token: { name, baseActor: { prototypeToken: { name: 'Goblin' } } } });
    expect(turnRows({ turns: [named('1', 'Goblin (1)'), named('2', 'Goblin (2)')] })[0].name).toBe('Goblin');
  });
  it('uses the groups of Foundry in the other systems', () => {
    const plain = (id: string): any => ({ id, name: 'Guard', group: { id: 'g' } });
    expect(turnRows({ turns: [plain('1'), plain('2')] })).toHaveLength(1);
  });
});

describe('the rolls of a GM that Midi-QOL hides', () => {
  const from = (isGM: boolean): object => ({ flags: { 'midi-qol': {} }, author: { isGM } });
  it('follows its settings', () => {
    expect(midiHides(from(true), 'attack', { gmAttackDisplay: 'hitMiss', gmDamageDisplay: 'full' })).toBe(true);
    expect(midiHides(from(true), 'damage', { gmAttackDisplay: 'hitMiss', gmDamageDisplay: 'full' })).toBe(false);
    expect(midiHides(from(true), 'attack', {})).toBe(false);
  });
  it('hides them when the settings cannot be read', () => {
    expect(midiHides(from(true), 'attack', null)).toBe(true);
    expect(midiHides(from(true), 'damage', null)).toBe(true);
  });
  it('leaves the players and the other messages alone', () => {
    expect(midiHides(from(false), 'attack', null)).toBe(false);
    expect(midiHides({ flags: {}, author: { isGM: true } }, 'attack', null)).toBe(false);
  });
});

it('never hides the buttons of a card together with its rolls', () => {
  const css = readFileSync('styles/showrunner.css', 'utf8');
  expect(css).toContain('.sr-no-buttons .message-content :is(.card-buttons:not(:has(.dice-roll)),');
});
