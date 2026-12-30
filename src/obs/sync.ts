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
  /** Other scenes this world already sent to: their crops follow too. */
  scenes: string[];
  overlayUrl: string;
  /** null: leave the map out. */
  gameUrl: string | null;
}
export interface Result {
  created: number;
  updated: number;
  kept: number;
  game: boolean;
  /** The Foundry address the source in OBS opens, when it is not this one. */
  elsewhere: string | null;
}

const parse = (url: unknown): URL | null => { try { return new URL(String(url)); } catch { return null; } };
export const isOverlayUrl = (url: unknown): boolean => { const u = parse(url); return !!u && u.pathname.endsWith('/stream') && u.searchParams.has('showrunner'); };
export const isGameUrl = (url: unknown): boolean => !!parse(url)?.pathname.endsWith('/game');

/** What OBS puts in every page of a browser source, unless the user changes it. */
const OBS_CSS = 'body { background-color: rgba(0, 0, 0, 0); margin: 0px auto; overflow: hidden; }';
/**
 * After a restart Foundry asks to log in, and its page would be on stream. Only the pages of a game have this class: any other
 * one is transparent until the pointer is on it, as it is when somebody opens Interact to log in.
 */
const LOGIN_NOTE = '\n/* Showrunner: hides the login page. Move the pointer over it to see it. */';
// The background of the body fills the whole page, whatever its opacity.
const LOGIN_CSS = '\n:root:not(:has(> body.vtt)):not(:hover), :root:not(:has(> body.vtt)):not(:hover) > body { background: none !important; opacity: 0 !important; }';

/**
 * Writes in the source which page it is for. OBS adds this style to every page the source opens, also after a login that
 * took it to the wrong one: there Showrunner reads it and goes back.
 */
export const markCss = (css: unknown, page: 'overlays' | 'game'): string =>
  `${[LOGIN_CSS, LOGIN_NOTE].reduce((text, ours) => text.replaceAll(ours, ''), typeof css === 'string' ? css : OBS_CSS).replace(/\s*:root \{ --showrunner-page: \w+; \}/g, '')}${LOGIN_NOTE}${LOGIN_CSS}\n:root { --showrunner-page: ${page}; }`;

async function markPages(request: Request, inputs: Input[], server?: string): Promise<void> {
  for (const { name, settings } of inputs) {
    const page = isOverlayUrl(settings.url) ? 'overlays' : isGameUrl(settings.url) ? 'game' : null;
    if (!page || (server && !sameHost(settings.url, server))) continue;
    const css = markCss(settings.css, page);
    if (css !== settings.css) await request('SetInputSettings', { inputName: name, inputSettings: { css } });
  }
}

