import { cleanCamera, type Camera } from './camera-model.js';
import { History } from './history.js';
import { onAir } from './samples.js';
import { arrange, cleanAvatars, cleanFolder, cleanImages, cleanPage, cleanPlaces, isObject, emptyPage, type Layout, type PageData, type Rect, type SharedImages } from './model.js';

export const MODULE_ID = 'showrunner';
export const DEFAULT_FOLDER = 'showrunner-avatars';
type Listener = () => void;
const listeners = new Set<Listener>();

export function registerStore(): void {
  const onChange = (): void => listeners.forEach((fn) => fn());
  const register = (key: string, data: object): void => game.settings.register(MODULE_ID, key, { scope: 'world', config: false, onChange, ...data });
  const shown = (key: string): object => ({ config: true, name: `SHOWRUNNER.Settings.${key}.Name`, hint: `SHOWRUNNER.Settings.${key}.Hint` });

  // In Foundry's own settings, where only a GM sees them.
  register('observer', { ...shown('Observer'), type: String, default: '', choices: observerChoices });
  // Chosen in the Game View, next to the panels of the other modules.
  register('hideInterface', { type: Boolean, default: false });
  register('alsoHide', { type: String, default: '' });

  register('hiddenPanels', { type: Object, default: {} });
  register('rehearsal', { type: Object, default: {} });
  register('page', { type: Object, default: emptyPage() });
  register('camera', { type: Object, default: cleanCamera(null) });
  register('avatarFolder', { type: String, default: DEFAULT_FOLDER });
  register('avatarPlace', { type: Object, default: {} });
  register('avatars', { type: Object, default: {} });
  register('images', { type: Object, default: {} });
  register('imageStop', { type: Object, default: {} });
  register('sent', { type: Object, default: {} });
  // Only in this browser: the password never reaches the server or the other users.
  register('obs', { scope: 'client', type: Object, default: {} });
  register('setupAlone', { scope: 'client', type: Boolean, default: false });
  // The guides each GM has finished, or does not want to see again.
  register('guides', { scope: 'user', type: Object, default: {} });
  // A new world starts with some sample overlays. Only once: deleted ones must not come back.
  register('greeted', { type: Boolean, default: false });
  // 0.1.0 only, read once by moveOldSettings.
  register('gameView', { type: Object, default: {} });
}

/** Never a GM: their page shows secrets, and they would lose the controls. */
export function observerChoices(): Record<string, string> {
  const users = game.users?.filter((u: any) => !u.isGM) ?? [];
  return { '': game.i18n.localize('SHOWRUNNER.Settings.Observer.None'), ...Object.fromEntries(users.map((u: any) => [u.id, u.name])) };
}

/** Called after any Showrunner setting changes. */
export const onStoreChange = (fn: Listener): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

const get = (key: string): any => game.settings.get(MODULE_ID, key);
const set = (key: string, value: unknown): Promise<unknown> => game.settings.set(MODULE_ID, key, value);

export const readLayout = (): Layout => arrange(cleanPage(get('page')));
/** What goes to OBS and on its page: everything but the samples. */
export const readAir = (): Layout => onAir(readLayout());
export const readCamera = (): Camera => cleanCamera(get('camera'));
export const readAvatarFolder = (): string => cleanFolder(get('avatarFolder')) || DEFAULT_FOLDER;
/** Which part of Foundry's file browser the avatar folder was chosen in. Empty when it was typed. */
export function readAvatarPlace(): { source: string; bucket: string } {
  const raw = get('avatarPlace');
  const p = isObject(raw) ? raw : {};
  return { source: typeof p.source === 'string' ? p.source : '', bucket: typeof p.bucket === 'string' ? p.bucket : '' };
}
export const readAvatars = (): Record<string, string> => cleanAvatars(get('avatars'));
export const readHiding = (): { on: boolean; also: string } => ({ on: get('hideInterface') === true, also: String(get('alsoHide') ?? '').trim() });
export const writeObserver = (id: string): Promise<unknown> => set('observer', id);
export const writeHiding = (on: boolean): Promise<unknown> => set('hideInterface', on);
export const writeAlsoHide = (also: string): Promise<unknown> => set('alsoHide', also);
/** Whether the setup window opens by itself when something is missing. Each GM decides for itself. */
export const readSetupAlone = (): boolean => get('setupAlone') === true;
export const writeSetupAlone = (on: boolean): Promise<unknown> => set('setupAlone', on);
/** The panels of other modules ticked by the GM. */
export function readHiddenPanels(): string[] {
  const raw = get('hiddenPanels');
  const list = isObject(raw) ? raw.list : null;
  return Array.isArray(list) ? list.filter((s): s is string => typeof s === 'string' && !!s) : [];
}
export const writeHiddenPanels = (list: string[]): Promise<unknown> => set('hiddenPanels', { list });

export const readGuides = (): Record<string, unknown> => { const raw = get('guides'); return isObject(raw) ? raw : {}; };
export const endGuide = (id: string): Promise<unknown> => set('guides', { ...readGuides(), [id]: true });
export const forgetGuides = (): Promise<unknown> => set('guides', {});

