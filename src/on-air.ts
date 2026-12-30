/** Keeps the pages in OBS alone and silent during a live, and tells the GM when they are gone. */
import { isObserver, observer, onStoreChange, readSent } from './store.js';
import { isOurPage } from './stream-page.js';
import { t } from './systems/adapter.js';

const inObs = (): boolean => !!(window as any).obsstudio;

/** Foundry reloads its page only after a break of this length: a shorter one cannot be noticed on the map. */
const LONG_BREAK = 5000;
const ASK_AGAIN = 4000;

/**
 * Left alone, a page loses the stream in three ways when the connection drops. Foundry stops trying after ten attempts, about
 * 5 seconds, and opens an error page. On /stream it does not even begin, because of an error. And when the server is back but
 * has forgotten the login, as after a restart, it opens the login page.
 * Here the page never stops trying, keeps its last picture, and loads again only when its user is in the game.
 */
export function neverGiveUp(): void {
  const { socket, userId } = game;
  if (!socket || !(inObs() || isObserver() || isOurPage())) return;
  // Foundry tells the user about a lost connection before trying again, but /stream has no notifications.
  const quiet = (): null => null;
  if (isOurPage()) ui.notifications ??= { notify: quiet, info: quiet, success: quiet, warn: quiet, error: quiet, remove: quiet, update: quiet, clear: quiet, has: () => false };
  const manager = socket.io;
  manager.reconnectionAttempts(Infinity);
  let lost = 0;
  let waiting = 0;
  const wait = (): void => {
    if (waiting) return;
    // OBS shares the login among its pages: when one of them logs in, the others are let in too.
    waiting = window.setInterval(() => { if (socket.connected) socket.disconnect(); socket.connect(); }, ASK_AGAIN);
    // In OBS the pointer gets here only from Interact: somebody wants to log in.
    document.addEventListener('pointermove', () => { location.href = foundry.utils.getRoute('join'); }, { once: true });
  };
  // Foundry's own answers to these would leave the page.
  manager.off('reconnect');
  for (const name of ['session', 'shutdown', 'logOut']) socket.off(name);
  socket.on('disconnect', () => { lost ||= Date.now(); });
  // The server says who we are at every connection.
  socket.on('session', (session: any) => {
    socket.session = session;
    if (!session?.userId || session.userId !== userId) { wait(); return; }
    // What changed in the meantime is not sent again: old hit points are worse than a blink.
    if (waiting || isOurPage() || Date.now() - lost >= LONG_BREAK) location.reload();
    lost = 0;
  });
  socket.on('shutdown', wait);
  socket.on('logOut', wait);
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
