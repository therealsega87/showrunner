import { cleanImages, PAGE, type SharedImages } from '../model.js';
import { testImage } from '../shared-images.js';
import { MODULE_ID, observer, onStoreChange, readImages, stopImage, writeImages } from '../store.js';
import { t } from '../systems/adapter.js';
import { openWindow } from './single.js';

const ID = 'showrunner-images';
let ImagesApp: any = null;
const FIELDS = ['x', 'y', 'width', 'height'] as const;

function define(): any {
  const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
  return class extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: ID, tag: 'form', classes: ['showrunner', 'standard-form'],
      window: { title: 'SHOWRUNNER.Images.Title', icon: 'fa-solid fa-image', resizable: true },
      position: { width: 480, height: 'auto' },
      actions: {
        hide: () => stopImage(null),
        test: () => { if (!testImage()) ui.notifications.warn(t('Images.NoObserver')); },
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/images.hbs` } };

    #stop: (() => void) | null = null;

    constructor(options?: object) {
      const open = openWindow(ID);
      if (open) return open;
      super(options);
    }

    async _prepareContext(): Promise<object> {
      return { images: readImages(), observer: observer()?.name, maxX: PAGE.width, maxY: PAGE.height };
    }

    async _onRender(context: object, options: object): Promise<void> {
      await super._onRender(context, options);
      this.#stop ??= onStoreChange(() => { if (this.rendered) void this.render(); });
      this.element.querySelectorAll('[name]').forEach((input: HTMLInputElement) => input.addEventListener('change', () => void this.save()));
      this.draw(readImages());
      const box = this.element.querySelector('.sr-place-box') as HTMLElement;
      box.addEventListener('pointerdown', (event) => this.drag(event, box));
    }

    _onClose(options: object): void {
      super._onClose(options);
      this.#stop?.();
      this.#stop = null;
    }

    read(): SharedImages {
      const field = (name: string): HTMLInputElement => this.element.querySelector(`[name="${name}"]`);
      return cleanImages({
        ...Object.fromEntries([...FIELDS, 'seconds'].map((name) => [name, field(name).value])),
        ...Object.fromEntries(['on', 'caption', 'withWindow'].map((name) => [name, field(name).checked])),
      });
    }

    save(): Promise<unknown> { return writeImages(this.read()); }

    /** The box on the small screen, in percent so it fits any window. */
    draw(place: SharedImages): void {
      const box = this.element.querySelector('.sr-place-box') as HTMLElement;
      Object.assign(box.style, {
        left: `${place.x / PAGE.width * 100}%`, top: `${place.y / PAGE.height * 100}%`,
        width: `${place.width / PAGE.width * 100}%`, height: `${place.height / PAGE.height * 100}%`,
      });
    }

    /** Drag the box to move it, its corner to resize it. The numbers follow, and are saved at the end. */
    drag(event: PointerEvent, box: HTMLElement): void {
      event.preventDefault();
      const scale = PAGE.width / box.parentElement!.clientWidth;
      const sizing = (event.target as HTMLElement).classList.contains('sr-place-corner');
      const start = this.read();
      const move = (e: PointerEvent): void => {
        const dx = Math.round((e.clientX - event.clientX) * scale), dy = Math.round((e.clientY - event.clientY) * scale);
        const place = cleanImages(sizing
          ? { ...start, width: Math.min(start.width + dx, PAGE.width - start.x), height: Math.min(start.height + dy, PAGE.height - start.y) }
          : { ...start, x: start.x + dx, y: start.y + dy });
        for (const name of FIELDS) this.element.querySelector(`[name="${name}"]`).value = String(place[name]);
        this.draw(place);
      };
      const end = (): void => {
        box.removeEventListener('pointermove', move);
        void this.save();
      };
      box.setPointerCapture(event.pointerId);
      box.addEventListener('pointermove', move);
      box.addEventListener('pointerup', end, { once: true });
    }
  };
}

export function openImages(): any {
  if (!game.user.isGM) return null;
  ImagesApp ??= define();
  return new ImagesApp().render({ force: true });
}

export function registerImagesMenu(): void {
  ImagesApp ??= define();
  game.settings.registerMenu(MODULE_ID, 'images', {
    name: 'SHOWRUNNER.Images.Title', label: 'SHOWRUNNER.Images.Open', hint: 'SHOWRUNNER.Images.Hint', icon: 'fa-solid fa-image', type: ImagesApp, restricted: true,
  });
}
