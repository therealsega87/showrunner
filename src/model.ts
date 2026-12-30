/** The page OBS reads, and the rules that keep every piece in its place. No Foundry code here. */
import { cleanShow, ROLLS, USUAL, type ShowKind } from './chat-kinds.js';

export const PAGE = { width: 1920, height: 1080 } as const;
export const MIN_SIZE = 20;

export const KINDS = ['data', 'card', 'chat', 'turns', 'text'] as const;
export type BlockKind = (typeof KINDS)[number];

export const CHOICES = {
  labels: ['none', 'before', 'above'],
  box: ['none', 'light', 'dark', 'custom'],
  align: ['left', 'center', 'right'],
  shadow: ['none', 'soft', 'outline'],
  fit: ['cover', 'contain'],
  focus: ['top', 'center', 'bottom'],
  cardSides: ['all', 'horizontal', 'left', 'bottom'],
  totalAlign: ['left', 'center', 'right'],
  shape: ['bar', 'vertical', 'ring'],
  finish: ['flat', 'glossy', 'fade'],
  fillFrom: ['left', 'right'],
  barText: ['none', 'value', 'full', 'percent'],
  barTextAlign: ['left', 'center', 'right'],
  temp: ['above', 'over', 'none'],
  when: ['always', 'turn', 'other', 'down'],
} as const;

export interface BlockStyle {
  columns: number;
  labels: (typeof CHOICES.labels)[number];
  box: (typeof CHOICES.box)[number];
  align: (typeof CHOICES.align)[number];
  font: string;
  size: number;
  color: string;
  shadow: (typeof CHOICES.shadow)[number];
  fit: (typeof CHOICES.fit)[number];
  /** The part of a picture that stays, or where a smaller one rests. */
  focus: (typeof CHOICES.focus)[number];
  weight: number;
  /** Percent of the font size. */
  labelSize: number;
  /** The box around text, bars and pictures. The fill color is used by the "custom" box only. */
  fill: string;
  opacity: number;
  border: number;
  borderColor: string;
  radius: number;
  shape: (typeof CHOICES.shape)[number];
  finish: (typeof CHOICES.finish)[number];
  notches: boolean;
  segments: number;
  /** A notch is full or empty. When off, the last one can be full in part. */
  wholeNotches: boolean;
  fillFrom: (typeof CHOICES.fillFrom)[number];
  /** Pixels. 0: it follows the text size, or fills its element on a card. */
  barSize: number;
  /** Room between the bar and its border. */
  barInset: number;
  barHigh: string;
  barMiddle: string;
  barLow: string;
  /** Percent of the hit points at which the color changes. 0: never. */
  middleAt: number;
  lowAt: number;
  barBack: string;
  barBackOpacity: number;
  temp: (typeof CHOICES.temp)[number];
  tempColor: string;
  barText: (typeof CHOICES.barText)[number];
  barTextAlign: (typeof CHOICES.barTextAlign)[number];
  /** What was just lost, and what was just healed, stay marked for a moment. */
  trail: boolean;
  trailColor: string;
  heal: boolean;
  healColor: string;
  /** Slow, under lowAt. */
  pulse: boolean;
  /** Turn order only: the row of who is acting. */
  turnFill: string;
  turnColor: string;
  turnGap: number;
  /** A bar above and below the whole turn order. */
  turnEdge: number;
  turnEdgeColor: string;
}

/** Every part of Foundry's own chat card. Used only when "custom" is on. */
export interface ChatStyle {
  custom: boolean;
  /** With "custom": the rolls are written by us, line by line, and Foundry's card is not used at all. */
  lines: boolean;
  gap: number;
  cardSides: (typeof CHOICES.cardSides)[number];
  cardColor: string; cardOpacity: number; cardBorder: number; cardBorderColor: string; cardRadius: number; cardPadding: number;
  accent: number; accentColor: string;
  nameFont: string; nameSize: number; nameColor: string;
  titleFont: string; titleSize: number; titleColor: string;
  textFont: string; textSize: number; textColor: string;
  rollColor: string; rollOpacity: number; rollBorder: number; rollBorderColor: string; rollRadius: number;
  totalFont: string; totalSize: number; totalColor: string; totalAlign: (typeof CHOICES.totalAlign)[number];
  dieColor: string; dieText: string; criticalColor: string; fumbleColor: string;
  formula: boolean; portrait: boolean; time: boolean; die: boolean; tags: boolean; buttons: boolean;
}