export const readGreeted = (): boolean => get('greeted') === true;
export const writeGreeted = (): Promise<unknown> => set('greeted', true);

/** When the GM last asked to try the bars. */
export const readRehearsal = (): number => { const raw = get('rehearsal'); return isObject(raw) ? Number(raw.at) || 0 : 0; };
export const startRehearsal = (): Promise<unknown> => set('rehearsal', { at: Date.now() });

export const observer = (): any => {
  const user = game.users?.get(get('observer'));
  return user && !user.isGM ? user : null;
};
/** True on the page of the user OBS logs in with. */
export const isObserver = (): boolean => !!game.user && observer()?.id === game.user.id;

/** Only a GM can write: Foundry rejects world settings from anyone else. */
export async function writePage(data: PageData): Promise<Layout> {
  const layout = arrange(cleanPage(data));
  await set('page', layout.data);
  return layout;
}

let queue: Promise<unknown> = Promise.resolve();
const inLine = <T>(job: () => Promise<T>): Promise<T> => {
  const next = queue.then(job);
  queue = next.catch(() => undefined);
  return next;
};

/** What the overlays were, in this window of Foundry only. The order of the places changes by itself, and means nothing. */
const history = new History<PageData>((data) => JSON.stringify([data.blocks, Object.entries(data.places).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, r]) => [key, r.x, r.y, r.width, r.height])]));
export const pageHistory = (): { undo: boolean; redo: boolean } => ({ undo: history.canUndo, redo: history.canRedo });

/** One change at a time, each on the latest data: two quick edits, or two windows, must not undo each other. */
export const changePage = (fn: (data: PageData) => void): Promise<Layout> => inLine(async () => {
  const before = readLayout().data;
  const data = foundry.utils.deepClone(before) as PageData;
  fn(data);
  const layout = arrange(cleanPage(data));
  // Before saving: that draws the windows again, and they show whether there is a way back.
  history.add(before, layout.data);
  return writePage(layout.data).then(() => layout);
});

/** false: the overlays were changed elsewhere in the meantime, and going back would lose that. */
export const stepPage = (way: 'undo' | 'redo'): Promise<boolean> => inLine(async () => {
  const { data } = readLayout();
  const target = history.step(way, data);
  if (!target) return false;
  await writePage({ ...foundry.utils.deepClone(target), refresh: data.refresh });
  return true;
});

/** worked: when OBS last answered. Showrunner does not stay connected. */
export interface ObsSettings { address: string; password: string; map: boolean; worked: number }
export function readObs(): ObsSettings {
  const raw = get('obs');
  const o = isObject(raw) ? raw : {};
  const text = (v: unknown, fallback = ''): string => (typeof v === 'string' && v ? v : fallback);
  return { address: text(o.address, '127.0.0.1:4455'), password: text(o.password), map: o.map !== false, worked: Number(o.worked) || 0 };
}
export const writeObs = (obs: ObsSettings): Promise<unknown> => set('obs', obs);

/** What this world last sent to OBS. In the world, because two campaigns may share the same OBS. */
export interface Sent {
  /** Where the pieces were. */
  places: Record<string, Rect>;
  /** The scenes this world may touch, the last one used first. */
  scenes: string[];
  at: number;
}
export function readSent(): Sent {
  const raw = get('sent');
  const s = isObject(raw) ? raw : {};
  return { places: cleanPlaces(s.places), scenes: Array.isArray(s.scenes) ? s.scenes.filter((n): n is string => typeof n === 'string') : [], at: Number(s.at) || 0 };
}
export const writeSent = (sent: Sent): Promise<unknown> => set('sent', sent);

export const writeCamera = (camera: Camera): Promise<unknown> => set('camera', cleanCamera(camera));
export async function writeAvatarFolder(folder: string, source = '', bucket = ''): Promise<void> {
  await set('avatarPlace', { source, bucket });
  await set('avatarFolder', cleanFolder(folder) || DEFAULT_FOLDER);
}
export async function writeAvatars(avatars: Record<string, string>): Promise<void> {
  if (JSON.stringify(readAvatars()) !== JSON.stringify(avatars)) await set('avatars', avatars);
}

export const readImages = (): SharedImages => cleanImages(get('images'));
export const writeImages = (images: SharedImages): Promise<unknown> => set('images', cleanImages(images));

/** The GM's request to hide an image. src null: whatever is shown. */
export interface ImageStop { src: string | null; at: number }
export function readImageStop(): ImageStop {
  const raw = get('imageStop');
  const s = isObject(raw) ? raw : {};
  return { src: typeof s.src === 'string' ? s.src : null, at: Number(s.at) || 0 };
}
export const stopImage = (src: string | null): Promise<unknown> => set('imageStop', { src, at: Date.now() });

/** Keeps the choice made in 0.1.0, whose Game View box is now in the settings. */
export async function moveOldSettings(): Promise<void> {
  const old = get('gameView');
  if (!old?.userId) return;
  if (!get('observer') && game.users.get(old.userId)?.isGM === false) {
    await set('observer', old.userId);
    await set('hideInterface', old.clean !== false);
    if (old.hide) await set('alsoHide', old.hide);
  }
  await set('gameView', {});
}
