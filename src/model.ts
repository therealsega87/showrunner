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
const letters = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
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