export const LINE_PARTS = ['name', 'source', 'kind', 'formula', 'total', 'message'] as const;
/** One line of a roll written by us: who, what caused it, the kind of roll, the formula and the result. */
export interface ChatLine {
  part: (typeof LINE_PARTS)[number];
  on: boolean;
  /** On the same row as the line before. */
  beside: boolean;
  font: string;
  size: number;
  weight: number;
  color: string;
  align: (typeof CHOICES.align)[number];
  caps: boolean;
}
/** Every kind of roll that can have a name of the GM's own. */
export const WORDS = [...ROLLS, 'healing'] as const;

/** An element of a card: a stat, a fixed text or a plain box, wherever the GM puts it. Later ones are drawn on top. */
export interface Item extends Rect {
  id: string;
  field: string;
  /** What a fixed text says, or another label for a stat. */
  text: string;
  style: BlockStyle;
  /** Always, only while the character is acting, only while it is not, or only at 0 hit points. */
  when: (typeof CHOICES.when)[number];
  /** Pictures chosen by the GM. */
  image: string;
  /** More than 1: the picture is a strip as wide as this many cards, and each character shows its own part. */
  slices: number;
}
export const FIXED_TEXT = 'fixed:text';
export const FIXED_IMAGE = 'fixed:image';
export const FIXED_BOX = 'fixed:box';

/** Where one character wants an element that is somewhere else for the others. */
export interface Exception extends Rect { hidden: boolean }

/** What the GM chose to share. A data block makes one piece for each chosen character. */
export interface Block {
  id: string;
  name: string;
  kind: BlockKind;
  /** Made up for a new world: seen in the editor only, never on stream. */
  sample: boolean;
  /** Field ids, in the order they are shown. Data blocks only. */
  fields: string[];
  actors: string[];
  width: number;
  height: number;
  /** false: the piece keeps its values until the GM refreshes it. */
  live: boolean;
  text: string;
  messages: number;
  /** Chat only: which messages are shown. */
  show: ShowKind[];
  style: BlockStyle;
  chat: ChatStyle;
  /** Chat only: in the order they are written. Empty until the GM chooses them. */
  lines: ChatLine[];
  /** Chat only: what to call each kind of roll. An empty one keeps ours. */
  words: Record<string, string>;
  /** Chat only: the attack and its damage in one box, or in two. */
  together: boolean;
  /** Chat only: seconds before a message leaves the stream. 0: never. */
  fade: number;
  /** Cards only. */
  items: Item[];
  /** Cards only: character id, then element id. */
  exceptions: Record<string, Record<string, Exception>>;
  /** Cards only: which part of a strip belongs to each character, from 1. Without a number they follow their order. */
  slots: Record<string, number>;
  /** Cards only: how gray and how dark a character at 0 hit points becomes, in percent. */
  downGray: number;
  downDark: number;
}

export interface Point { x: number; y: number }
export interface Rect extends Point { width: number; height: number }

export interface PageData {
  version: 1;
  blocks: Block[];
  /** Piece key to position. Kept when a character is unticked, so ticking it again restores the same spot. */
  places: Record<string, Rect>;
  /** Raised to update the pieces that are not live. */
  refresh: number;
}

export interface Piece extends Rect { key: string; block: Block; actorId: string | null }
export interface Layout {
  data: PageData;
  pieces: Piece[];
  moved: string[];
  /** Same spot, new size: the crop in OBS needs its new numbers. */
  resized: string[];
  /** Placed where a removed piece used to be, because the page had no other room: an old crop may show them. */
  reused: string[];
  unplaced: string[];
}

const SIZES: Record<BlockKind, [number, number]> = { data: [320, 120], card: [240, 240], chat: [380, 700], turns: [300, 420], text: [400, 80] };

export const emptyPage = (): PageData => ({ version: 1, blocks: [], places: {}, refresh: 0 });

