import type { Rect } from '../model.js';
import { connectObs, ObsError, type Obs } from '../obs/client.js';
import { matchingScene, NAMES, reloadPages, sceneNames, syncObs } from '../obs/sync.js';
import { readLayout, readObs, readSent, writeObs, writeSent } from '../store.js';
import { t } from '../systems/adapter.js';

/** The scenes seen in the last connection, and the one chosen by the GM. */
let scenes: string[] = [];
let chosen = '';
let busy = false;

export const pageUrl = (view: 'game' | 'stream'): string => `${location.origin}${foundry.utils.getRoute(view)}${view === 'stream' ? '?showrunner' : ''}`;

/** Connects, does one job and always hangs up. Problems become a message the GM can act on. */
async function withObs<T>(job: (obs: Obs) => Promise<T>): Promise<T | null> {
  if (busy) return null;
  busy = true;
  let obs: Obs | null = null;
  try {
    const { address, password } = readObs();
    obs = await connectObs(address, password);
    const result = await job(obs);
    await writeObs({ ...readObs(), worked: Date.now() });
    return result;
  } catch (error) {
    console.error('Showrunner | OBS', error);
    ui.notifications.error(error instanceof ObsError ? t(`Obs.Problem.${error.problem}`) : game.i18n.format('SHOWRUNNER.Obs.Problem.other', { text: (error as Error).message }));
    return null;
  } finally {
    obs?.close();
    busy = false;
  }
}

/** false: OBS has no such scene yet, and the GM has to choose one. */
export async function sendToObs(): Promise<boolean> {
  if (chosen) {
    if (await send(chosen, true) === 'done') chosen = '';
    return true;
  }
  const [scene] = readSent().scenes;
  if (scene && await send(scene, false) !== 'no scene') return true;
  await lookAtObs();
  return false;
}

async function send(scene: string, create: boolean): Promise<'done' | 'failed' | 'no scene'> {
  const { pieces } = readLayout();
  const sent = readSent();
  const result = await withObs(async ({ request }) => {
    // Renamed or deleted in OBS: let the GM choose, instead of making everything twice.
    if (!create && !(await sceneNames(request)).includes(scene)) return 'no scene' as const;
    return syncObs(request, {
      scene, pieces, previous: sent.places, scenes: sent.scenes, overlayUrl: pageUrl('stream'), gameUrl: readObs().map ? pageUrl('game') : null,
    });
  });
  if (!result) return 'failed';
  if (result === 'no scene') return result;
  await writeSent({
    places: Object.fromEntries(pieces.map((p): [string, Rect] => [p.key, { x: p.x, y: p.y, width: p.width, height: p.height }])),
    scenes: [scene, ...sent.scenes.filter((name) => name !== scene)], at: Date.now(),
  });
  ui.notifications.info(game.i18n.format('SHOWRUNNER.Obs.Done', { ...result, scene }));
  if (result.elsewhere) ui.notifications.warn(game.i18n.format('SHOWRUNNER.Obs.Elsewhere', { there: result.elsewhere, here: location.origin }), { permanent: true });
  return 'done';
}

/** When something happened, in the words of the GM's own language. */
export const when = (at: number): string => new Date(at).toLocaleString(game.i18n.lang, new Date(at).toDateString() === new Date().toDateString() ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** "Showrunner", or with the name of the world when another campaign already has that one. */
const newScene = (): string => (scenes.includes(NAMES.scene) ? `${NAMES.scene} - ${game.world.title}` : NAMES.scene);

/** What obs.hbs needs. The scenes are known only after a connection. */
export function obsContext(): object {
  const obs = readObs();
  const names = scenes.includes(newScene()) ? scenes : [...scenes, newScene()];
  return {
    ...obs, worked: obs.worked ? game.i18n.format('SHOWRUNNER.Obs.Worked', { time: when(obs.worked) }) : '', scene: chosen || readSent().scenes[0], last: readSent().scenes[0] ?? '',
    choices: scenes.length ? names.map((value) => ({ value, label: scenes.includes(value) ? value : game.i18n.format('SHOWRUNNER.Obs.NewScene', { name: value }) })) : null,
  };
}

export function bindObs(root: HTMLElement): void {
  const field = (name: string): HTMLInputElement => root.querySelector(`[name="${name}"]`)!;
  root.querySelectorAll('[data-obs]').forEach((input) => input.addEventListener('change', () => {
    const old = readObs();
    void writeObs({ ...old, address: field('address').value.trim() || old.address, password: field('password').value, map: field('map').checked });
  }));
  root.querySelector('[name="scene"]')?.addEventListener('change', (event) => { chosen = (event.target as HTMLSelectElement).value; });
}

/** Asks OBS for its scenes, and proposes the one used last, or the one that already has our overlays. */
export async function lookAtObs(): Promise<boolean> {
  const found = await withObs(async ({ request }) => ({ names: await sceneNames(request), match: await matchingScene(request, readLayout().pieces) }));
  scenes = found?.names ?? [];
  const [last] = readSent().scenes;
  if (!scenes.includes(chosen)) chosen = scenes.includes(last) ? last : found?.match ?? newScene();
  return !!found;
}

export async function reloadObs(): Promise<void> {
  const count = await withObs(({ request }) => reloadPages(request, Date.now()));
  if (count !== null) ui.notifications.info(game.i18n.format('SHOWRUNNER.Obs.Reloaded', { count }));
}
