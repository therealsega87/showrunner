import { loadFonts } from './fonts.js';
import { followRehearsal } from './rehearsal.js';
import { type Piece } from './model.js';
import { fadeMessages, hear, patchData, renderPiece, showCurrentTurn, showLastMessages } from './render.js';
import { onStoreChange, readAvatars, readAir } from './store.js';

/** /stream?showrunner is ours. A plain /stream stays Foundry's, so other modules keep working. */
export const isOurPage = (): boolean => game.view === 'stream' && new URLSearchParams(location.search).has('showrunner');

export function startStreamPage(): void {
  document.body.classList.add('sr-page');
  // Foundry updates its combat tracker before telling the modules, and this page has none: without a stand-in it stops
  // with an error when a fight is created or activated, and the turn never gets here.
  ui.combat ??= { viewed: null, render: async () => undefined };
  const host = document.createElement('div');
  host.id = 'sr-host';
  if (new URLSearchParams(location.search).has('guides')) host.classList.add('sr-guides');
  document.body.append(host);

  let refresh = -1;
  let everything = true;
  let scheduled = false;
  let running = false;
  const dirty = new Set<string>();
  /** How each piece was set up when last drawn: a still piece must not change because another one did. */
  const drawn = new Map<string, string>();

  /** Many changes arrive together (a hit, its message, its effects): draw them once. */
  const schedule = (): void => {
    if (scheduled || running) return;
    scheduled = true;
    setTimeout(() => void draw(), 30);
  };

  async function draw(): Promise<void> {
    scheduled = false;
    running = true;
    const { data, pieces } = readAir();
    const avatars = readAvatars();
    const setup = (piece: Piece): string => JSON.stringify([piece, (piece.block.fields.includes('avatar') || piece.block.items.some((i) => i.field === 'avatar')) ? avatars[piece.actorId ?? ''] : '']);
    const all = everything;
    const touched = new Set(dirty);
    const refreshed = data.refresh !== refresh;
    everything = false;
    dirty.clear();
    refresh = data.refresh;

    const wanted = (piece: Piece): boolean => {
      if (refreshed || !find(piece.key) || drawn.get(piece.key) !== setup(piece)) return true;
      return piece.block.live && touched.has(piece.actorId ?? piece.block.kind);
    };
    try {
      if (all) for (const old of [...host.children]) if (!pieces.some((p) => p.key === (old as HTMLElement).dataset.piece)) old.remove();
      for (const piece of pieces.filter(wanted)) {
        let next: HTMLElement;
        try {
          next = await renderPiece(piece, data.refresh, { onAir: true });
        } catch (error) {
          // One broken piece must not take the others off the air.
          console.error(`Showrunner | "${piece.block.name}" could not be drawn`, error);
          continue;
        }
        const same = drawn.get(piece.key) === setup(piece);
        drawn.set(piece.key, setup(piece));
        const old = find(piece.key);
        if (old && same && piece.actorId && patchData(old, next)) continue;
        if (old) old.replaceWith(next);
        else host.append(next);
        if (piece.block.kind === 'chat') { showLastMessages(next); fadeMessages(next, piece); }
        if (piece.block.kind === 'turns') showCurrentTurn(next);
      }
    } catch (error) {
      console.error('Showrunner | The page could not be updated', error);
    } finally {
      running = false;
      if (everything || dirty.size) schedule();
    }
  }

  const find = (key: string): HTMLElement | null => host.querySelector(`[data-piece="${CSS.escape(key)}"]`);
  const mark = (name: string | undefined): void => {
    if (!name) return;
    dirty.add(name);
    schedule();
  };
  /** An unlinked token has its own actor: it must not repaint the original character. */
  const markActor = (actor: any): void => { if (actor?.documentName === 'Actor' && !actor.isToken) mark(actor.id); };

  /** The turn order, and the cards: one lights up and another goes back to normal. */
  const markTurn = (): void => {
    mark('turns');
    for (const { block, actorId } of readAir().pieces) if (block.kind === 'card') mark(actorId ?? undefined);
  };

  for (const name of ['createActor', 'updateActor', 'deleteActor']) Hooks.on(name, markActor);
  // The player's name can be on a piece, and it changes with the user or with the character assigned to it.
  Hooks.on('updateUser', () => { for (const { actorId } of readAir().pieces) mark(actorId ?? undefined); });
  Hooks.on('createChatMessage', (message: any) => hear(message.id));
  Hooks.on('updateChatMessage', (message: any, change: any) => { if (change.rolls) hear(message.id); });
  for (const action of ['create', 'update', 'delete']) {
    Hooks.on(`${action}Item`, (item: any) => markActor(item.actor));
    Hooks.on(`${action}ActiveEffect`, (effect: any) => markActor(effect.parent?.documentName === 'Item' ? effect.parent.actor : effect.parent));
    Hooks.on(`${action}ChatMessage`, () => mark('chat'));
    Hooks.on(`${action}Combat`, markTurn);
    Hooks.on(`${action}Combatant`, markTurn);
    Hooks.on(`${action}CombatantGroup`, markTurn);
    // A monster marked as dead has an actor of its own, that no other piece follows.
    Hooks.on(`${action}ActiveEffect`, (effect: any) => { if (effect.statuses?.has(CONFIG.specialStatusEffects?.DEFEATED ?? 'dead')) mark('turns'); });
  }
  followRehearsal(() => { for (const { actorId } of readAir().pieces) mark(actorId ?? undefined); });
  onStoreChange(() => { everything = true; schedule(); });
  schedule();
  // The text takes the font by itself when it arrives, but the chat may have grown.
  loadFonts().then(() => host.querySelectorAll<HTMLElement>('.sr-chat').forEach(showLastMessages), (error) => console.warn('Showrunner | Fonts not loaded', error));
}