export const createStyle = (): BlockStyle => ({
  columns: 1, labels: 'none', box: 'none', align: 'left', font: 'Signika', size: 32, color: '#ffffff', shadow: 'none', fit: 'cover', focus: 'top', weight: 700, labelSize: 60,
  fill: '#15131a', opacity: 100, border: 0, borderColor: '#c9a227', radius: 0,
  shape: 'bar', finish: 'flat', notches: false, segments: 10, wholeNotches: true, fillFrom: 'left', barSize: 0, barInset: 0,
  barHigh: '#4fae5b', barMiddle: '#e8a22e', barLow: '#d8453b', middleAt: 50, lowAt: 25, barBack: '#000000', barBackOpacity: 60,
  temp: 'above', tempColor: '#8fd0ff', barText: 'none', barTextAlign: 'center', trail: true, trailColor: '#ffffff', heal: true, healColor: '#b6f2bd', pulse: false,
  turnFill: '#a4501f', turnColor: '#ffffff', turnGap: 4, turnEdge: 0, turnEdgeColor: '#2b0f1c',
});

/** Bars to start from. Only what is about the bar changes: place, font and size stay. */
const PLAIN: Partial<BlockStyle> = {
  shape: 'bar', finish: 'flat', notches: false, barInset: 0, border: 0, radius: 6, box: 'none',
  barHigh: '#4fae5b', barMiddle: '#e8a22e', barLow: '#d8453b', barBack: '#15121a', barBackOpacity: 85,
};
export const BAR_LOOKS: Record<string, Partial<BlockStyle>> = {
  clean: PLAIN,
  glossy: { ...PLAIN, finish: 'glossy' },
  notches: { ...PLAIN, notches: true, segments: 10, radius: 4 },
  ghost: { ...PLAIN, barHigh: '#f0e6d2', barMiddle: '#f0e6d2', barLow: '#f0e6d2', barBackOpacity: 0, barInset: 3, border: 2, borderColor: '#f0e6d2', radius: 99 },
};

const LIGHT: ChatStyle = {
  custom: false, lines: false, gap: 6, cardSides: 'all',
  cardColor: '#ece8de', cardOpacity: 100, cardBorder: 0, cardBorderColor: '#8a7f6a', cardRadius: 6, cardPadding: 8, accent: 0, accentColor: '#7a1f1f',
  nameFont: 'Signika', nameSize: 18, nameColor: '#191813', titleFont: 'Signika', titleSize: 14, titleColor: '#4b4a44', textFont: 'Signika', textSize: 14, textColor: '#191813',
  rollColor: '#000000', rollOpacity: 8, rollBorder: 1, rollBorderColor: '#9f9a8c', rollRadius: 4, totalFont: 'Signika', totalSize: 22, totalColor: '#191813', totalAlign: 'center',
  dieColor: '#8d887b', dieText: '#ffffff', criticalColor: '#1d7a2f', fumbleColor: '#b3261e',
  formula: true, portrait: false, time: true, die: true, tags: true, buttons: false,
};
/** Starting points for the chat. The GM changes any part afterwards. */
export const CHAT_LOOKS: Record<string, ChatStyle> = {
  parchment: { ...LIGHT, custom: true },
  midnight: {
    ...LIGHT, custom: true, cardColor: '#15131a', cardOpacity: 92, cardBorder: 1, cardBorderColor: '#3d3850', accent: 4, accentColor: '#c9a227',
    nameColor: '#f4e9cf', titleColor: '#b8b0a0', textColor: '#e6e0d4', rollColor: '#ffffff', rollOpacity: 7, rollBorderColor: '#4a4460',
    totalColor: '#ffffff', dieColor: '#4a4460', criticalColor: '#6fdc7f', fumbleColor: '#ff6b5e', portrait: true, time: false, tags: false,
  },
  glass: {
    ...LIGHT, custom: true, cardColor: '#000000', cardOpacity: 45, cardRadius: 12, nameColor: '#ffffff', titleColor: '#dddddd', textColor: '#ffffff',
    rollColor: '#ffffff', rollOpacity: 12, rollBorder: 0, rollRadius: 8, totalSize: 28, totalColor: '#ffffff', dieColor: '#666666',
    criticalColor: '#8bf59a', fumbleColor: '#ff8a80', portrait: true, time: false, tags: false,
  },
};

