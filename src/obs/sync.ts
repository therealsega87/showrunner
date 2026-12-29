/** Makes the crops in OBS match the overlay page. No Foundry code here. */
import { cropOf, PAGE, type Rect } from '../model.js';
import type { Request } from './client.js';

export const NAMES = { scene: 'Showrunner', overlays: 'Showrunner Overlays', game: 'Showrunner Game' };
const KIND = 'browser_source';

export interface Plan {
  scene: string;
  pieces: (Rect & { key: string })[];
  /** Where the pieces were at the last send: tells which crop belongs to which piece after one moved. */
  previous: Record<string, Rect>;
  overlayUrl: string;
  /** null: leave the map out. */
  gameUrl: string | null;
}
export interface Result { created: number; updated: number; kept: number; game: boolean }

interface Item { container: string; id: number; crop: Rect | null }

const parse = (url: unknown): URL | null => { try { return new URL(String(url)); } catch { return null; } };
export const isOverlayUrl = (url: unknown): boolean => { const u = parse(url); return !!u && u.pathname.endsWith('/stream') && u.searchParams.has('showrunner'); };
export const isGameUrl = (url: unknown): boolean => !!parse(url)?.pathname.endsWith('/game');

/** The part of the page a crop shows, or null when nothing is cropped. */
export function shownBy(t: any): Rect | null {
  const [left, top, right, bottom] = [t.cropLeft, t.cropTop, t.cropRight, t.cropBottom].map((n) => Number(n) || 0);
  return left || top || right || bottom ? { x: left, y: top, width: PAGE.width - left - right, height: PAGE.height - top - bottom } : null;
}

/** Pieces never overlap, so the centre of a crop is enough, even when the GM trimmed it. */
export function pieceAt(shown: Rect, places: Record<string, Rect>): string | null {
  const x = shown.x + shown.width / 2, y = shown.y + shown.height / 2;
  return Object.keys(places).find((key) => {
    const r = places[key];
    return x > r.x && x < r.x + r.width && y > r.y && y < r.y + r.height;
  }) ?? null;
}

const same = (a: Rect, b: Rect): boolean => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
const cropData = (r: Rect): object => {
  const c = cropOf(r);
  return { cropLeft: c.left, cropTop: c.top, cropRight: c.right, cropBottom: c.bottom };
};

interface Input { name: string; settings: any }
async function browserInputs(request: Request, kind: string): Promise<Input[]> {
  const { inputs } = await request('GetInputList', { inputKind: kind });
  return Promise.all(inputs.map(async (i: any) => ({ name: i.inputName, settings: (await request('GetInputSettings', { inputName: i.inputName })).inputSettings })));
}

export async function sceneNames(request: Request): Promise<string[]> {
  return (await request('GetSceneList')).scenes.map((s: any) => s.sceneName).reverse();
}

/** The scene that already has our overlays, or null. */
export async function usualScene(request: Request, kind = KIND): Promise<string | null> {
  const ours = new Set((await browserInputs(request, kind)).filter((i) => isOverlayUrl(i.settings.url)).map((i) => i.name));
  if (!ours.size) return null;
  for (const sceneName of await sceneNames(request)) {
    if ((await request('GetSceneItemList', { sceneName })).sceneItems.some((i: any) => ours.has(i.sourceName))) return sceneName;
  }
  return null;
}

async function itemsOf(request: Request, source: string): Promise<Item[]> {
  const found: Item[] = [];
  const add = (container: string, items: any[]): void => {
    for (const i of items) if (i.sourceName === source) found.push({ container, id: i.sceneItemId, crop: shownBy(i.sceneItemTransform) });
  };
  for (const sceneName of await sceneNames(request)) add(sceneName, (await request('GetSceneItemList', { sceneName })).sceneItems);
  for (const sceneName of (await request('GetGroupList')).groups) add(sceneName, (await request('GetGroupSceneItemList', { sceneName })).sceneItems);
  return found;
}

/**
 * Changes only the crop of what is already there, so position, size and effects chosen in OBS stay.
 * Creates what is missing in one scene. Never deletes anything.
 */
