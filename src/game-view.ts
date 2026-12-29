import { onStoreChange, readGameView } from './store.js';

/**
 * Hides Foundry's interface on /game for the chosen OBS user. It follows the user and not the address,
 * because Foundry drops the address options when it asks to log in again.
 */
export function startGameView(): void {
  const extra = document.createElement('style');
  document.head.append(extra);
  let on = false;
  const apply = (): void => {
    const { userId, clean, hide } = readGameView();
    // Never on a GM: they would lose the controls needed to turn it off.
    on = clean && !!userId && userId === game.user?.id && !game.user.isGM;
    document.body.classList.toggle('sr-clean-game', on);
    extra.textContent = '';
    if (!on || !hide) return;
    try {
      document.querySelector(hide);
      extra.sheet?.insertRule(`:is(${hide}) { display: none !important; }`);
    } catch {
      console.warn(`Showrunner | "${hide}" is not a valid CSS selector`);
    }
  };
  onStoreChange(apply);
  apply();
  // Foundry selects a player's tokens on its own. Left alone, the border is on air and only those tokens give vision.
  Hooks.on('controlToken', (token: any, controlled: boolean) => {
    if (on && controlled) setTimeout(() => { if (!token.destroyed) token.release(); }, 0);
  });
}
