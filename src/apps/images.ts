import { cleanImages, PAGE, type SharedImages } from '../model.js';
import { testImage } from '../shared-images.js';
import { MODULE_ID, observer, onStoreChange, readImages, stopImage, writeImages } from '../store.js';
import { t } from '../systems/adapter.js';
import { PARTIALS } from './look.js';
import { openWindow } from './single.js';

const ID = 'showrunner-images';
let ImagesApp: any = null;
const FIELDS = ['x', 'y', 'width', 'height'] as const;

/** What images-form.hbs needs: in its own window, and in the Game View. */
export const imagesContext = (): object => ({ images: readImages(), maxX: PAGE.width, maxY: PAGE.height });

export const imageActions = {
  hideImage: () => stopImage(null),
  testImage: () => { if (!testImage()) ui.notifications.warn(t('Images.NoObserver')); },
};

export function bindImages(root: HTMLElement): void {
  const field = (name: string): HTMLInputElement => root.querySelector(`[name="${name}"]`)!;
  const box = root.querySelector('.sr-place-box') as HTMLElement;
  const read = (): SharedImages => cleanImages({
    ...Object.fromEntries([...FIELDS, 'seconds'].map((name) => [name, field(name).value])),
    ...Object.fromEntries(['on', 'caption', 'withWindow'].map((name) => [name, field(name).checked])),
  });
  /** The box on the small screen, in percent so it fits any window. */
  const draw = (place: SharedImages): void => {
    Object.assign(box.style, {
      left: `${place.x / PAGE.width * 100}%`, top: `${place.y / PAGE.height * 100}%`,
      width: `${place.width / PAGE.width * 100}%`, height: `${place.height / PAGE.height * 100}%`,
    });
  };
  root.querySelectorAll('[name]').forEach((input) => input.addEventListener('change', () => void writeImages(read())));
  draw(readImages());
  // Drag the box to move it, its corner to resize it. The numbers follow, and are saved at the end.
  box.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const scale = PAGE.width / box.parentElement!.clientWidth;
    const sizing = (event.target as HTMLElement).classList.contains('sr-place-corner');
    const start = read();
    const move = (e: PointerEvent): void => {
      const dx = Math.round((e.clientX - event.clientX) * scale), dy = Math.round((e.clientY - event.clientY) * scale);
      const place = cleanImages(sizing
        ? { ...start, width: Math.min(start.width + dx, PAGE.width - start.x), height: Math.min(start.height + dy, PAGE.height - start.y) }
        : { ...start, x: start.x + dx, y: start.y + dy });
      for (const name of FIELDS) field(name).value = String(place[name]);
      draw(place);
    };
    box.setPointerCapture(event.pointerId);
    box.addEventListener('pointermove', move);
    box.addEventListener('pointerup', () => { box.removeEventListener('pointermove', move); void writeImages(read()); }, { once: true });
  });
}

function define(): any {
  const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
  return class extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: ID, tag: 'form', classes: ['showrunner', 'standard-form'],
      window: { title: 'SHOWRUNNER.Images.Title', icon: 'fa-solid fa-image', resizable: true },
      position: { width: 460, height: 'auto' },
      actions: imageActions,
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/images.hbs`, templates: PARTIALS } };

    #stop: (() => void) | null = null;

    constructor(options?: object) {
      const open = openWindow(ID);
      if (open) return open;
      super(options);
    }

    async _prepareContext(): Promise<object> { return { ...imagesContext(), observer: observer()?.name }; }

    async _onRender(context: object, options: object): Promise<void> {
      await super._onRender(context, options);
      this.#stop ??= onStoreChange(() => { if (this.rendered) void this.render(); });
      bindImages(this.element);
    }

    _onClose(options: object): void {
      super._onClose(options);
      this.#stop?.();
      this.#stop = null;
    }
  };
}

export function openImages(): any {
  if (!game.user.isGM) return null;
  ImagesApp ??= define();
  return new ImagesApp().render({ force: true });
}
