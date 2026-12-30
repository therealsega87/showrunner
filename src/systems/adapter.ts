/** What a game system can offer. Blocks store field ids ("hp"), never system paths. */

export interface Field {
  id: string;
  group: string;
  label: string;
  /** Short label shown inside the piece. */
  short: string;
}

export interface Value {
  text?: string;
  /** 0 to 1, drawn as a bar. The text is what the bar writes on itself, when asked. */
  ratio?: number;
  now?: number;
  max?: number;
  /** Temporary points, as a part of the same maximum. */
  temp?: number;
  tempText?: string;
  image?: string;
}

export interface SystemAdapter {
  id: string;
  fields(): Field[];
  /** null: this character has nothing to show for the field, so it is left out. */
  read(actor: any, fieldId: string): Value | null;
  /** At 0 hit points, or whatever the system calls out of action. */
  down(actor: any): boolean;
  /** What a check or a save is about, such as "Perception", when the message knows. */
  rolled?(message: any): string;
}

export const PATH_PREFIX = 'path:';
export const t = (key: string): string => game.i18n.localize(`SHOWRUNNER.${key}`);
export const field = (id: string, group: string, key: string, short = ''): Field => ({ id, group: t(`Group.${group}`), label: t(`Field.${key}`), short: short || t(`Field.${key}`) });

export const number = (n: unknown): Value | null => (typeof n === 'number' && Number.isFinite(n) ? { text: String(n) } : null);
export const signed = (n: unknown): Value | null => (typeof n === 'number' && Number.isFinite(n) ? { text: n < 0 ? String(n) : `+${n}` } : null);
export const word = (s: unknown): Value | null => (typeof s === 'string' && s.trim() ? { text: s } : null);
export const image = (s: unknown): Value | null => (typeof s === 'string' && s ? { image: s } : null);

/** While the GM tries the bars, every character shows these hit points instead of its own. Nothing is saved on the sheets. */
export const rehearsal: { now: { ratio: number; temp: number; turn: number } | null } = { now: null };
export function pretend(value: unknown, max: unknown, temp: unknown = 0): { value: unknown; temp: number } {
  const real = typeof temp === 'number' && temp > 0 ? temp : 0;
  if (!rehearsal.now || typeof max !== 'number') return { value, temp: real };
  return { value: Math.round(max * rehearsal.now.ratio), temp: Math.round(max * rehearsal.now.temp) };
}

export function bar(value: unknown, max: unknown, temp = 0): Value | null {
  if (typeof value !== 'number' || typeof max !== 'number' || max <= 0) return null;
  const part = (n: number): number => Math.min(1, Math.max(0, n / max));
  return { ratio: part(value), now: value, max, temp: part(temp), text: `${value}/${max}`, tempText: temp > 0 ? `+${temp}` : '' };
}

/** Marked as defeated on the map: the same in every system. */
export const defeated = (actor: any): boolean => !!actor.statuses?.has(CONFIG.specialStatusEffects?.DEFEATED ?? 'dead');

/** Fields every system has, plus any data path typed by the GM. */
export const commonFields = (): Field[] => [
  field('name', 'Identity', 'Name'),
  field('tokenName', 'Identity', 'TokenName'),
  field('avatar', 'Identity', 'Avatar'),
  field('portrait', 'Identity', 'Portrait'),
  field('token', 'Identity', 'Token'),
  field('player', 'Identity', 'Player'),
  field('conditions', 'State', 'Conditions'),
];

export function readCommon(actor: any, id: string): Value | null {
  if (id.startsWith(PATH_PREFIX)) {
    const value = foundry.utils.getProperty(actor, id.slice(PATH_PREFIX.length).trim());
    return typeof value === 'number' ? number(value) : word(value);
  }
  switch (id) {
    case 'name': return word(actor.name);
    case 'tokenName': return word(actor.prototypeToken?.name) ?? word(actor.name);
    // The custom image, when there is one, is added while drawing.
    case 'avatar':
    case 'portrait': return image(actor.img);
    case 'token': return image(actor.prototypeToken?.texture?.src);
    case 'player': return word(game.users.find((u: any) => u.character?.id === actor.id)?.name);
    case 'conditions': return word(
      [...(actor.statuses ?? [])].map((s: string) => CONFIG.statusEffects.find((e: any) => e.id === s)?.name).filter(Boolean).map((n: string) => game.i18n.localize(n)).join(', '),
    );
    default: return null;
  }
}
