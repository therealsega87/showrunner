import { matchAvatars } from './model.js';
import { DEFAULT_FOLDER, observer, readAvatarFolder, readAvatars, readLayout, writeAvatars } from './store.js';

/** The custom image of a character. The number makes OBS load a file again when it was replaced under the same name. */
export function customAvatar(actor: any, refresh: number): string | null {
  const path = readAvatars()[actor.id];
  return path ? `${path}?${refresh}` : null;
}

/** The players' characters: the assigned ones, or every character a player owns when none is assigned. */
export function party(): any[] {
  const watching = observer()?.id;
  const players = game.users.filter((u: any) => !u.isGM && u.id !== watching);
  const assigned = players.filter((u: any) => u.character).map((u: any) => u.character);
  if (assigned.length) return [...new Set(assigned)];
  const characters = game.actors.filter((a: any) => a.type === 'character' && a.hasPlayerOwner);
  // What only the observer owns is not a player's character, unless there is nothing else.
  const played = characters.filter((a: any) => players.some((u: any) => a.testUserPermission(u, 'OWNER')));
  return played.length ? played : characters;
}

let folderFound = true;
export const avatarFolderFound = (): boolean => folderFound;

async function filesIn(folder: string): Promise<string[] | null> {
  const picker = foundry.applications.apps.FilePicker.implementation;
  for (const source of ['data', 'public']) {
    try { return (await picker.browse(source, folder)).files; } catch { /* Try the next place. */ }
  }
  if (folder === DEFAULT_FOLDER) {
    try { await picker.createDirectory('data', folder, { notify: false }); return []; } catch { /* Reported as not found. */ }
  }
  return null;
}

/** GM only: looks in the folder and saves what it finds, because the OBS user may not be allowed to browse files. */
export async function scanAvatars(): Promise<void> {
  const files = await filesIn(readAvatarFolder());
  folderFound = files !== null;
  // The server may just be busy: images on air must not disappear for that.
  if (!files) return;
  const shown = readLayout().data.blocks.flatMap((b) => b.actors).map((id) => game.actors.get(id)).filter(Boolean);
  const actors = [...new Set([...party(), ...shown])].map((a: any) => ({ id: a.id, name: a.name }));
  await writeAvatars(matchAvatars(actors, files));
}
