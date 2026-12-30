/** What a chat message is, so that the GM can choose what goes on air. No Foundry code here. */

export const ROLLS = ['attack', 'damage', 'save', 'check', 'initiative', 'otherRoll', 'hitPoints'] as const;
export const NOTES = ['card', 'text'] as const;
export const SHOW = [...ROLLS, ...NOTES] as const;
export type RollKind = (typeof ROLLS)[number];
export type ShowKind = (typeof SHOW)[number];

/** Hit points are left out: rolling the ones of a monster would tell the viewers how tough it is. */
export const USUAL: ShowKind[] = SHOW.filter((kind) => kind !== 'hitPoints');

/** The names used by D&D 5e, Midi-QOL and Flash Rolls 5e. A roll we do not know is never taken for an attack. */
const TYPES = new Map<string, RollKind>(([
  ['attack', ['attack']],
  ['damage', ['damage', 'healing', 'defaultdamage', 'otherdamage', 'bonusdamage']],
  ['save', ['save', 'savingthrow', 'itemsave', 'death', 'deathsave', 'concentration']],
  ['check', ['check', 'ability', 'abilitycheck', 'skill', 'tool']],
  ['initiative', ['initiative']],
  ['hitPoints', ['hitdie', 'hitpoints']],
] as const).flatMap(([kind, names]) => names.map((name): [string, RollKind] => [name, kind])));
const kindOf = (type: unknown): RollKind | null => TYPES.get(String(type ?? '').toLowerCase().replace(/[^a-z]/g, '')) ?? null;

export interface Sorted { rolls: Map<RollKind, any[]>; kinds: Set<ShowKind> }

/**
 * Sorts a message. "isRoll" is not to be trusted: Midi-QOL says no for its own cards, and Flash Rolls 5e
 * keeps the rolls of a group in its own data.
 */
export function sortMessage(message: any): Sorted {
  const rolls = new Map<RollKind, any[]>();
  const start = message.system?.type === 'initiative' || !!message.flags?.core?.initiativeRoll;
  for (const roll of message.rolls ?? []) {
    const kind = start ? 'initiative' : kindOf(roll.options?.rollType) ?? kindOf(message.type) ?? 'otherRoll';
    rolls.set(kind, [...(rolls.get(kind) ?? []), roll]);
  }
  if (rolls.size) return { rolls, kinds: new Set(rolls.keys()) };
  const group = message.flags?.['flash-rolls-5e'];
  if (group?.isGroupRoll || group?.isContestedRoll) return { rolls, kinds: new Set([kindOf(group.rollData?.rollType) ?? 'otherRoll']) };
  const written = (message.type ?? 'base') === 'base' && !/class=["'][^"']*(chat-card|item-card)/.test(message.content ?? '');
  return { rolls, kinds: new Set([written ? 'text' : 'card']) };
}

export type Verdict = 'all' | 'some' | 'none';
/** "some": the message holds rolls the GM wants together with others it does not, as the cards of Midi-QOL do. */
export function verdict({ kinds }: Sorted, show: readonly ShowKind[]): Verdict {
  const wanted = [...kinds].filter((kind) => show.includes(kind));
  return !wanted.length ? 'none' : wanted.length === kinds.size ? 'all' : 'some';
}

/** Accepts the choice, or the "Rolls Only" of the versions before 0.7.0. */
export function cleanShow(show: unknown, rollsOnly: unknown): ShowKind[] {
  if (Array.isArray(show)) return SHOW.filter((kind) => show.includes(kind));
  return rollsOnly === true ? USUAL.filter((kind) => (ROLLS as readonly string[]).includes(kind)) : [...USUAL];
}

/**
 * Midi-QOL can hide the rolls of a GM from the players. settings are its own, or null when they cannot be read:
 * then nothing is shown, because a secret on stream cannot be taken back.
 */
export function midiHides(message: any, kind: RollKind, settings: any): boolean {
  if (message.flags?.['midi-qol']?.obscureRoll) return true;
  if (!message.flags?.['midi-qol'] || !message.author?.isGM) return false;
  const how = kind === 'attack' ? 'gmAttackDisplay' : kind === 'damage' ? 'gmDamageDisplay' : '';
  return !!how && (settings ? settings[how] ?? 'full' : 'unknown') !== 'full';
}

/**
 * The save of a monster against a card of Midi-QOL. In its own card Midi-QOL shows the number only with some settings: we do the same.
 * challenge is the setting of D&D 5e about who sees whether a roll succeeds.
 */
export function midiHidesSave(save: { byPlayer: boolean; against: { byPlayer: boolean } | null }, settings: any, challenge: string): boolean {
  if (save.byPlayer || !save.against) return false;
  if (!settings || !['all', 'allShow'].includes(settings.autoCheckSaves)) return true;
  return !(challenge === 'all' || (challenge === 'player' && save.against.byPlayer));
}
