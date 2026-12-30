import { isObserver, onStoreChange, readHiddenPanels, readHiding } from './store.js';

/**
 * Hides Foundry's interface on /game for the observer, the user OBS logs in with. It follows the user and not the address,
 * because Foundry drops the address options when it asks to log in again.
 */
export function startGameView(): void {
  const extra = document.createElement('style');
  document.head.append(extra);
  let on = false;
  const apply = (): void => {
    const { on: wanted, also: hide } = readHiding();
    on = wanted && isObserver();
    document.body.classList.toggle('sr-clean-game', on);
    extra.textContent = '';
    if (!on) return;
    // One rule each: a mistake in one must not show the others. People separate them with semicolons too.
    for (const selector of [...readHiddenPanels(), hide.replace(/;/g, ',')].filter(Boolean)) {
      try {
        document.querySelector(selector);
        extra.sheet?.insertRule(`:is(${selector}) { display: none !important; }`);
      } catch {
        console.warn(`Showrunner | "${selector}" is not a valid CSS selector`);
      }
    }
  };
  // The names and pointers of the other users are drawn on the map itself.
  const cursors = (): void => { if (canvas.controls?.cursors) canvas.controls.cursors.visible = !on; };
  onStoreChange(() => { apply(); cursors(); });
  Hooks.on('canvasReady', cursors);
  apply();
  // The pointer may have been left on the page after logging in: tokens passing under it would show name, bars and path.
  Hooks.on('hoverToken', (token: any, hovered: boolean) => {
    if (on && hovered) token._onHoverOut(new PointerEvent('pointerout'), { updateLegend: false });
  });
  // Foundry selects a player's tokens on its own. Left alone, the border is on air and only those tokens give vision.
  Hooks.on('controlToken', (token: any, controlled: boolean) => {
    if (on && controlled) setTimeout(() => { if (!token.destroyed) token.release(); }, 0);
  });
}
