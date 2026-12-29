import { arrange, cleanFolder, cleanGameView, cleanPage, emptyPage, type GameView, type Layout, type PageData } from './model.js';

export const MODULE_ID = 'showrunner';
const PAGE_KEY = 'page';
const GAME_KEY = 'gameView';
const FOLDER_KEY = 'avatarFolder';
export const DEFAULT_FOLDER = 'showrunner-avatars';
type Listener = () => void;
const listeners = new Set<Listener>();

export function registerStore(): void {
  const onChange = (): void => listeners.forEach((fn) => fn());
  const common = { scope: 'world', config: false, onChange };
  game.settings.register(MODULE_ID, PAGE_KEY, { ...common, type: Object, default: emptyPage() });
  game.settings.register(MODULE_ID, GAME_KEY, { ...common, type: Object, default: cleanGameView(null) });
  game.settings.register(MODULE_ID, FOLDER_KEY, { ...common, type: String, default: DEFAULT_FOLDER });
}

/** Called after any Showrunner setting changes. */
export const onStoreChange = (fn: Listener): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const readLayout = (): Layout => arrange(cleanPage(game.settings.get(MODULE_ID, PAGE_KEY)));
export const readGameView = (): GameView => cleanGameView(game.settings.get(MODULE_ID, GAME_KEY));
export const readAvatarFolder = (): string => cleanFolder(game.settings.get(MODULE_ID, FOLDER_KEY)) || DEFAULT_FOLDER;

/** Only a GM can write: Foundry rejects world settings from anyone else. */
export async function writePage(data: PageData): Promise<Layout> {
  const layout = arrange(cleanPage(data));
  await game.settings.set(MODULE_ID, PAGE_KEY, layout.data);
  return layout;
}
export const writeGameView = (view: GameView): Promise<unknown> => game.settings.set(MODULE_ID, GAME_KEY, cleanGameView(view));
export const writeAvatarFolder = (folder: string): Promise<unknown> => game.settings.set(MODULE_ID, FOLDER_KEY, cleanFolder(folder) || DEFAULT_FOLDER);
