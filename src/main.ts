import { openPieces, registerMenu } from './apps/pieces.js';
import { startGameView } from './game-view.js';
import { MODULE_ID, readLayout, registerStore } from './store.js';
import { isOurPage, startStreamPage } from './stream-page.js';

export function init(): void {
  registerStore();
  registerMenu();
  const module = game.modules?.get(MODULE_ID);
  if (module) module.api = { openPieces, readLayout };
}

/** Foundry never fires "ready" on /stream, only "streamReady". */
export function streamReady(): void {
  if (isOurPage()) startStreamPage();
}

/** After "init", when the current user is known, and before the interface is drawn. */
export function setup(): void {
  if (game.view === 'game') startGameView();
}

Hooks.once('init', init);
Hooks.once('setup', setup);
Hooks.once('streamReady', streamReady);
Hooks.on('getSceneControlButtons', (controls: any) => {
  if (!game.user?.isGM || !controls.tokens?.tools) return;
  controls.tokens.tools.showrunner = {
    name: 'showrunner', title: 'SHOWRUNNER.Open', icon: 'fa-solid fa-clapperboard', order: 90, button: true, visible: true,
    onChange: () => void openPieces(),
  };
});
