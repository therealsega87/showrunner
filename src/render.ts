import { customAvatar } from './avatar.js';
import type { Piece } from './model.js';
import { PATH_PREFIX } from './systems/adapter.js';
import { adapter } from './systems/index.js';
import { isPublic } from './secrets.js';

const make = (tag: string, className: string, text?: string): HTMLElement => {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

/** Fills a piece. The editor preview and the OBS page both call this, so they cannot differ. */
export async function renderPiece(piece: Piece, refresh = 0): Promise<HTMLElement> {
  const { block } = piece;
  const { style } = block;
  const element = make('div', `sr-piece sr-${block.kind} sr-box-${style.box} sr-labels-${style.labels} sr-align-${style.align}`);
  element.dataset.piece = piece.key;
  Object.assign(element.style, {
    left: `${piece.x}px`, top: `${piece.y}px`, width: `${piece.width}px`, height: `${piece.height}px`,
    fontFamily: `"${style.font.replace(/"/g, '')}", sans-serif`, fontSize: `${style.size}px`, color: style.color,
  });
  if (block.kind === 'data') renderData(element, piece, refresh);
  if (block.kind === 'text') element.append(make('div', 'sr-text', block.text));
  if (block.kind === 'turns') renderTurns(element);
  if (block.kind === 'chat') {
    // Foundry and the systems style messages only inside a "chat-log".
    element.classList.add('chat-log');
    await renderChat(element, piece);
  }
  return element;
}

function renderData(element: HTMLElement, piece: Piece, refresh: number): void {
  const actor = game.actors.get(piece.actorId);
  if (!actor) return;
  const system = adapter();
  const known = new Map(system.fields().map((f) => [f.id, f]));
  element.style.gridTemplateColumns = `repeat(${piece.block.style.columns}, minmax(0, 1fr))`;
  for (const id of piece.block.fields) {
    const value = system.read(actor, id);
    if (!value) continue;
    const cell = make('div', 'sr-cell');
    cell.dataset.field = id;
    if (value.image) {
      const img = document.createElement('img');
      img.src = (id === 'avatar' && customAvatar(actor, refresh)) || value.image;
      img.alt = '';
      cell.classList.add('sr-image');
      cell.append(img);
    } else if (value.ratio !== undefined) {
      const track = make('div', 'sr-bar');
      track.dataset.level = value.ratio > 0.5 ? 'high' : value.ratio > 0.25 ? 'middle' : 'low';
      const fill = make('div', 'sr-fill');
      fill.style.width = `${value.ratio * 100}%`;
      track.append(fill);
      cell.append(track);
    } else {
      if (piece.block.style.labels !== 'none' && id !== 'name') {
        cell.append(make('span', 'sr-label', known.get(id)?.short ?? id.slice(PATH_PREFIX.length).split('.').pop() ?? ''));
      }
      cell.append(make('span', 'sr-value', value.text ?? ''));
    }
    element.append(cell);
  }
  // Images take the room that is left, whatever their real size. Text and bars keep theirs.
  const cells = [...element.children];
  const { columns } = piece.block.style;
  if (cells.some((c) => c.classList.contains('sr-image'))) {
    const rows = Array.from({ length: Math.ceil(cells.length / columns) }, (_, i) => cells.slice(i * columns, (i + 1) * columns));
    element.style.gridTemplateRows = rows.map((row) => (row.some((c) => c.classList.contains('sr-image')) ? 'minmax(0, 1fr)' : 'auto')).join(' ');
  }
}

/** Shows the newest messages. Pictures arrive later and push the text down, so it checks again after each one. */
export function showLastMessages(chat: HTMLElement): void {
  const down = (): void => { chat.scrollTop = chat.scrollHeight; };
  down();
  chat.querySelectorAll('img').forEach((img) => { if (!img.complete) img.addEventListener('load', down, { once: true }); });
}

/** Brings a drawn data piece up to date without rebuilding it, so bars slide and images do not blink. */
export function patchData(old: HTMLElement, next: HTMLElement): boolean {
  const before = [...old.children] as HTMLElement[];
  const after = [...next.children] as HTMLElement[];
  if (before.length !== after.length || before.some((c, i) => c.dataset.field !== after[i].dataset.field || c.className !== after[i].className)) return false;
  before.forEach((cell, i) => {
    const fill = cell.querySelector<HTMLElement>('.sr-fill');
    const newFill = after[i].querySelector<HTMLElement>('.sr-fill');
    if (fill && newFill) {
      fill.style.width = newFill.style.width;
      fill.parentElement!.dataset.level = newFill.parentElement!.dataset.level;
    } else if (!cell.isEqualNode(after[i])) cell.replaceChildren(...after[i].childNodes);
  });
  return true;
}

function renderTurns(element: HTMLElement): void {
  const combat = game.combats?.find((c: any) => c.active && c.started);
  if (!combat) return;
  for (const combatant of combat.turns) {
    if (combatant.hidden) continue;
    const row = make('div', 'sr-turn', combatant.name);
    if (combatant.id === combat.combatant?.id) row.classList.add('sr-current');
    element.append(row);
  }
}

async function renderChat(element: HTMLElement, piece: Piece): Promise<void> {
  const { messages, rollsOnly, style } = piece.block;
  const theme = style.box === 'light' ? 'theme-light' : 'theme-dark';
  const list = game.messages.contents.filter((m: any) => isPublic(m) && (!rollsOnly || m.isRoll)).slice(-messages);
  for (const message of list) {
    try {
      const card = await message.renderHTML({ canDelete: false });
      card.classList.remove('theme-light', 'theme-dark');
      card.classList.add('themed', theme);
      element.append(card);
    } catch (error) {
      console.warn('Showrunner | A chat message could not be drawn', error);
    }
  }
}