export async function syncObs(request: Request, plan: Plan, kind = KIND): Promise<Result> {
  const result: Result = { created: 0, updated: 0, kept: 0, game: false };
  const { scene } = plan;
  if (!(await sceneNames(request)).includes(scene)) await request('CreateScene', { sceneName: scene });
  const inputs = await browserInputs(request, kind);
  const size = { width: PAGE.width, height: PAGE.height };
  const freeName = async (name: string): Promise<string> => {
    const taken = new Set([...(await request('GetInputList')).inputs.map((i: any) => i.inputName), ...await sceneNames(request)]);
    let free = name;
    for (let n = 2; taken.has(free); n++) free = `${name} ${n}`;
    return free;
  };

  // The map goes first, below the overlays.
  if (plan.gameUrl) {
    const games = inputs.filter((i) => isGameUrl(i.settings.url)).map((i) => i.name);
    const { sceneItems } = await request('GetSceneItemList', { sceneName: scene });
    if (!sceneItems.some((i: any) => games.includes(i.sourceName))) {
      const { sceneItemId } = games.length
        ? await request('CreateSceneItem', { sceneName: scene, sourceName: games[0] })
        : await request('CreateInput', { sceneName: scene, inputName: await freeName(NAMES.game), inputKind: kind, inputSettings: { url: plan.gameUrl, ...size } });
      await request('SetSceneItemIndex', { sceneName: scene, sceneItemId, sceneItemIndex: 0 });
      result.game = true;
    }
  }

  const ours = inputs.find((i) => isOverlayUrl(i.settings.url));
  let source = ours?.name ?? null;
  // OBS leaves default values out of the settings.
  if (ours && ((ours.settings.width ?? 800) !== size.width || (ours.settings.height ?? 600) !== size.height)) {
    await request('SetInputSettings', { inputName: ours.name, inputSettings: size });
  }

  const now = Object.fromEntries(plan.pieces.map(({ key, x, y, width, height }) => [key, { x, y, width, height }]));
  const present = new Set<string>();
  const spare: Item[] = [];
  for (const item of source ? await itemsOf(request, source) : []) {
    if (!item.crop) { if (item.container === scene) spare.push(item); continue; }
    const exact = Object.keys(now).find((key) => same(now[key], item.crop!));
    const key = pieceAt(item.crop, plan.previous) ?? exact ?? pieceAt(item.crop, now);
    if (!key || !now[key]) continue;
    if (item.container === scene) present.add(key);
    const old = plan.previous[key];
    if (same(item.crop, now[key]) || (old && same(old, now[key]))) { result.kept++; continue; }
    await request('SetSceneItemTransform', { sceneName: item.container, sceneItemId: item.id, sceneItemTransform: cropData(now[key]) });
    result.updated++;
  }

  for (const piece of plan.pieces) {
    if (present.has(piece.key)) continue;
    let id = spare.shift()?.id;
    if (id === undefined && source) id = (await request('CreateSceneItem', { sceneName: scene, sourceName: source })).sceneItemId;
    if (id === undefined) {
      source = await freeName(NAMES.overlays);
      id = (await request('CreateInput', { sceneName: scene, inputName: source, inputKind: kind, inputSettings: { url: plan.overlayUrl, ...size } })).sceneItemId;
    }
    await request('SetSceneItemTransform', {
      sceneName: scene, sceneItemId: id,
      sceneItemTransform: { ...cropData(piece), positionX: piece.x, positionY: piece.y, scaleX: 1, scaleY: 1, rotation: 0, alignment: 5, boundsType: 'OBS_BOUNDS_NONE' },
    });
    result.created++;
  }
  return result;
}

/** Opens our pages again from their own address: after a login OBS may be left on another page. */
export async function reloadPages(request: Request, stamp: number, kind = KIND): Promise<number> {
  const ours = (await browserInputs(request, kind)).filter((i) => isOverlayUrl(i.settings.url) || isGameUrl(i.settings.url));
  for (const { name, settings } of ours) {
    const url = new URL(settings.url);
    url.searchParams.set('reload', String(stamp));
    await request('SetInputSettings', { inputName: name, inputSettings: { url: url.href.replace('showrunner=&', 'showrunner&') } });
  }
  return ours.length;
}
