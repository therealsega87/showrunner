import { isObserver, observer, onStoreChange, readImages, readImageStop, stopImage } from './store.js';

/** On the observer's page: draws the images shown to the players in the place the GM chose, without Foundry's window. */
export function startSharedImages(): void {
  let shown: { src: string; element: HTMLElement; timer: number } | null = null;
  let lastStop = readImageStop().at;
  const active = (): boolean => isObserver() && readImages().on;

  const hide = (): void => {
    if (!shown) return;
    const { element, timer } = shown;
    shown = null;
    clearTimeout(timer);
    element.classList.remove('sr-visible');
    setTimeout(() => element.remove(), 400);
  };
  const countdown = (): number => {
    const { seconds } = readImages();
    return seconds ? window.setTimeout(hide, seconds * 1000) : 0;
  };
  const place = (element: HTMLElement): void => {
    const { x, y, width, height, caption } = readImages();
    Object.assign(element.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
    element.classList.toggle('sr-captioned', caption);
  };

  const show = (src: string, title: string, caption: string): void => {
    if (!src) return;
    hide();
    const element = document.createElement('figure');
    element.className = 'sr-shared-image';
    const video = foundry.helpers.media.VideoHelper.hasVideoExtension(src);
    const media = document.createElement(video ? 'video' : 'img') as HTMLImageElement & HTMLVideoElement;
    if (video) Object.assign(media, { autoplay: true, loop: true, muted: true, playsInline: true });
    const text = document.createElement('figcaption');
    text.textContent = [title, caption].filter(Boolean).join(' - ');
    element.append(media, ...(text.textContent ? [text] : []));
    place(element);
    shown = { src, element, timer: 0 };
    // It appears only when it is ready, so OBS never shows half an image or a broken one.
    media.addEventListener(video ? 'loadeddata' : 'load', () => {
      element.classList.add('sr-visible');
      if (shown?.element === element) shown.timer = countdown();
    }, { once: true });
    media.addEventListener('error', () => { if (shown?.element === element) hide(); else element.remove(); });
    media.src = src;
    document.body.append(element);
  };

  // Any module that shows an image does it with this window, so there is no need to know them.
  Hooks.on('renderImagePopout', (app: any) => {
    if (!active()) return;
    show(app.options.src, app.title ?? '', app.options.caption ?? '');
    void app.close({ animate: false });
  });
  // A journal page made of one image opens the journal instead.
  game.socket.on('showEntry', async (uuid: string, force = false) => {
    if (!active()) return;
    const page = await foundry.utils.fromUuid(uuid);
    if (page?.documentName !== 'JournalEntryPage' || !['image', 'video'].includes(page.type) || !page.src) return;
    if (!force && !page.testUserPermission(game.user, 'OBSERVER')) return;
    show(page.src, page.title?.show ? page.name : '', page.image?.caption ?? '');
  });

  const refresh = (): void => {
    document.body.classList.toggle('sr-own-images', active());
    if (shown) {
      if (!active()) hide();
      else place(shown.element);
    }
    const stop = readImageStop();
    if (stop.at === lastStop) return;
    lastStop = stop.at;
    if (shown && (stop.src === null || stop.src === shown.src)) hide();
  };
  onStoreChange(refresh);
  refresh();
}

/** On the GM's page: closing the window of an image takes it off the stream too. */
export function followImageWindows(): void {
  /** Images another GM showed us: closing our copy must not hide them. */
  const received = new Set<string>();
  game.socket.on('shareImage', ({ image }: { image?: string } = {}) => { if (image) received.add(image); });
  Hooks.on('closeImagePopout', (app: any) => {
    const { src } = app.options;
    if (received.delete(src) || !game.user.isGM || !observer()) return;
    const { on, withWindow } = readImages();
    if (on && withWindow) void stopImage(src);
  });
}

/** Shows a sample only to the observer. False when nobody would see it. */
export function testImage(): boolean {
  const user = observer();
  if (!user?.active) return false;
  game.socket.emit('shareImage', { image: 'icons/svg/castle.svg', title: 'Showrunner', caption: '', showTitle: true, users: [user.id] });
  return true;
}