/** The lines to start from, with the fonts and the colors the chat already has. */
export function linesFrom(chat: ChatStyle): ChatLine[] {
  const name = { font: chat.nameFont, size: chat.nameSize, color: chat.nameColor };
  const title = { font: chat.titleFont, size: chat.titleSize, color: chat.titleColor };
  const text = { font: chat.textFont, size: chat.textSize, color: chat.textColor };
  const line = (part: ChatLine['part'], style: object, more: Partial<ChatLine> = {}): ChatLine =>
    ({ part, on: true, beside: false, font: 'Signika', size: 16, weight: 400, color: '#191813', align: 'left', caps: false, ...style, ...more });
  return [
    line('name', name, { weight: 700 }), line('source', title, { weight: 600 }), line('kind', title), line('formula', text, { beside: true, align: 'center' }),
    line('total', { font: chat.totalFont, size: chat.totalSize, color: chat.totalColor }, { beside: true, weight: 700, align: 'right' }), line('message', text),
  ];
}
export const linesOf = (block: Block): ChatLine[] => (block.lines.length ? block.lines : linesFrom(block.chat));

export function createBlock(kind: BlockKind, id: string, name: string): Block {
  const [width, height] = SIZES[kind];
  return {
    id, name, kind, width, height, sample: false,
    fields: [], actors: [], live: true, text: '', messages: 5, show: [...USUAL],
    style: { ...createStyle(), box: kind === 'chat' ? 'light' : 'none', weight: kind === 'text' || kind === 'turns' ? 400 : 700 },
    chat: { ...LIGHT }, lines: [], words: {}, together: true, fade: 30, items: [], exceptions: {}, slots: {}, downGray: 100, downDark: 25,
  };
}

export const pieceKey = (blockId: string, actorId: string | null): string => (actorId ? `${blockId}:${actorId}` : blockId);

/** The block a piece belongs to. */
export const blockOf = (key: string): string => key.split(':')[0];

const owners = (block: Block): (string | null)[] => (block.kind === 'data' || block.kind === 'card' ? block.actors : [null]);

export const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const inside = (r: Rect): boolean => r.x >= 0 && r.y >= 0 && r.x + r.width <= PAGE.width && r.y + r.height <= PAGE.height;

/** First free spot, top to bottom then left to right, or null when the page is full. */
export function findSpot(width: number, height: number, taken: Rect[]): Point | null {
  const xs = [0, ...taken.map((r) => r.x + r.width)].sort((a, b) => a - b);
  const ys = [0, ...taken.map((r) => r.y + r.height)].sort((a, b) => a - b);
  for (const y of ys) {
    for (const x of xs) {
      const spot = { x, y, width, height };
      if (inside(spot) && !taken.some((r) => overlaps(spot, r))) return { x, y };
    }
  }
  return null;
}

/**
 * Gives every piece a place without disturbing the others: crops already made in OBS must stay valid.
 * A piece only moves when its own new size no longer fits where it was.
 */
export function arrange(source: PageData): Layout {
  const wanted = source.blocks.flatMap((block) => owners(block).map((actorId) => ({ key: pieceKey(block.id, actorId), block, actorId })));
  const active = new Set(wanted.map((w) => w.key));
  const kept: Record<string, Rect> = {};
  const reserved: Record<string, Rect> = {};
  const waiting: typeof wanted = [];
  const moved: string[] = [];
  const resized: string[] = [];
  const reused: string[] = [];

  // Deleted blocks keep their room too: their crops may still be in OBS and must not show something else.
  for (const [key, rect] of Object.entries(source.places)) {
    if (!active.has(key)) reserved[key] = rect;
  }
  // Pieces whose size did not change always win over the ones that grew.
  const sameSize = (w: (typeof wanted)[number]): boolean => {
    const old = source.places[w.key];
    return !!old && old.width === w.block.width && old.height === w.block.height;
  };
  for (const w of [...wanted.filter(sameSize), ...wanted.filter((x) => !sameSize(x))]) {
    const old = source.places[w.key];
    const rect = old && { x: old.x, y: old.y, width: w.block.width, height: w.block.height };
    if (rect && inside(rect) && ![...Object.values(kept), ...Object.values(reserved)].some((r) => overlaps(rect, r))) {
      kept[w.key] = rect;
      if (!sameSize(w)) resized.push(w.key);
    } else waiting.push(w);
  }

  const unplaced: string[] = [];
  for (const w of waiting) {
    const { width, height } = w.block;
    // The room of removed pieces is used only when nothing else is left.
    let spot = findSpot(width, height, [...Object.values(kept), ...Object.values(reserved)]);
    if (!spot) {
      spot = findSpot(width, height, Object.values(kept));
      if (spot) {
        const rect = { ...spot, width, height };
        for (const [key, r] of Object.entries(reserved)) if (overlaps(rect, r)) delete reserved[key];
        reused.push(w.key);
      }
    }
    if (!spot) { unplaced.push(w.key); continue; }
    kept[w.key] = { ...spot, width, height };
    if (source.places[w.key]) moved.push(w.key);
  }

  const pieces = wanted.filter((w) => kept[w.key]).map((w) => ({ ...w, ...kept[w.key] }));
  return { data: { ...source, places: { ...reserved, ...kept } }, pieces, moved, resized, reused, unplaced };
}

