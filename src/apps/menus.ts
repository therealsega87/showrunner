import { MODULE_ID } from '../store.js';
import { restartGuides } from './guide.js';
import { openMain } from './main-window.js';
import { openSetup } from './setup.js';

/**
 * The buttons on our page of Foundry's settings, so that everything is reachable even without a scene.
 * Foundry makes a new window for each one and draws it: these only pass the call to the window we already have.
 */
export function registerMenus(): void {
  const { ApplicationV2 } = foundry.applications.api;
  const menu = (key: string, icon: string, open: () => unknown): void => {
    const type = class extends ApplicationV2 {
      constructor() {
        super({ id: `showrunner-menu-${key}` });
        return { render: open } as any;
      }
    };
    game.settings.registerMenu(MODULE_ID, key, {
      name: `SHOWRUNNER.Menu.${key}.Name`, label: `SHOWRUNNER.Menu.${key}.Label`, hint: `SHOWRUNNER.Menu.${key}.Hint`, icon: `fa-solid ${icon}`, type, restricted: true,
    });
  };
  menu('setup', 'fa-list-check', openSetup);
  menu('overlays', 'fa-layer-group', () => openMain('overlays'));
  menu('game', 'fa-map', () => openMain('game'));
  menu('obs', 'fa-plug', () => openMain('obs'));
  menu('guide', 'fa-circle-question', async () => { await restartGuides(); return openMain('overlays'); });
}
