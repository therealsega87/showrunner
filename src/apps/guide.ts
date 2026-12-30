import { endGuide, forgetGuides, readGuides } from '../store.js';
import { t } from '../systems/adapter.js';

/** The steps of each guide, and what they point to. A step whose part is not in the window is left out. */
export const GUIDES = {
  overlays: { welcome: '', samples: '.sr-sample-note', add: '[data-action="addOverlay"]', list: '.sr-list', preview: '.sr-preview', tools: '.sr-middle > .sr-tools', options: '.sr-right', files: '.sr-bottom', send: '.sr-footer' },
  game: { welcome: '', observer: '[data-guide="observer"]', hide: '[data-guide="hide"]', camera: '.sr-camera-form', images: '.sr-images-form' },
  obs: { welcome: '', connection: '[data-guide="connection"]', target: '[data-guide="target"]', manual: '[data-guide="manual"]', send: '.sr-footer' },
  card: { welcome: '', add: '[data-action="addOpen"]', layers: '.sr-list', stage: '.sr-stage', options: '.sr-right', states: '[data-guide="states"]', only: '[data-guide="only"]', whole: '.sr-bottom' },
  setup: { welcome: '', steps: '.sr-steps-list', alone: '[data-guide="alone"]' },
} as const;
export type GuideId = keyof typeof GUIDES;

const GAP = 6;
let running = false;
export const guideOpen = (): boolean => running;

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] => {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
};
const frame = (): Promise<unknown> => new Promise((done) => { requestAnimationFrame(done); });

/** The window, and the guides it has already offered since it was opened. */
interface Host { element: HTMLElement; rendered: boolean; minimized: boolean; offered: Set<string>; maximize(): Promise<unknown>; bringToFront(): void; prepare?(): Promise<unknown> }

/** The first time a window is opened. It comes back at the next opening, until it is finished or turned off. */
export async function offerGuide(id: GuideId, host: Host): Promise<void> {
  if (running || host.offered.has(id) || readGuides()[id]) return;
  host.offered.add(id);
  await showGuide(id, host);
}

/** From the settings: every window explains itself again. */
export async function restartGuides(): Promise<void> {
  await forgetGuides();
  for (const app of foundry.applications.instances.values()) app.offered?.clear?.();
}

export async function showGuide(id: GuideId, host: Host): Promise<void> {
  if (running) return;
  running = true;
  try {
    if (host.minimized) await host.maximize();
    host.bringToFront();
    await host.prepare?.();
    // The preview and the columns take their size after the window is drawn.
    await frame();
    await frame();
    if (await run(id, host)) await endGuide(id);
  } finally {
    running = false;
  }
}

/** true: do not show it again. */
function run(id: GuideId, host: Host): Promise<boolean> {
  const find = (selector: string): HTMLElement | null => (selector ? host.element?.querySelector<HTMLElement>(selector) ?? null : null);
  const steps = Object.entries(GUIDES[id]).filter(([, selector]) => !selector || find(selector)?.checkVisibility());
  // A modal dialog is above every window, and nothing under it can be clicked by mistake.
  const dialog = make('dialog', 'showrunner sr-tour');
  const hole = make('div', 'sr-tour-hole');
  const card = make('div', 'sr-tour-card');
  const count = make('small');
  const title = make('h3');
  const text = make('p');
  title.id = 'sr-tour-title';
  text.id = 'sr-tour-text';
  dialog.setAttribute('aria-labelledby', title.id);
  dialog.setAttribute('aria-describedby', text.id);
  card.append(count, title, text);
  const bar = make('div', 'sr-tour-bar');
  const label = make('label', 'checkbox');
  const never = make('input');
  never.type = 'checkbox';
  label.append(never, make('span', '', t('Guide.Never')));
  const button = (key: string, className: string, run: () => void): HTMLButtonElement => {
    const b = make('button', className, t(key));
    b.type = 'button';
    b.addEventListener('click', run);
    bar.append(b);
    return b;
  };
  bar.append(label);
  let at = 0;
  let back: HTMLButtonElement, skip: HTMLButtonElement, next: HTMLButtonElement;
  const place = (): void => {
    const target = find(steps[at][1]);
    card.classList.toggle('sr-tour-center', !target);
    hole.classList.toggle('sr-tour-none', !target);
    bar.classList.remove('sr-tour-up');
    if (!target) { hole.removeAttribute('style'); card.removeAttribute('style'); return; }
    const box = target.getBoundingClientRect();
    const left = Math.max(2, box.left - GAP), top = Math.max(2, box.top - GAP);
    const right = Math.min(innerWidth - 2, box.right + GAP), bottom = Math.min(innerHeight - 2, box.bottom + GAP);
    Object.assign(hole.style, { left: `${left}px`, top: `${top}px`, width: `${right - left}px`, height: `${bottom - top}px` });
    // The buttons stay in their corner, unless they would cover what is being explained.
    const buttons = bar.getBoundingClientRect();
    const covered = right > buttons.left && bottom > buttons.top + 24;
    bar.classList.toggle('sr-tour-up', covered);
    const floor = covered ? innerHeight - 12 : buttons.top - 12;
    const { width, height } = card.getBoundingClientRect();
    const middle = Math.max(12, Math.min(floor - height, (top + bottom - height) / 2));
    const centre = Math.max(12, Math.min(innerWidth - width - 12, (left + right - width) / 2));
    const spots = [
      { room: innerWidth - right - width, x: right + 14, y: middle }, { room: left - width, x: left - width - 14, y: middle },
      { room: floor - bottom - height, x: centre, y: bottom + 14 }, { room: top - height, x: centre, y: top - height - 14 },
    ];
    // Beside it when there is room, else over it.
    const spot = spots.find((s) => s.room >= 26) ?? { x: centre, y: Math.max(12, floor - height - 12) };
    Object.assign(card.style, { left: `${spot.x}px`, top: `${spot.y}px` });
  };
  const show = (): void => {
    const [key, selector] = steps[at];
    count.textContent = `${at + 1} / ${steps.length}`;
    title.textContent = t(`Guide.${id}.${key}.Title`);
    text.textContent = t(`Guide.${id}.${key}.Text`);
    find(selector)?.scrollIntoView({ block: 'nearest' });
    back.disabled = at === 0;
    const last = at === steps.length - 1;
    next.textContent = t(last ? 'Guide.Done' : 'Guide.Next');
    skip.hidden = last;
    place();
    next.focus();
  };
  return new Promise((done) => {
    const end = (finished: boolean): void => {
      clearInterval(timer);
      window.removeEventListener('resize', place);
      dialog.close();
      dialog.remove();
      done(finished || never.checked);
    };
    const move = (step: number): void => {
      if (at + step >= steps.length) end(true);
      else if (at + step >= 0) { at += step; show(); }
    };
    back = button('Guide.Back', '', () => move(-1));
    skip = button('Guide.Skip', '', () => end(false));
    next = button('Guide.Next', 'bright', () => move(1));
    // The window is drawn again when something changes, and may be moved by another module or closed.
    const timer = window.setInterval(() => { if (host.rendered && host.element?.isConnected) place(); else end(false); }, 250);
    window.addEventListener('resize', place);
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); end(false); });
    // Foundry would move tokens or pause the game.
    dialog.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); move(event.key === 'ArrowRight' ? 1 : -1); }
    });
    dialog.append(hole, card, bar);
    document.body.append(dialog);
    dialog.showModal();
    show();
  });
}
