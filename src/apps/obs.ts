import type { Rect } from '../model.js';
import { connectObs, ObsError, type Obs } from '../obs/client.js';
import { matchingScene, NAMES, reloadPages, sceneNames, syncObs } from '../obs/sync.js';
import { MODULE_ID, readLayout, readObs, readSent, writeObs, writeSent } from '../store.js';
import { t } from '../systems/adapter.js';
import { openWindow } from './single.js';

const ID = 'showrunner-obs';
let ObsApp: any = null;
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
    return await job(obs);
  } catch (error) {
    console.error('Showrunner | OBS', error);
    ui.notifications.error(error instanceof ObsError ? t(`Obs.Problem.${error.problem}`) : game.i18n.format('SHOWRUNNER.Obs.Problem.other', { text: (error as Error).message }));
    return null;
  } finally {
    obs?.close();
    busy = false;
  }
}

/** The one-click button. The first time in each world it opens the window, to choose the scene. */
export async function sendToObs(): Promise<void> {
  const [scene] = readSent().scenes;
  if (!scene || await send(scene, false) === 'no scene') openObs();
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
    scenes: [scene, ...sent.scenes.filter((name) => name !== scene)],
  });
  ui.notifications.info(game.i18n.format('SHOWRUNNER.Obs.Done', { ...result, scene }));
  if (result.elsewhere) ui.notifications.warn(game.i18n.format('SHOWRUNNER.Obs.Elsewhere', { there: result.elsewhere, here: location.origin }), { permanent: true });
  return 'done';
}

function define(): any {
  const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
  return class extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: ID, tag: 'form', classes: ['showrunner', 'standard-form'],
      window: { title: 'SHOWRUNNER.Obs.Title', icon: 'fa-solid fa-plug', resizable: true },
      position: { width: 460, height: 'auto' },
      actions: {
        connect(this: any) { return this.connect(); },
        async send(this: any) { await this.store(); if (await send(this.scene, true) === 'done') await this.close(); },
        async reload(this: any) {
          await this.store();
          const count = await withObs(({ request }) => reloadPages(request, Date.now()));
          if (count !== null) ui.notifications.info(game.i18n.format('SHOWRUNNER.Obs.Reloaded', { count }));
        },
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/obs.hbs` } };

    scenes: string[] = [];
    scene = '';

    constructor(options?: object) {
      const open = openWindow(ID);
      if (open) return open;
      super(options);
    }

    async _prepareContext(): Promise<object> {
      const obs = readObs();
      const names = this.scenes.includes(this.newScene) ? this.scenes : [...this.scenes, this.newScene];
      return {
        obs, scene: this.scene, connected: this.scenes.length > 0,
        choices: names.map((value) => ({ value, label: this.scenes.includes(value) ? value : game.i18n.format('SHOWRUNNER.Obs.NewScene', { name: value }) })),
      };
    }

    /** "Showrunner", or with the name of the world when another campaign already has that one. */
    get newScene(): string {
      return this.scenes.includes(NAMES.scene) ? `${NAMES.scene} - ${game.world.title}` : NAMES.scene;
    }

    async store(): Promise<void> {
      const field = (name: string): HTMLInputElement | null => this.element.querySelector(`[name="${name}"]`);
      const old = readObs();
      this.scene = field('scene')?.value ?? this.scene;
      await writeObs({ address: field('address')?.value.trim() || old.address, password: field('password')?.value ?? old.password, map: field('map')?.checked ?? old.map });
    }

    async connect(): Promise<void> {
      await this.store();
      const found = await withObs(async ({ request }) => ({ scenes: await sceneNames(request), match: await matchingScene(request, readLayout().pieces) }));
      this.scenes = found?.scenes ?? [];
      const [last] = readSent().scenes;
      if (!this.scenes.includes(this.scene)) this.scene = this.scenes.includes(last) ? last : found?.match ?? this.newScene;
      await this.render();
    }
  };
}

export function openObs(): void {
  if (!game.user.isGM) return;
  ObsApp ??= define();
  void new ObsApp().render({ force: true });
}