/** Adds a block. A tall one (chat, turns) gets shorter when the page has no room for its usual height. */
export function addBlock(data: PageData, block: Block): PageData {
  const fits = (b: Block): boolean => {
    const { unplaced, reused } = arrange({ ...data, blocks: [...data.blocks, b] });
    return ![...unplaced, ...reused].some((key) => key.split(':')[0] === b.id);
  };
  let added = block;
  for (let height = block.height; height >= 200; height -= 50) {
    if (fits({ ...block, height })) { added = { ...block, height }; break; }
  }
  return { ...data, blocks: [...data.blocks, added] };
}

/** Places kept for pieces that are no longer on the page. */
export function unusedPlaces(data: PageData): string[] {
  const active = new Set(data.blocks.flatMap((block) => owners(block).map((actorId) => pieceKey(block.id, actorId))));
  return Object.keys(data.places).filter((key) => !active.has(key));
}

/** Gives those places back. Only the GM knows that their crops are gone from OBS. */
export function freePlaces(data: PageData): PageData {
  const unused = new Set(unusedPlaces(data));
  return { ...data, places: Object.fromEntries(Object.entries(data.places).filter(([key]) => !unused.has(key))) };
}

/** The four numbers OBS asks for in Edit Transform. */
export const cropOf = (r: Rect): { left: number; top: number; right: number; bottom: number } => ({
  left: r.x, top: r.y, right: PAGE.width - r.x - r.width, bottom: PAGE.height - r.y - r.height,
});

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
export const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
const strings = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string' && s !== ''))] : []);
export function whole(v: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(v));
  return v === null || v === '' || !Number.isFinite(n) ? fallback : Math.min(max, Math.max(min, n));
}

const HEX = /^#[0-9a-f]{6}$/i;
/** Keeps the saved values that are of the right kind. Limits are for the numbers. */
function cleanValues<T extends object>(raw: unknown, base: T, limits: Record<string, readonly [number, number]>): T {
  const v = isObject(raw) ? raw : {};
  return Object.fromEntries(Object.entries(base).map(([key, old]) => {
    const value = v[key];
    const list = (CHOICES as Record<string, readonly string[]>)[key];
    if (typeof old === 'number') return [key, whole(value, ...(limits[key] ?? [0, 100]), old)];
    if (typeof old === 'boolean') return [key, typeof value === 'boolean' ? value : old];
    if (list) return [key, oneOf(value, list, old)];
    if (typeof value !== 'string' || !value) return [key, old];
    return [key, HEX.test(old) && !HEX.test(value) ? old : value];
  })) as T;
}
const STYLE_LIMITS = { columns: [1, 12], size: [8, 400], border: [0, 40], radius: [0, 1000], barSize: [0, 400], barInset: [0, 40], segments: [2, 50], turnGap: [0, 100], turnEdge: [0, 100], weight: [100, 900], labelSize: [20, 200] } as const;
const CHAT_LIMITS = { cardBorder: [0, 20], cardPadding: [0, 60], accent: [0, 40], nameSize: [6, 100], titleSize: [6, 100], textSize: [6, 100], totalSize: [6, 200], rollBorder: [0, 20] } as const;

