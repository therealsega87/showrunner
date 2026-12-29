import { arrange, cleanPage, emptyPage, type Layout, type PageData } from './model.js';

export const MODULE_ID = 'showrunner';
const KEY = 'page';
type Listener = () => void;
const listeners = new Set<Listener>();

export function registerStore(): void {
  game.settings.register(MODULE_ID, KEY, {
    scope: 'world', config: false, type: Object, default: emptyPage(),
    onChange: () => listeners.forEach((fn) => fn()),
  });
}

export const onPageChange = (fn: Listener): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const readLayout = (): Layout => arrange(cleanPage(game.settings.get(MODULE_ID, KEY)));

/** Only a GM can write: Foundry rejects world settings from anyone else. */
export async function writePage(data: PageData): Promise<Layout> {
  const layout = arrange(cleanPage(data));
  await game.settings.set(MODULE_ID, KEY, layout.data);
  return layout;
}
