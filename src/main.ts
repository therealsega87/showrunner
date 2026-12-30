import { addTokenMenu, openCamera } from './apps/camera.js';
import { openImages } from './apps/images.js';
import { openMain } from './apps/main-window.js';
import { registerMenus } from './apps/menus.js';
import { greet } from './apps/samples.js';
import { openSetup, remindSetup } from './apps/setup.js';
import { scanAvatars } from './avatar.js';
import { startCamera } from './camera.js';
import { keepOwnPage } from './obs-page.js';
import { reportPanels } from './panels.js';
import { startGameView } from './game-view.js';
import { followImageWindows, startSharedImages } from './shared-images.js';
import { isObserver, MODULE_ID, moveOldSettings, readLayout, registerStore } from './store.js';
import { keepSilent, neverGiveUp, watchObs } from './on-air.js';
import { isOurPage, startStreamPage } from './stream-page.js';

export function init(): void {
  registerStore();
  keepOwnPage();
  registerMenus();
  const module = game.modules?.get(MODULE_ID);
  if (module) module.api = { openPieces: openMain, openSetup, openCamera, openImages, readLayout };
}

/** Foundry never fires "ready" on /stream, only "streamReady". */
export function streamReady(): void {
  if (!isOurPage()) return;
  neverGiveUp();
  keepSilent();
  startStreamPage();
}

/** After "init", when the current user is known, and before the interface is drawn. */
export function setup(): void {
  if (game.view !== 'game') return;
  startGameView();
  startCamera();
}

export async function ready(): Promise<void> {
  if (game.view === 'game') {
    // Not before: Foundry has just prepared its own answers, and these take their place.
    neverGiveUp();
    startSharedImages();
    keepSilent();
    if (isObserver()) reportPanels();
    if (game.user.isGM) { followImageWindows(); watchObs(); }
  }
  // One GM is enough for these.
  if (!game.users.activeGM?.isSelf) return;
  try {
    await moveOldSettings();
    await greet();
    await scanAvatars();
    if (game.view === 'game') remindSetup();
  } catch (error) {
    console.error('Showrunner | Could not finish starting', error);
  }
}

Hooks.once('init', init);
Hooks.once('setup', setup);
Hooks.once('ready', ready);
Hooks.on('renderTokenHUD', addTokenMenu);
Hooks.once('streamReady', streamReady);
Hooks.on('getSceneControlButtons', (controls: any) => {
  if (!game.user?.isGM || !controls.tokens?.tools) return;
  controls.tokens.tools.showrunner = {
    name: 'showrunner', title: 'SHOWRUNNER.Open', icon: 'fa-solid fa-clapperboard', order: 90, button: true, visible: true,
    onChange: () => void openMain(),
  };
  controls.tokens.tools.showrunnerCamera = {
    name: 'showrunnerCamera', title: 'SHOWRUNNER.Camera.Open', icon: 'fa-solid fa-video', order: 91, button: true, visible: true,
    onChange: () => void openCamera(),
  };
});