/** Before 0.7.0 one choice said both the shape of a bar and its finish, and the numbers were only on or off. */
const OLD_BARS: Record<string, Partial<BlockStyle>> = { solid: {}, gradient: { finish: 'glossy' }, segments: { notches: true }, vertical: { shape: 'vertical' }, ring: { shape: 'ring' } };

/** Before 0.5.0 a light or dark box always had round corners, and before 0.6.0 the acting row used the color of the others. */
export function cleanStyle(raw: unknown, base = createStyle()): BlockStyle {
  const v = isObject(raw) ? raw : {};
  const old = { ...base };
  if (v.box === 'light' || v.box === 'dark') old.radius = 4;
  if (typeof v.color === 'string' && HEX.test(v.color)) old.turnColor = v.color;
  if (typeof v.bar === 'string' && Object.hasOwn(OLD_BARS, v.bar)) Object.assign(old, OLD_BARS[v.bar]);
  if (typeof v.numbers === 'boolean') old.barText = v.numbers ? 'full' : 'none';
  return cleanValues(raw, old, STYLE_LIMITS);
}
const LINE_LIMITS = { size: [6, 200], weight: [100, 900] } as const;
/** Each part once. One that is missing goes last, so that a new version can add some. */
function cleanLines(raw: unknown, chat: ChatStyle): ChatLine[] {
  if (!Array.isArray(raw) || !raw.length) return [];
  const base = linesFrom(chat);
  const lines: ChatLine[] = [];
  for (const one of raw) {
    const start = base.find((l) => isObject(one) && l.part === one.part);
    if (start && !lines.some((l) => l.part === start.part)) lines.push({ ...cleanValues(one, start, LINE_LIMITS), part: start.part });
  }
  return [...lines, ...base.filter((l) => !lines.some((x) => x.part === l.part))];
}
const cleanWords = (raw: unknown): Record<string, string> =>
  Object.fromEntries(WORDS.map((kind) => [kind, isObject(raw) && typeof raw[kind] === 'string' ? (raw[kind] as string).trim().slice(0, 60) : '']).filter(([, word]) => word));

export const cleanChat = (raw: unknown): ChatStyle => cleanValues(raw, LIGHT, CHAT_LIMITS);

/** Elements can be tiny, and may stick out, but some of them always stays on the card. */
export function cleanRect(raw: unknown, width: number, height: number): Rect {
  const r = isObject(raw) ? raw : {};
  const w = whole(r.width, 4, PAGE.width, 100), h = whole(r.height, 4, PAGE.height, 40);
  return { x: whole(r.x, 4 - w, width - 4, 0), y: whole(r.y, 4 - h, height - 4, 0), width: w, height: h };
}

function cleanItems(raw: unknown, width: number, height: number): Item[] {
  const items: Item[] = [];
  for (const i of Array.isArray(raw) ? raw : []) {
    if (!isObject(i) || typeof i.id !== 'string' || !i.id || typeof i.field !== 'string' || !i.field || items.some((x) => x.id === i.id)) continue;
    items.push({ id: i.id, field: i.field, text: typeof i.text === 'string' ? i.text : '', style: cleanStyle(i.style),
      when: oneOf(i.when, CHOICES.when, 'always'), image: typeof i.image === 'string' ? i.image : '', slices: whole(i.slices, 1, 20, 1), ...cleanRect(i, width, height) });
  }
  return items;
}

function cleanExceptions(raw: unknown, items: Item[], width: number, height: number): Block['exceptions'] {
  const all: Block['exceptions'] = {};
  for (const [actorId, places] of Object.entries(isObject(raw) ? raw : {})) {
    const own = Object.fromEntries(Object.entries(isObject(places) ? places : {})
      .filter(([id, e]) => isObject(e) && items.some((i) => i.id === id))
      .map(([id, e]) => [id, { ...cleanRect(e, width, height), hidden: (e as any).hidden === true }]));
    if (Object.keys(own).length) all[actorId] = own;
  }
  return all;
}

/** The part of a strip that belongs to a character, from 0. */
export const slotOf = (block: Block, actorId: string | null): number => (block.slots[actorId ?? ''] ?? Math.max(0, block.actors.indexOf(actorId ?? '')) + 1) - 1;

