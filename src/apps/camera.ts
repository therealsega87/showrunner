import { followed } from '../camera.js';
import { FOLLOW, FRAMING, MOVEMENT, sameToken, type Camera } from '../camera-model.js';
import { MODULE_ID, observer, onStoreChange, readCamera, writeCamera } from '../store.js';
import { t } from '../systems/adapter.js';
import { party } from '../avatar.js';
import { openWindow } from './single.js';

const ID = 'showrunner-camera';
let CameraApp: any = null;

function define(): any {
  const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
  return class extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: ID, tag: 'form', classes: ['showrunner', 'standard-form', 'sr-camera'],
      window: { title: 'SHOWRUNNER.Camera.Title', icon: 'fa-solid fa-video', resizable: true },
      position: { width: 420, height: 'auto' },
      actions: {
        settings: () => openSettings(),
        myZoom: () => change((c) => { c.zoom = Math.round(canvas.stage.scale.x * 100); }),
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/camera.hbs` } };

    #stop: (() => void)[] = [];

    constructor(options?: object) {
      const open = openWindow(ID);
      if (open) return open;
      super(options);
    }

    async _prepareContext(): Promise<object> {
      const camera = readCamera();
      const user = observer();
      const options = (values: readonly string[], key: string): object[] => values.map((value) => ({ value, label: t(`Camera.${key}.${value}`) }));
      return {
        camera, blind: user ? party().filter((a) => !a.testUserPermission(user, 'OBSERVER')).map((a) => a.name).join(', ') : '', user: user?.name, online: user?.active,
        follow: options(FOLLOW, 'Follow'), movement: options(MOVEMENT, 'Movement'), framing: options(FRAMING, 'Framing'),
        on: camera.follow !== 'off', byToken: camera.follow === 'tokens',
        glides: camera.movement !== 'cut', hasArea: camera.movement !== 'smooth', fits: camera.framing === 'fit', hasScene: !!canvas?.ready,
        tokens: (canvas?.scene?.tokens.contents ?? []).map((d: any) => ({
          id: d.id, name: d.name, img: d.texture.src, hidden: d.hidden, checked: camera.tokens.some((f) => sameToken(f, followed(d))),
        })).sort((a: any, b: any) => a.name.localeCompare(b.name)),
      };
    }

    async _onRender(context: object, options: object): Promise<void> {
      await super._onRender(context, options);
      if (!this.#stop.length) {
        const draw = (): void => { if (this.rendered) void this.render(); };
        this.#stop.push(onStoreChange(draw));
        for (const name of ['canvasReady', 'createToken', 'deleteToken', 'userConnected']) {
          const id = Hooks.on(name, draw);
          this.#stop.push(() => Hooks.off(name, id));
        }
      }
      this.element.querySelectorAll('[name]').forEach((input: HTMLInputElement) => input.addEventListener('change', () => {
        const { name, value, checked } = input;
        void change((c) => {
          if (name !== 'token') { (c as any)[name] = value; return; }
          const token = canvas.scene?.tokens.get(value);
          if (token) setFollowed(c, token, checked);
        });
      }));
    }

    _onClose(options: object): void {
      super._onClose(options);
      this.#stop.forEach((fn) => fn());
      this.#stop = [];
    }
  };
}

let queue: Promise<unknown> = Promise.resolve();
/** One change at a time, on the latest settings. */
function change(fn: (camera: Camera) => void): Promise<unknown> {
  queue = queue.then(() => {
    const camera = readCamera();
    fn(camera);
    return writeCamera(camera);
  }).catch((error) => console.error('Showrunner | The camera could not be changed', error));
  return queue;
}

function setFollowed(camera: Camera, token: any, on: boolean): void {
  const entry = followed(token);
  camera.tokens = camera.tokens.filter((f) => !sameToken(f, entry));
  if (on) camera.tokens.push(entry);
}

/** Foundry's settings, already on our page. */
export async function openSettings(): Promise<void> {
  const sheet = await game.settings.sheet.render({ force: true });
  sheet.element?.querySelector(`[data-action="tab"][data-tab="${MODULE_ID}"]`)?.click();
}

export function openCamera(): any {
  if (!game.user.isGM) return null;
  CameraApp ??= define();
  return new CameraApp().render({ force: true });
}

/** A camera button on the token's own menu: click it to choose what the OBS camera does. */
export function addTokenMenu(hud: any, element: HTMLElement): void {
  if (!game.user.isGM || element.querySelector('.sr-hud')) return;
  const token = hud.document ?? hud.object?.document;
  const column = element.querySelector('.col.left');
  if (!token || !column) return;
  const isFollowed = (): boolean => { const c = readCamera(); return c.follow === 'tokens' && c.tokens.some((f) => sameToken(f, followed(token))); };
  const box = document.createElement('div');
  box.className = 'sr-hud';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `control-icon${isFollowed() ? ' active' : ''}`;
  button.dataset.tooltip = 'SHOWRUNNER.Camera.Title';
  button.setAttribute('aria-label', t('Camera.Title'));
  button.innerHTML = '<i class="fa-solid fa-video" inert></i>';
  box.append(button);
  column.append(box);
  const item = (key: string, icon: string, onClick: () => unknown, visible: () => boolean = () => true): object =>
    ({ label: t(`Camera.Menu.${key}`), icon: `fa-solid ${icon}`, onClick, visible });
  const mark = (): void => { button.classList.toggle('active', isFollowed()); };
  const run = (fn: (c: Camera) => void) => () => change(fn).then(mark);
  new foundry.applications.ux.ContextMenu.implementation(box, 'button', [
    item('Only', 'fa-crosshairs', run((c) => { c.follow = 'tokens'; c.tokens = [followed(token)]; })),
    item('Add', 'fa-plus', run((c) => { c.follow = 'tokens'; setFollowed(c, token, true); }), () => readCamera().follow === 'tokens' && !isFollowed()),
    item('Remove', 'fa-minus', run((c) => setFollowed(c, token, false)), isFollowed),
    item('Party', 'fa-users', run((c) => { c.follow = 'party'; })),
    item('Turn', 'fa-swords', run((c) => { c.follow = 'turn'; })),
    item('Stop', 'fa-stop', run((c) => { c.follow = 'off'; }), () => readCamera().follow !== 'off'),
    item('Open', 'fa-sliders', openCamera),
  ], { eventName: 'click', fixed: true, jQuery: false });
}

export function registerCameraMenu(): void {
  CameraApp ??= define();
  game.settings.registerMenu(MODULE_ID, 'camera', {
    name: 'SHOWRUNNER.Camera.Title', label: 'SHOWRUNNER.Camera.Open', hint: 'SHOWRUNNER.Camera.Hint', icon: 'fa-solid fa-video', type: CameraApp, restricted: true,
  });
}
