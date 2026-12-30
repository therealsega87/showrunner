/** Keeps the pages in OBS alone and silent during a live, and tells the GM when they are gone. */
import { isObserver, observer, onStoreChange, readSent } from './store.js';
import { isOurPage } from './stream-page.js';
import { t } from './systems/adapter.js';

const inObs = (): boolean => !!(window as any).obsstudio;

/**
 * Foundry stops trying after ten attempts, about 5 seconds, and opens an error page that stays on stream until somebody
 * reloads it. Here it never gives up: when the server is back, Foundry reloads the page by itself.
 */
export function neverGiveUp(): void {
  const manager = game.socket?.io;
  if (inObs() || isObserver() || isOurPage()) manager?.reconnectionAttempts?.(Infinity);
  if (!isOurPage()) return;
  // Foundry tells the user about a lost connection before trying again, but /stream has no notifications: without a stand-in
  // it stops there with an error, and the overlays keep their last values for ever.
  const quiet = (): null => null;
  ui.notifications ??= { notify: quiet, info: quiet, success: quiet, warn: quiet, error: quiet, remove: quiet, update: quiet, clear: quiet, has: () => false };
  // What changed in the meantime is not sent again, not even after a break too short for Foundry to reload the page.
  manager?.on?.('reconnect', () => location.reload());
}

/** The page in OBS makes no sound: the audience hears the game from the GM, or from another source, and would hear it twice. */
export function keepSilent(): void {
  let silent = false;
  const mute = (): void => {
    if (!isObserver() && !isOurPage()) return;
    // The volumes of a user are kept in its browser, that a GM may share with this page: they are never changed.
    if (game.audio) game.audio.globalMute = true;
    if (silent) return;
    silent = true;
    // Foundry sets its volume again when the first click turns the sound on.
    void game.audio?.unlock?.then(() => { game.audio.globalMute = true; });
    const { video } = game;
    if (video?.play) {
      const play = video.play.bind(video);
      video.play = (element: HTMLVideoElement, options?: object) => { element.muted = true; return play(element, options); };
    }
    document.addEventListener('play', (event) => { if (event.target instanceof HTMLMediaElement) event.target.muted = true; }, true);
    // Animated maps wait for a click that never comes in OBS, where a page may play without one.
    if (inObs() && (video?.locked || game.audio?.locked)) {
      document.dispatchEvent(new PointerEvent('pointerdown'));
      if (game.audio) game.audio.globalMute = true;
    }
  };
  mute();
  onStoreChange(mute);
}

/** true: this world is in OBS, but its user is not in the game. */
export const obsGone = (): boolean => { const user = observer(); return !!user && !user.active && readSent().scenes.length > 0; };

/** Short breaks are normal: Foundry reloads its page after one. */
const PATIENCE = 10000;

export function watchObs(): void {
  let timer = 0;
  let notice: any = null;
  Hooks.on('userConnected', (user: any, connected: boolean) => {
    if (user.id !== observer()?.id || !readSent().scenes.length || !game.users.activeGM?.isSelf) return;
    clearTimeout(timer);
    if (!connected) {
      timer = window.setTimeout(() => { if (obsGone()) notice ??= ui.notifications.warn(t('Obs.Gone'), { permanent: true }); }, PATIENCE);
    } else if (notice) {
      ui.notifications.remove(notice);
      notice = null;
      ui.notifications.info(t('Obs.Back'));
    }
  });
}