/** The elements of a card as one character shows them. */
export function itemsFor(block: Block, actorId: string | null): Item[] {
  const own = block.exceptions[actorId ?? ''] ?? {};
  return block.items.filter((i) => !own[i.id]?.hidden).map((i) => {
    if (!own[i.id]) return i;
    const { x, y, width, height } = own[i.id];
    return { ...i, x, y, width, height };
  });
}

export interface Snapped { rect: Rect; guides: { axis: 'x' | 'y'; at: number }[] }
/**
 * Brings a dragged element to the grid, or to the edges and centers of the card and of the others, which win when close.
 * edges says what moves: all of it, or only the sides being pulled.
 */
export function snap(rect: Rect, others: Rect[], card: { width: number; height: number }, grid: number, near: number, edges = 'move'): Snapped {
  const guides: Snapped['guides'] = [];
  const axis = (name: 'x' | 'y', start: number, size: number, total: number, low: boolean, high: boolean): [number, number] => {
    const lines = [0, total / 2, total, ...others.flatMap((o) => (name === 'x' ? [o.x, o.x + o.width / 2, o.x + o.width] : [o.y, o.y + o.height / 2, o.y + o.height]))];
    const moving = low === high ? (low ? [0, size / 2, size] : []) : [low ? 0 : size];
    let best: { shift: number; at: number } | null = null;
    for (const part of moving) for (const at of lines) {
      const shift = at - (start + part);
      if (Math.abs(shift) <= near && (!best || Math.abs(shift) < Math.abs(best.shift))) best = { shift, at };
    }
    if (best) guides.push({ axis: name, at: best.at });
    const point = low ? start : start + size;
    const shift = !moving.length ? 0 : best ? best.shift : grid > 1 ? Math.round(point / grid) * grid - point : 0;
    if (low && high) return [Math.round(start + shift), size];
    if (low) return [Math.round(start + shift), Math.max(4, Math.round(size - shift))];
    return [start, Math.max(4, Math.round(size + shift))];
  };
  const all = edges === 'move';
  const [x, width] = axis('x', rect.x, rect.width, card.width, all || edges.includes('w'), all || edges.includes('e'));
  const [y, height] = axis('y', rect.y, rect.height, card.height, all || edges.includes('n'), all || edges.includes('s'));
  return { rect: { x, y, width, height }, guides };
}

/** What OBS does not know yet. Colors, fonts and stats travel by themselves: only places and sizes need a new send. */
export function unsent(pieces: (Rect & { key: string })[], sent: Record<string, Rect>): number {
  const changed = pieces.filter((p) => { const s = sent[p.key]; return !s || s.x !== p.x || s.y !== p.y || s.width !== p.width || s.height !== p.height; });
  return changed.length + Object.keys(sent).filter((key) => !pieces.some((p) => p.key === key)).length;
}

/** Accepts whatever was saved and returns usable data. */
export function cleanBlock(raw: unknown): Block | null {
  if (!isObject(raw) || typeof raw.id !== 'string' || !raw.id || raw.id.includes(':')) return null;
  const kind = oneOf(raw.kind, KINDS, 'data');
  const base = createBlock(kind, raw.id, typeof raw.name === 'string' ? raw.name : '');
  const width = whole(raw.width, MIN_SIZE, PAGE.width, base.width);
  const height = whole(raw.height, MIN_SIZE, PAGE.height, base.height);
  const items = cleanItems(raw.items, width, height);
  return {
    ...base, sample: raw.sample === true,
    fields: strings(raw.fields),
    actors: strings(raw.actors),
    width, height, items,
    exceptions: cleanExceptions(raw.exceptions, items, width, height),
    slots: Object.fromEntries(Object.entries(isObject(raw.slots) ? raw.slots : {}).filter(([, n]) => typeof n === 'number').map(([id, n]) => [id, whole(n, 1, 20, 1)])),
    downGray: whole(raw.downGray, 0, 100, base.downGray),
    downDark: whole(raw.downDark, 0, 90, base.downDark),
    live: raw.live !== false,
    text: typeof raw.text === 'string' ? raw.text : '',
    messages: whole(raw.messages, 1, 30, base.messages),
    show: cleanShow(raw.show, raw.rollsOnly),
    style: cleanStyle(raw.style, base.style),
    chat: cleanChat(raw.chat),
    lines: cleanLines(raw.lines, cleanChat(raw.chat)),
    words: cleanWords(raw.words),
    together: raw.together !== false,
    // An overlay made before 0.8.0 keeps its messages until the GM asks otherwise.
    fade: whole(raw.fade, 0, 600, 0),
  };
}