const LOCAL = /^(localhost|127\.|\[::1\]|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
/** The same computer answers to several addresses, so two local ones with the same port count as one. */
export function sameServer(a: unknown, b: unknown): boolean {
  const [x, y] = [parse(a), parse(b)];
  return !!x && !!y && x.pathname === y.pathname && sameHost(a, b);
}
function sameHost(a: unknown, b: unknown): boolean {
  const [x, y] = [parse(a), parse(b)];
  return !!x && !!y && (x.host === y.host || (x.port === y.port && LOCAL.test(x.host) && LOCAL.test(y.host)));
}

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

interface Item { id: number; source: string; crop: Rect | null; container: string; scene: string }

/** Every item of the given sources, also inside groups. A group shared by two scenes is listed for both. */
async function itemsOf(request: Request, sources: Set<string>, scenes: string[]): Promise<Item[]> {
  const found: Item[] = [];
  for (const scene of scenes) {
    const { sceneItems } = await request('GetSceneItemList', { sceneName: scene });
    const lists: [string, any[]][] = [[scene, sceneItems]];
    for (const i of sceneItems) if (i.isGroup) lists.push([i.sourceName, (await request('GetGroupSceneItemList', { sceneName: i.sourceName })).sceneItems]);
    for (const [container, items] of lists) {
      for (const i of items) if (sources.has(i.sourceName)) found.push({ id: i.sceneItemId, source: i.sourceName, crop: shownBy(i.sceneItemTransform), container, scene });
    }
  }
  return found;
}

const namesOf = (inputs: Input[], test: (url: unknown) => boolean): Set<string> => new Set(inputs.filter((i) => test(i.settings.url)).map((i) => i.name));

/**
 * The scene to propose the first time: one whose crops are already those of this world.
 * Another campaign's crops do not match, and its scene must not be offered.
 */
export async function matchingScene(request: Request, pieces: Rect[], kind = KIND): Promise<string | null> {
  const ours = namesOf(await browserInputs(request, kind), isOverlayUrl);
  if (!ours.size) return null;
  const items = (await itemsOf(request, ours, await sceneNames(request))).filter((i) => i.crop);
  for (const scene of new Set(items.map((i) => i.scene))) {
    const crops = items.filter((i) => i.scene === scene);
    if (crops.filter((i) => pieces.some((p) => same(p, i.crop!))).length * 2 >= crops.length) return scene;
  }
  return null;
}

/**
 * Changes only the crop of what is already there, so position, size and effects chosen in OBS stay.
 * Creates what is missing in one scene. Never deletes anything, and never touches scenes this world did not use.
 */
export async function syncObs(request: Request, plan: Plan, kind = KIND): Promise<Result> {
  const { scene } = plan;
  const result: Result = { created: 0, updated: 0, kept: 0, game: false, elsewhere: null };
  let scenes = await sceneNames(request);
  if (!scenes.includes(scene)) {
    await request('CreateScene', { sceneName: scene });
    scenes = [...scenes, scene];
  }
  const inputs = await browserInputs(request, kind);
  const size = { width: PAGE.width, height: PAGE.height };
  const freeName = async (name: string): Promise<string> => {
    const taken = new Set([...(await request('GetInputList')).inputs.map((i: any) => i.inputName), ...scenes]);
    let free = name;
    for (let n = 2; taken.has(free); n++) free = `${name} ${n}`;
    return free;
  };

  // The map goes first, below the overlays.
  if (plan.gameUrl) {
    const games = namesOf(inputs, isGameUrl);
    if (!(await itemsOf(request, games, [scene])).length) {
      const [known] = games;
      const { sceneItemId } = known
        ? await request('CreateSceneItem', { sceneName: scene, sourceName: known })
        : await request('CreateInput', { sceneName: scene, inputName: await freeName(NAMES.game), inputKind: kind, inputSettings: { url: plan.gameUrl, css: markCss(null, 'game'), ...size } });
      await request('SetSceneItemIndex', { sceneName: scene, sceneItemId, sceneItemIndex: 0 });
      result.game = true;
    }
  }

  const ours = namesOf(inputs, isOverlayUrl);
  const allowed = scenes.filter((name) => name === scene || plan.scenes.includes(name));
  const items = await itemsOf(request, ours, allowed);
  // The source to copy: the one this scene already uses, or any other of ours.
  let source: string | null = items.find((i) => i.scene === scene)?.source ?? [...ours][0] ?? null;
  for (const { name, settings } of inputs.filter((i) => ours.has(i.name) && (i.name === source || items.some((x) => x.source === i.name)))) {
    // OBS leaves default values out of the settings.
    if ((settings.width ?? 800) !== size.width || (settings.height ?? 600) !== size.height) await request('SetInputSettings', { inputName: name, inputSettings: size });
    if (name === source && !sameServer(settings.url, plan.overlayUrl)) result.elsewhere = parse(settings.url)!.origin;
  }

  const now = Object.fromEntries(plan.pieces.map(({ key, x, y, width, height }) => [key, { x, y, width, height }]));
  const present = new Set<string>();
  const done = new Set<string>();
  const spare: Item[] = [];
  for (const item of items) {
    if (!item.crop) { if (item.container === scene) spare.push(item); continue; }
    const exact = Object.keys(now).find((key) => same(now[key], item.crop!));
    const key = pieceAt(item.crop, plan.previous) ?? exact ?? pieceAt(item.crop, now);
    if (!key || !now[key]) continue;
    if (item.scene === scene) present.add(key);
    if (done.has(`${item.container}/${item.id}`)) continue;
    done.add(`${item.container}/${item.id}`);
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
      id = (await request('CreateInput', { sceneName: scene, inputName: source, inputKind: kind, inputSettings: { url: plan.overlayUrl, css: markCss(null, 'overlays'), ...size } })).sceneItemId;
    }
    await request('SetSceneItemTransform', {
      sceneName: scene, sceneItemId: id,
      sceneItemTransform: { ...cropData(piece), positionX: piece.x, positionY: piece.y, scaleX: 1, scaleY: 1, rotation: 0, alignment: 5, boundsType: 'OBS_BOUNDS_NONE' },
    });
    result.created++;
  }
  await markPages(request, inputs, plan.overlayUrl);
  return result;
}

/** Opens our pages again from their own address: after a login OBS may be left on another page. */
export async function reloadPages(request: Request, stamp: number, kind = KIND): Promise<number> {
  const ours = (await browserInputs(request, kind)).filter((i) => isOverlayUrl(i.settings.url) || isGameUrl(i.settings.url));
  await markPages(request, ours);
  for (const { name, settings } of ours) {
    const url = new URL(settings.url);
    url.searchParams.set('reload', String(stamp));
    await request('SetInputSettings', { inputName: name, inputSettings: { url: url.href.replace('showrunner=&', 'showrunner&') } });
  }
  return ours.length;
}
