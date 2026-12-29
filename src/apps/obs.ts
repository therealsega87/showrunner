import type { Rect } from '../model.js';
import { connectObs, ObsError, type Obs } from '../obs/client.js';
import { NAMES, reloadPages, sceneNames, syncObs, usualScene } from '../obs/sync.js';
import { MODULE_ID, readLayout, readObs, readSent, writeObs, writeSent, type ObsSettings } from '../store.js';
import { t } from '../systems/adapter.js';

let app: any = null;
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

/** The one-click button. The first time it opens the connection window instead. */
export async function sendToObs(): Promise<void> {
  if (!readObs().ready) { openObs(); return; }
  await send();
}

async function send(): Promise<boolean> {
  const { pieces } = readLayout();
  const { scene, map } = readObs();
  const result = await withObs(async ({ request }) => {
    const names = await sceneNames(request);
    const target = names.includes(scene) ? scene : await usualScene(request) ?? NAMES.scene;
    return { target, ...await syncObs(request, { scene: target, pieces, previous: readSent(), overlayUrl: pageUrl('stream'), gameUrl: map ? pageUrl('game') : null }) };
  });
  if (!result) return false;
  await writeSent(Object.fromEntries(pieces.map((p): [string, Rect] => [p.key, { x: p.x, y: p.y, width: p.width, height: p.height }])));
  await writeObs({ ...readObs(), scene: result.target, ready: true });
  ui.notifications.info(game.i18n.format('SHOWRUNNER.Obs.Done', { ...result, scene: result.target }));
  return true;
}

function define(): any {
  const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
  return class extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: 'showrunner-obs', tag: 'form', classes: ['showrunner', 'standard-form'],
      window: { title: 'SHOWRUNNER.Obs.Title', icon: 'fa-solid fa-plug', resizable: true },
      position: { width: 460, height: 'auto' },
      actions: {
        connect(this: any) { return this.connect(); },
        async send(this: any) { await this.store(); if (await send()) await this.close(); },
        async reload(this: any) {
          await this.store();
          const count = await withObs(({ request }) => reloadPages(request, Date.now()));
          if (count !== null) ui.notifications.info(game.i18n.format('SHOWRUNNER.Obs.Reloaded', { count }));
        },
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/obs.hbs` } };

    scenes: string[] = [];

    async _prepareContext(): Promise<object> {
      const obs = readObs();
      const names = this.scenes.includes(NAMES.scene) ? this.scenes : [...this.scenes, NAMES.scene];
      return {
        obs, connected: this.scenes.length > 0,
        choices: names.map((value) => ({ value, label: this.scenes.includes(value) ? value : game.i18n.format('SHOWRUNNER.Obs.NewScene', { name: value }) })),
      };
    }

    async store(): Promise<void> {
      const field = (name: string): HTMLInputElement | null => this.element.querySelector(`[name="${name}"]`);
      const old: ObsSettings = readObs();
      await writeObs({
        ...old, address: field('address')?.value.trim() || old.address, password: field('password')?.value ?? old.password,
        scene: field('scene')?.value ?? old.scene, map: field('map')?.checked ?? old.map,
      });
    }

    async connect(): Promise<void> {
      await this.store();
      const found = await withObs(async ({ request }) => ({ scenes: await sceneNames(request), usual: await usualScene(request) }));
      this.scenes = found?.scenes ?? [];
      if (found) {
        const old = readObs();
        await writeObs({ ...old, scene: found.scenes.includes(old.scene) ? old.scene : found.usual ?? NAMES.scene });
      }
      await this.render();
    }

    _onClose(options: object): void {
      super._onClose(options);
      app = null;
    }
  };
}

export function openObs(): void {
  if (!game.user.isGM) return;
  ObsApp ??= define();
  if (app?.rendered) { app.bringToFront(); return; }
  app = new ObsApp();
  void app.render({ force: true });
}
