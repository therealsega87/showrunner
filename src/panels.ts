import { isObserver, MODULE_ID, observer, readHiding } from './store.js';

/** Something another module draws on the observer's page. */
export interface Panel { selector: string; label: string }

/** Foundry's own parts and ours: they are hidden, or kept, by Hide Foundry Interface. */
const KNOWN = 'script, style, link, template, #interface, #hud, #board, #measurement, #pause, #notifications, #tooltip, #fast-tooltip, #context-menu, #camera-views, #ui-left, #ui-middle, #ui-right, #ui-top, #ui-bottom, #loading, .sr-shared-image, .application';

/** An id that changes at every start cannot be remembered. */
const stable = (id: string): boolean => /^[a-z][\w-]*$/i.test(id) && !/\d{3,}|[A-Za-z0-9]{16}/.test(id);

function panelOf(element: HTMLElement): Panel | null {
  const classes = [...element.classList].filter((c) => /^[a-z][\w-]*$/i.test(c) && !/^(themed|theme-|flex|active|hidden|visible)/.test(c));
  const selector = stable(element.id) ? `#${element.id}` : classes.length ? `.${classes.slice(0, 2).join('.')}` : '';
  if (!selector) return null;
  const title = foundry.applications.instances?.get(element.id)?.title;
  return { selector, label: (typeof title === 'string' && title.trim()) || selector.slice(1).replace(/[-_.]+/g, ' ') };
}

function visiblePanels(): Panel[] {
  const found = new Map<string, Panel>();
  for (const element of document.querySelectorAll<HTMLElement>('body > *, #interface > *')) {
    if (element.matches(KNOWN)) continue;
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    if (box.width * box.height < 100 || style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
    const panel = panelOf(element);
    if (panel) found.set(panel.selector, panel);
  }
  return [...found.values()].slice(0, 40);
}

/** On the observer's page: tells the GM what is still visible, in the only place a player may write. */
export function reportPanels(): void {
  let timer = 0;
  const report = async (): Promise<void> => {
    if (!isObserver() || !readHiding().on) return;
    const now = visiblePanels();
    const known = seenPanels();
    const all = [...known, ...now.filter((p) => !known.some((k) => k.selector === p.selector))].slice(-40);
    if (all.length === known.length) return;
    try { await game.user.setFlag(MODULE_ID, 'panels', all); } catch (error) { console.warn('Showrunner | Panels not reported', error); }
  };
  const later = (): void => { clearTimeout(timer); timer = window.setTimeout(() => void report(), 2500); };
  for (const name of ['renderApplicationV2', 'renderApplicationV1', 'canvasReady', 'combatStart']) Hooks.on(name, later);
  later();
}

export function seenPanels(): Panel[] {
  const list = observer()?.getFlag(MODULE_ID, 'panels');
  return Array.isArray(list) ? list.filter((p) => typeof p?.selector === 'string' && typeof p?.label === 'string') : [];
}
