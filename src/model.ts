/** The page OBS reads, and the rules that keep every piece in its place. No Foundry code here. */

export const PAGE = { width: 1920, height: 1080 } as const;
export const MIN_SIZE = 20;

export const KINDS = ['data', 'chat', 'turns', 'text'] as const;
export type BlockKind = (typeof KINDS)[number];

export interface BlockStyle {
  columns: number;
  labels: 'none' | 'before' | 'above';
  box: 'none' | 'light' | 'dark';
  align: 'left' | 'center' | 'right';
  font: string;
  size: number;
  color: string;
}

/** What the GM chose to share. A data block makes one piece for each chosen character. */
export interface Block {
  id: string;
  name: string;
  kind: BlockKind;
  /** Field ids, in the order they are shown. Data blocks only. */
  fields: string[];
  actors: string[];
  width: number;
  height: number;
  /** false: the piece keeps its values until the GM refreshes it. */
  live: boolean;
  text: string;
  messages: number;
  rollsOnly: boolean;
  style: BlockStyle;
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
export interface Layout { data: PageData; pieces: Piece[]; moved: string[]; unplaced: string[] }

const SIZES: Record<BlockKind, [number, number]> = { data: [320, 120], chat: [380, 700], turns: [300, 420], text: [400, 80] };

export const emptyPage = (): PageData => ({ version: 1, blocks: [], places: {}, refresh: 0 });

export function createBlock(kind: BlockKind, id: string, name: string): Block {
  const [width, height] = SIZES[kind];
  return {
    id, name, kind, width, height,
    fields: [], actors: [], live: true, text: '', messages: 5, rollsOnly: false,
    style: { columns: 1, labels: 'none', box: kind === 'chat' ? 'light' : 'none', align: 'left', font: 'Signika', size: 32, color: '#ffffff' },
  };
}

export const pieceKey = (blockId: string, actorId: string | null): string => (actorId ? `${blockId}:${actorId}` : blockId);

const owners = (block: Block): (string | null)[] => (block.kind === 'data' ? block.actors : [null]);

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
  const blockIds = new Set(source.blocks.map((b) => b.id));
  const kept: Record<string, Rect> = {};
  const reserved: Record<string, Rect> = {};
  const waiting: typeof wanted = [];
  const moved: string[] = [];

  for (const [key, rect] of Object.entries(source.places)) {
    if (!active.has(key) && blockIds.has(key.split(':')[0])) reserved[key] = rect;
  }
  // Pieces whose size did not change always win over the ones that grew.
  const sameSize = (w: (typeof wanted)[number]): boolean => {
    const old = source.places[w.key];
    return !!old && old.width === w.block.width && old.height === w.block.height;
  };
  for (const w of [...wanted.filter(sameSize), ...wanted.filter((x) => !sameSize(x))]) {
    const old = source.places[w.key];
    const rect = old && { x: old.x, y: old.y, width: w.block.width, height: w.block.height };
    if (rect && inside(rect) && ![...Object.values(kept), ...Object.values(reserved)].some((r) => overlaps(rect, r))) kept[w.key] = rect;
    else waiting.push(w);
  }

  const unplaced: string[] = [];
  for (const w of waiting) {
    const { width, height } = w.block;
    // The room of unticked characters is used only when nothing else is left.
    let spot = findSpot(width, height, [...Object.values(kept), ...Object.values(reserved)]);
    if (!spot) {
      spot = findSpot(width, height, Object.values(kept));
      if (spot) {
        const rect = { ...spot, width, height };
        for (const [key, r] of Object.entries(reserved)) if (overlaps(rect, r)) delete reserved[key];
      }
    }
    if (!spot) { unplaced.push(w.key); continue; }
    kept[w.key] = { ...spot, width, height };
    if (source.places[w.key]) moved.push(w.key);
  }

  const pieces = wanted.filter((w) => kept[w.key]).map((w) => ({ ...w, ...kept[w.key] }));
  return { data: { ...source, places: { ...reserved, ...kept } }, pieces, moved, unplaced };
}

/** The four numbers OBS asks for in Edit Transform. */
export const cropOf = (r: Rect): { left: number; top: number; right: number; bottom: number } => ({
  left: r.x, top: r.y, right: PAGE.width - r.x - r.width, bottom: PAGE.height - r.y - r.height,
});

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
const strings = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string' && s !== ''))] : []);
function whole(v: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(v));
  return v === null || v === '' || !Number.isFinite(n) ? fallback : Math.min(max, Math.max(min, n));
}

/** Accepts whatever was saved and returns usable data. */
export function cleanBlock(raw: unknown): Block | null {
  if (!isObject(raw) || typeof raw.id !== 'string' || !raw.id || raw.id.includes(':')) return null;
  const kind = oneOf(raw.kind, KINDS, 'data');
  const base = createBlock(kind, raw.id, typeof raw.name === 'string' ? raw.name : '');
  const s = isObject(raw.style) ? raw.style : {};
  return {
    ...base,
    fields: strings(raw.fields),
    actors: strings(raw.actors),
    width: whole(raw.width, MIN_SIZE, PAGE.width, base.width),
    height: whole(raw.height, MIN_SIZE, PAGE.height, base.height),
    live: raw.live !== false,
    text: typeof raw.text === 'string' ? raw.text : '',
    messages: whole(raw.messages, 1, 30, base.messages),
    rollsOnly: raw.rollsOnly === true,
    style: {
      columns: whole(s.columns, 1, 12, base.style.columns),
      labels: oneOf(s.labels, ['none', 'before', 'above'] as const, base.style.labels),
      box: oneOf(s.box, ['none', 'light', 'dark'] as const, base.style.box),
      align: oneOf(s.align, ['left', 'center', 'right'] as const, base.style.align),
      font: typeof s.font === 'string' && s.font ? s.font : base.style.font,
      size: whole(s.size, 8, 400, base.style.size),
      color: typeof s.color === 'string' && /^#[0-9a-f]{6}$/i.test(s.color) ? s.color : base.style.color,
    },
  };
}

export function cleanPage(raw: unknown): PageData {
  if (!isObject(raw)) return emptyPage();
  const blocks: Block[] = [];
  for (const entry of Array.isArray(raw.blocks) ? raw.blocks : []) {
    const block = cleanBlock(entry);
    if (block && !blocks.some((b) => b.id === block.id)) blocks.push(block);
  }
  const places: Record<string, Rect> = {};
  for (const [key, r] of Object.entries(isObject(raw.places) ? raw.places : {})) {
    if (!isObject(r) || ![r.x, r.y, r.width, r.height].every((n) => typeof n === 'number' && Number.isFinite(n))) continue;
    places[key] = { x: r.x as number, y: r.y as number, width: r.width as number, height: r.height as number };
  }
  return { version: 1, blocks, places, refresh: whole(raw.refresh, 0, Number.MAX_SAFE_INTEGER, 0) };
}