export function cleanPlaces(raw: unknown): Record<string, Rect> {
  const places: Record<string, Rect> = {};
  for (const [key, r] of Object.entries(isObject(raw) ? raw : {})) {
    if (!isObject(r) || ![r.x, r.y, r.width, r.height].every((n) => typeof n === 'number' && Number.isFinite(n))) continue;
    places[key] = { x: r.x as number, y: r.y as number, width: r.width as number, height: r.height as number };
  }
  return places;
}

export function cleanPage(raw: unknown): PageData {
  if (!isObject(raw)) return emptyPage();
  const blocks: Block[] = [];
  for (const entry of Array.isArray(raw.blocks) ? raw.blocks : []) {
    const block = cleanBlock(entry);
    if (block && !blocks.some((b) => b.id === block.id)) blocks.push(block);
  }
  return { version: 1, blocks, places: cleanPlaces(raw.places), refresh: whole(raw.refresh, 0, Number.MAX_SAFE_INTEGER, 0) };
}

/** Every piece as "x,y,width,height;...", the list the OBS script turns into crops. */
export const cropList = (pieces: Rect[]): string => pieces.map((p) => [p.x, p.y, p.width, p.height].join(',')).join(';');

export const cleanFolder = (raw: unknown): string => (typeof raw === 'string' ? raw.trim().replace(/^\/+|\/+$/g, '') : '');

const IMAGES = ['webp', 'png', 'jpg', 'jpeg', 'avif', 'gif', 'svg'];
export const letters = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const decode = (s: string): string => { try { return decodeURIComponent(s); } catch { return s; } };

/**
 * Finds "name_obs" for each character among the files of a folder. Case, accents, spaces and the kind of image
 * do not matter. The first name is enough when no other character shares it.
 */
export function matchAvatars(actors: { id: string; name: string }[], files: string[]): Record<string, string> {
  const images = new Map<string, { path: string; rank: number }>();
  for (const path of files) {
    const match = /^(.+)\.([a-z]+)$/i.exec(decode(path.split('/').pop() ?? ''));
    const rank = IMAGES.indexOf(match?.[2].toLowerCase() ?? '');
    if (!match || rank < 0) continue;
    const key = letters(match[1]);
    const old = images.get(key);
    if (!old || rank < old.rank) images.set(key, { path, rank });
  }
  const first = (name: string): string => letters(name.trim().split(/\s+/)[0] ?? '');
  const found: Record<string, string> = {};
  for (const { id, name } of actors) {
    const alone = first(name) && actors.filter((a) => first(a.name) === first(name)).length === 1;
    const image = (letters(name) && images.get(`${letters(name)}obs`)) || (alone && images.get(`${first(name)}obs`));
    if (image) found[id] = image.path;
  }
  return found;
}

export function cleanAvatars(raw: unknown): Record<string, string> {
  return Object.fromEntries(Object.entries(isObject(raw) ? raw : {}).filter((e): e is [string, string] => typeof e[1] === 'string' && !!e[1]));
}

/** Where the images the GM shows to the players appear on the observer's page. Pixels of a 1920x1080 page. */
export interface SharedImages extends Rect {
  on: boolean;
  caption: boolean;
  /** 0: it stays until it is hidden. */
  seconds: number;
  /** Closing the GM's own window hides it from the stream. */
  withWindow: boolean;
}

export function cleanImages(raw: unknown): SharedImages {
  const v = isObject(raw) ? raw : {};
  const width = whole(v.width, 50, PAGE.width, 1000);
  const height = whole(v.height, 50, PAGE.height, 800);
  return {
    on: v.on !== false, caption: v.caption === true, withWindow: v.withWindow !== false, seconds: whole(v.seconds, 0, 600, 0), width, height,
    x: whole(v.x, 0, PAGE.width - width, Math.round((PAGE.width - width) / 2)),
    y: whole(v.y, 0, PAGE.height - height, Math.round((PAGE.height - height) / 2)),
  };
}
