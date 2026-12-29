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
  /** 0 to 1, drawn as a bar. */
  ratio?: number;
  image?: string;
}

export interface SystemAdapter {
  id: string;
  fields(): Field[];
  /** null: this character has nothing to show for the field, so it is left out. */
  read(actor: any, fieldId: string): Value | null;
}

export const PATH_PREFIX = 'path:';
export const t = (key: string): string => game.i18n.localize(`SHOWRUNNER.${key}`);
export const field = (id: string, group: string, key: string, short = ''): Field => ({ id, group: t(`Group.${group}`), label: t(`Field.${key}`), short: short || t(`Field.${key}`) });

export const number = (n: unknown): Value | null => (typeof n === 'number' && Number.isFinite(n) ? { text: String(n) } : null);
export const signed = (n: unknown): Value | null => (typeof n === 'number' && Number.isFinite(n) ? { text: n < 0 ? String(n) : `+${n}` } : null);
export const word = (s: unknown): Value | null => (typeof s === 'string' && s.trim() ? { text: s } : null);
export const image = (s: unknown): Value | null => (typeof s === 'string' && s ? { image: s } : null);
export const bar = (value: unknown, max: unknown): Value | null =>
  typeof value === 'number' && typeof max === 'number' && max > 0 ? { ratio: Math.min(1, Math.max(0, value / max)) } : null;

/** Fields every system has, plus any data path typed by the GM. */
export const commonFields = (): Field[] => [
  field('name', 'Identity', 'Name'),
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
