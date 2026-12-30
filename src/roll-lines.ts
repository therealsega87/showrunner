import type { RollKind } from './chat-kinds.js';
import type { ChatLine } from './model.js';

/** One roll as the lines show it. A damage made of several rolls is one. */
export interface RollPart { kind: RollKind | 'healing'; formula: string; total: string; mark: '' | 'critical' | 'fumble' }
/** What goes in one box: who, what caused it, and one or more rolls. A written message has only a text. */
export interface Entry { id: string; name: string; source: string; text: string; rolls: RollPart[]; at: number; actor: string; origin: string }
export interface Cell { line: ChatLine; text: string; mark: RollPart['mark'] }
export interface Row { cells: Cell[]; first: boolean }

const PAIR: readonly string[] = ['attack', 'damage', 'healing'];

/**
 * Together: the attack and the damage of the same use share a box, also when the system writes them in two messages.
 * Separate: every roll has its own.
 */
export function pack(entries: Entry[], together: boolean): Entry[] {
  if (!together) return entries.flatMap((e) => (e.rolls.length > 1 ? e.rolls.map((roll) => ({ ...e, rolls: [roll] })) : [e]));
  const packed: Entry[] = [];
  for (const entry of entries) {
    const pairs = (e: Entry): boolean => !!e.origin && e.rolls.length > 0 && e.rolls.every((r) => PAIR.includes(r.kind));
    const i = pairs(entry) ? packed.findIndex((e) => pairs(e) && e.origin === entry.origin && e.actor === entry.actor) : -1;
    if (i < 0) { packed.push(entry); continue; }
    // The box moves down with its newest roll, as the chat does.
    const [old] = packed.splice(i, 1);
    packed.push({ ...old, rolls: [...old.rolls, ...entry.rolls], at: Math.max(old.at, entry.at) });
  }
  return packed;
}

/** The rows of a box. From the second roll on, only what changes is written again. */
export function rowsOf(entry: Entry, lines: ChatLine[], word: (kind: RollPart['kind']) => string): Row[] {
  const shown = lines.filter((l) => l.on);
  const rows: ChatLine[][] = [];
  for (const line of shown) {
    if (line.beside && rows.length) rows.at(-1)!.push(line);
    else rows.push([line]);
  }
  const text = (line: ChatLine, roll: RollPart | undefined, again: boolean): string => {
    switch (line.part) {
      case 'name': return again ? '' : entry.name;
      case 'source': return again ? '' : entry.source;
      case 'message': return again ? '' : entry.text;
      case 'kind': return roll ? word(roll.kind) : '';
      case 'formula': return roll?.formula ?? '';
      case 'total': return roll?.total ?? '';
    }
  };
  return (entry.rolls.length ? entry.rolls : [undefined]).flatMap((roll, i) => {
    const mine = rows.map((row) => row.map((line) => ({ line, text: text(line, roll, i > 0), mark: line.part === 'total' ? roll?.mark ?? '' : '' as const })).filter((c) => c.text)).filter((row) => row.length);
    return mine.map((cells, n) => ({ cells, first: i > 0 && n === 0 }));
  });
}

/** Milliseconds a message has left on stream. seconds 0: it never goes. */
export const timeLeft = (at: number, seconds: number, now: number): number => (seconds ? at + seconds * 1000 - now : Infinity);
