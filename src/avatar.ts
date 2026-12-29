import { avatarFile } from './model.js';
import { readAvatarFolder } from './store.js';

const found = new Map<string, Promise<string | null>>();
let stamp = Date.now();

/** Looks for the files again, also when one was replaced under the same name. */
export function forgetAvatars(): void {
  found.clear();
  stamp = Date.now();
}

/** The custom image of a character, or null when the folder has none. The OBS user needs no file permission. */
export function customAvatar(actor: any): Promise<string | null> {
  const path = [...readAvatarFolder().split('/'), avatarFile(actor.name ?? '')].map(encodeURIComponent).join('/');
  let result = found.get(path);
  if (!result) {
    const url = `${foundry.utils.getRoute(path)}?${stamp}`;
    result = fetch(url, { method: 'HEAD' }).then((r) => (r.ok ? url : null), () => null);
    found.set(path, result);
  }
  return result;
}

/** GM only. Makes the folder the first time, so there is a place to drop the images. */
export async function ensureAvatarFolder(): Promise<void> {
  const picker = foundry.applications.apps.FilePicker.implementation;
  const folder = readAvatarFolder();
  try {
    await picker.browse('data', folder);
  } catch {
    try { await picker.createDirectory('data', folder, { notify: false }); } catch (error) { console.warn(`Showrunner | Could not create the folder "${folder}"`, error); }
  }
}
