import { customAvatar } from './avatar.js';
import { sampleMessages } from './chat-sample.js';
import { tidyFormula } from './formula.js';
import { createStyle, FIXED_BOX, FIXED_IMAGE, FIXED_TEXT, itemsFor, slotOf, type BlockStyle, type ChatStyle, type Piece } from './model.js';
import { PATH_PREFIX, rehearsal, type Value } from './systems/adapter.js';
import { adapter } from './systems/index.js';
import { midiHides, sortMessage, verdict, type Sorted } from './chat-kinds.js';
import { isPublic } from './secrets.js';
import { personOf, SAMPLE_TURNS } from './samples.js';
import { turnRows } from './turns.js';

const make = (tag: string, className: string, text?: string): HTMLElement => {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

/** "#rrggbb" and a percentage, as one CSS color. */
const faded = (color: string, opacity: number): string => color + Math.round(opacity * 2.55).toString(16).padStart(2, '0');
const font = (name: string): string => `"${name.replace(/"/g, '')}", sans-serif`;

const FILLS = { none: null, light: '#ffffff', dark: '#15131a', custom: '' } as const;

/** How text, boxes and bars look, for a whole piece or for one element of a card. */
function dress(element: HTMLElement, style: BlockStyle): void {
  const fill = style.box === 'custom' ? style.fill : FILLS[style.box];
  element.classList.add(`sr-labels-${style.labels}`, `sr-align-${style.align}`, `sr-box-${style.box}`, `sr-shadow-${style.shadow}`);
  element.classList.toggle('sr-boxed', !!fill || style.border > 0);
  Object.assign(element.style, { fontFamily: font(style.font), fontSize: `${style.size}px`, color: style.color });
  const values = {
    fill: fill ? faded(fill, style.opacity) : 'transparent', border: `${style.border}px solid ${style.borderColor}`, radius: `${style.radius}px`, 'bar-radius': `${style.radius || (style.notches ? 3 : style.shape === 'vertical' ? 6 : 99)}px`, fit: style.fit, focus: style.focus, weight: style.weight, label: `${style.labelSize / 100}em`,
    high: style.barHigh, middle: style.barMiddle, low: style.barLow, back: faded(style.barBack, style.barBackOpacity), 'trail-color': faded(style.trailColor, 80), 'heal-color': style.healColor, 'bar-inset': `${style.barInset}px`, 'temp-color': style.tempColor,
    'bar-size': style.barSize ? `${style.barSize}px` : 'initial', segments: style.segments,
    'turn-fill': style.turnFill, 'turn-color': style.turnColor, 'turn-gap': `${style.turnGap}px`, 'turn-edge': `${style.turnEdge}px`, 'turn-edge-color': style.turnEdgeColor,
  };
  for (const [name, value] of Object.entries(values)) element.style.setProperty(`--sr-${name}`, String(value));
}

/** What the editor asks for: made-up messages, or a card as if it were in that state. */
export interface View { sample?: boolean; state?: 'normal' | 'turn' | 'down' }

/** The fight on air. A fight only prepared, or not started, changes nothing. */
const fight = (): any => game.combats?.find((c: any) => c.active && c.started);

/** A hidden combatant is never shown as acting: it would tell that it is there. */
function acting(piece: Piece): boolean {
  if (rehearsal.now) return piece.block.actors.length > 0 && rehearsal.now.turn % piece.block.actors.length === piece.block.actors.indexOf(piece.actorId ?? '');
  const combatant = fight()?.combatant;
  return !!combatant && !combatant.hidden && combatant.actorId === piece.actorId;
}

/** Fills a piece. The editor preview and the OBS page both call this, so they cannot differ. */
export async function renderPiece(piece: Piece, refresh = 0, view: View = {}): Promise<HTMLElement> {
  const { block } = piece;
  const element = make('div', `sr-piece sr-${block.kind}`);
  element.dataset.piece = piece.key;
  Object.assign(element.style, { left: `${piece.x}px`, top: `${piece.y}px`, width: `${piece.width}px`, height: `${piece.height}px` });
  // On a card every element has its own style.
  if (block.kind !== 'card') dress(element, block.style);
  if (block.kind === 'data') renderData(element, piece, refresh);
  if (block.kind === 'card') renderCard(element, piece, refresh, view);
  if (block.kind === 'text') element.append(make('div', 'sr-text', block.text));
  if (block.kind === 'turns') renderTurns(element, block.sample);
  if (block.kind === 'chat') {
    // Foundry and the systems style messages only inside a "chat-log".
    element.classList.add('chat-log');
    if (block.chat.custom) dressChat(element, block.chat);
    await renderChat(element, piece, refresh, !!view.sample || block.sample);
  }
  return element;
}

const pair = (now: unknown, max: unknown): string => `${now ?? 0}/${max ?? 0}`;

function barNumbers(value: Value, style: BlockStyle): HTMLElement | null {
  if (style.barText === 'none') return null;
  const { ratio = 0, now, max } = value;
  const text = make('div', 'sr-numbers');
  const main = make('span', '', style.barText === 'percent' ? `${Math.round(ratio * 100)}%` : style.barText === 'full' ? pair(now, max) : String(now ?? 0));
  // A vertical bar is narrow: the maximum goes under the points.
  if (style.barText === 'full' && style.shape === 'vertical') main.replaceChildren(String(now ?? 0), make('small', '', `/${max ?? 0}`));
  text.append(main);
  if (value.tempText && style.temp !== 'none') text.append(make('span', 'sr-numbers-temp', value.tempText));
  return text;
}

/**
 * Every layer has a start and a length, and the style sheet turns them into a stretch of a bar, of a column or of a ring.
 * The temporary points never cover the real ones nor make them shorter.
 */
function renderBar(value: Value, style: BlockStyle): HTMLElement {
  const bar = make('div', `sr-bar sr-shape-${style.shape} sr-finish-${style.finish} sr-temp-${style.temp} sr-text-${style.barTextAlign}`);
  const { ratio = 0, temp = 0 } = value;
  bar.classList.toggle('sr-notches', style.notches);
  bar.classList.toggle('sr-from-right', style.fillFrom === 'right' && style.shape === 'bar');
  bar.classList.toggle('sr-pulse', style.pulse);
  const percent = ratio * 100;
  bar.dataset.level = percent <= style.lowAt && style.lowAt ? 'low' : percent <= style.middleAt && style.middleAt ? 'middle' : 'high';
  bar.dataset.temp = String(temp > 0 && style.temp !== 'none');
  const shown = style.notches && style.wholeNotches ? Math.ceil(Math.round(ratio * style.segments * 1000) / 1000) / style.segments : ratio;
  for (const name of ['ratio', 'late', 'gain']) bar.style.setProperty(`--sr-${name}`, String(shown));
  bar.style.setProperty('--sr-extra', String(style.temp === 'none' ? 0 : temp));
  const track = make('div', 'sr-track');
  if (style.trail) track.append(make('div', 'sr-layer sr-trail'));
  track.append(make('div', 'sr-layer sr-fill'));
  if (style.heal) track.append(make('div', 'sr-layer sr-heal'));
  if (style.temp === 'over') track.append(make('div', 'sr-layer sr-beyond'), make('div', 'sr-layer sr-spill'));
  bar.append(track);
  if (style.temp === 'above') bar.append(make('div', 'sr-layer sr-strip-temp'));
  const text = barNumbers(value, style);
  if (text) bar.append(text);
  return bar;
}

/** A small bar with this look, for the editor. */
export function sampleBar(look: Partial<BlockStyle>): string {
  const style = { ...createStyle(), ...look, size: 14, barText: 'none' as const };
  const box = make('span', 'sr-bar-sample');
  dress(box, style);
  const cell = make('div', 'sr-cell sr-gauge');
  cell.append(renderBar({ ratio: 0.7 }, style));
  box.append(cell);
  return box.outerHTML;
}

/** One stat of one character. null: there is nothing to show. */
function renderCell(actor: any, id: string, style: BlockStyle, refresh: number, short: (id: string) => string): HTMLElement | null {
  const value = adapter().read(actor, id);
  if (!value) return null;
  const cell = make('div', 'sr-cell');
  cell.dataset.field = id;
  if (value.image) {
    const img = document.createElement('img');
    img.src = (id === 'avatar' && customAvatar(actor, refresh)) || value.image;
    img.alt = '';
    cell.classList.add('sr-image');
    cell.append(img);
  } else if (value.ratio !== undefined) {
    cell.classList.add('sr-gauge');
    if (style.shape !== 'bar') cell.classList.add('sr-tall');
    cell.append(renderBar(value, style));
  } else {
    if (style.labels !== 'none' && id !== 'name' && id !== 'tokenName') cell.append(make('span', 'sr-label', short(id)));
    cell.append(make('span', 'sr-value', value.text ?? ''));
  }
  return cell;
}

function shortNames(): (id: string) => string {
  const known = new Map(adapter().fields().map((f) => [f.id, f.short]));
  return (id) => known.get(id) ?? id.slice(PATH_PREFIX.length).split('.').pop() ?? '';
}

function renderData(element: HTMLElement, piece: Piece, refresh: number): void {
  const actor = personOf(piece.actorId);
  if (!actor) return;
  const { style, fields } = piece.block;
  const { columns } = style;
  element.style.gridTemplateColumns = `repeat(${columns}, minmax(0, 1fr))`;
  const short = shortNames();
  const cells = fields.map((id) => renderCell(actor, id, style, refresh, short)).filter((c) => c !== null);
  element.append(...cells);
  // Images take the room that is left, whatever their real size. Text and bars keep theirs.
  const grows = (c: HTMLElement): boolean => c.classList.contains('sr-image') || c.classList.contains('sr-tall');
  if (cells.some(grows)) {
    const rows = Array.from({ length: Math.ceil(cells.length / columns) }, (_, i) => cells.slice(i * columns, (i + 1) * columns));
    element.style.gridTemplateRows = rows.map((row) => (row.some(grows) ? 'minmax(0, 1fr)' : 'auto')).join(' ');
  }
}

function renderCard(element: HTMLElement, piece: Piece, refresh: number, view: View): void {
  const actor = personOf(piece.actorId);
  if (!actor) return;
  element.dataset.turn = String(view.state ? view.state === 'turn' : acting(piece));
  element.dataset.down = String(view.state ? view.state === 'down' : adapter().down(actor));
  element.style.setProperty('--sr-down', `grayscale(${piece.block.downGray}%) brightness(${100 - piece.block.downDark}%)`);
  const short = shortNames();
  for (const item of itemsFor(piece.block, piece.actorId)) {
    const box = make('div', 'sr-item');
    box.dataset.item = item.id;
    // Always drawn, so that it can fade in and its picture is already loaded.
    box.dataset.when = item.when;
    Object.assign(box.style, { left: `${item.x}px`, top: `${item.y}px`, width: `${item.width}px`, height: `${item.height}px` });
    dress(box, item.style);
    const fixed = [FIXED_TEXT, FIXED_BOX, FIXED_IMAGE].includes(item.field);
    const cell = fixed ? make('div', 'sr-cell') : renderCell(actor, item.field, item.style, refresh, (id) => item.text || short(id));
    if (cell && fixed) cell.dataset.field = item.field;
    if (cell && item.field === FIXED_TEXT) cell.append(make('span', 'sr-value', item.text));
    if (cell && item.field === FIXED_IMAGE && item.image) {
      const img = document.createElement('img');
      img.src = item.image;
      img.alt = '';
      cell.classList.add('sr-image');
      if (item.slices > 1) {
        cell.classList.add('sr-strip');
        Object.assign(img.style, { width: `${item.slices * 100}%`, left: `${-100 * slotOf(piece.block, piece.actorId)}%` });
      }
      cell.append(img);
    }
    if (cell) box.append(cell);
    element.append(box);
  }
}

/** Shows the newest messages. Pictures arrive later and push the text down, so it checks again after each one. */
export function showLastMessages(chat: HTMLElement): void {
  const down = (): void => { chat.scrollTop = chat.scrollHeight; };
  down();
  chat.querySelectorAll('img').forEach((img) => { if (!img.complete) img.addEventListener('load', down, { once: true }); });
}

/** Brings a drawn piece up to date without rebuilding it, so bars slide and images do not blink. */
export function patchData(old: HTMLElement, next: HTMLElement): boolean {
  const before = [...old.querySelectorAll<HTMLElement>('.sr-cell')];
  const after = [...next.querySelectorAll<HTMLElement>('.sr-cell')];
  const place = (c: HTMLElement): string => `${c.parentElement?.dataset.item} ${c.dataset.field} ${c.className}`;
  if (before.length !== after.length || before.some((c, i) => place(c) !== place(after[i]))) return false;
  // Whose turn it is, and who is down.
  Object.assign(old.dataset, next.dataset);
  before.forEach((cell, i) => {
    const bar = cell.querySelector<HTMLElement>('.sr-bar');
    const newBar = after[i].querySelector<HTMLElement>('.sr-bar');
    if (bar && newBar) {
      for (const name of ['--sr-ratio', '--sr-late', '--sr-gain', '--sr-extra']) bar.style.setProperty(name, newBar.style.getPropertyValue(name));
      Object.assign(bar.dataset, newBar.dataset);
      bar.querySelector('.sr-numbers')?.replaceWith(newBar.querySelector('.sr-numbers')!);
    } else if (!cell.isEqualNode(after[i])) cell.replaceChildren(...after[i].childNodes);
  });
  return true;
}

function renderTurns(element: HTMLElement, sample: boolean): void {
  const combat = fight();
  if (!combat && !sample) return;
  for (const { name, count, current, down } of sample ? SAMPLE_TURNS : turnRows(combat)) {
    const row = make('div', 'sr-turn');
    row.append(make('span', 'sr-turn-name', name));
    if (count > 1) row.append(make('span', 'sr-turn-count', `×${count}`));
    row.classList.toggle('sr-current', current);
    row.classList.toggle('sr-fallen', down);
    element.append(row);
  }
}

/** A long fight does not fit: the one who is acting is always in view. Call it when the piece is on the page. */
export function showCurrentTurn(turns: HTMLElement): void {
  const row = turns.querySelector<HTMLElement>('.sr-current');
  if (row) turns.scrollTop = row.offsetTop - (turns.clientHeight - row.offsetHeight) / 2;
}

function dressChat(element: HTMLElement, chat: ChatStyle): void {
  element.classList.add('sr-chat-custom');
  element.classList.add(`sr-sides-${chat.cardSides}`, `sr-total-${chat.totalAlign}`);
  for (const part of ['formula', 'portrait', 'time', 'die', 'tags', 'buttons'] as const) element.classList.toggle(`sr-no-${part}`, !chat[part]);
  element.classList.toggle('sr-no-rollbox', !chat.rollOpacity && !chat.rollBorder);
  const px = (n: number): string => `${n}px`;
  const values = {
    gap: px(chat.gap), card: faded(chat.cardColor, chat.cardOpacity), 'card-border': `${chat.cardBorder}px solid ${chat.cardBorderColor}`, 'card-radius': px(chat.cardRadius), 'card-padding': px(chat.cardPadding),
    accent: chat.accent ? `${chat.accent}px solid ${chat.accentColor}` : `${chat.cardBorder}px solid ${chat.cardBorderColor}`,
    'name-font': font(chat.nameFont), 'name-size': px(chat.nameSize), 'name-color': chat.nameColor,
    'title-font': font(chat.titleFont), 'title-size': px(chat.titleSize), 'title-color': chat.titleColor,
    'text-font': font(chat.textFont), 'text-size': px(chat.textSize), 'text-color': chat.textColor,
    roll: faded(chat.rollColor, chat.rollOpacity), 'roll-border': `${chat.rollBorder}px solid ${chat.rollBorderColor}`, 'roll-radius': px(chat.rollRadius),
    'total-font': font(chat.totalFont), 'total-size': px(chat.totalSize), 'total-color': chat.totalColor,
    die: chat.dieColor, 'die-text': chat.dieText, critical: chat.criticalColor, fumble: chat.fumbleColor,
  };
  for (const [name, value] of Object.entries(values)) element.style.setProperty(`--sr-c-${name}`, value);
}

/** The short cards of D&D 5e leave the formula out. Others already have it. */
function addFormula(card: HTMLElement, message: any): void {
  const text = (message.rolls ?? []).map(tidyFormula).filter(Boolean).join(', ');
  if (!text || card.querySelector('.dice-formula')) return;
  const roll = card.querySelector('.message-content .icon-row:has(.dice-roll)');
  roll?.before(make('div', 'sr-formula', text));
}

function addPortrait(card: HTMLElement, message: any, refresh: number): void {
  const actor = game.actors.get(message.speaker?.actor);
  const src = actor ? customAvatar(actor, refresh) ?? actor.img : message.author?.avatar;
  if (!src) return;
  const img = document.createElement('img');
  img.className = 'sr-portrait';
  img.src = src;
  img.alt = '';
  card.prepend(img);
}

/** Read from Foundry: on /stream Midi-QOL never gets to "ready", and has no configSettings() to ask. */
function midiSettings(): any {
  try { return game.settings.get('midi-qol', 'ConfigSettings') ?? null; } catch { return null; }
}

/**
 * The messages to draw for one that is wanted only in part. They are made again from its rolls, instead of cutting the card
 * of another module: a new version of that module could bring back what the GM took away.
 */
function partsOf(message: any, sorted: Sorted, show: readonly string[], midi: any): any[] {
  const Message = CONFIG.ChatMessage.documentClass;
  const types = CONFIG.ChatMessage.dataModels ?? {};
  const { item, activity } = message.system?.toObject?.() ?? {};
  return [...sorted.rolls].filter(([kind]) => show.includes(kind) && !midiHides(message, kind, midi)).map(([kind, rolls]) => {
    const type = kind === 'damage' && rolls.every((r) => r.options?.rollType === 'healing') ? 'healing' : kind;
    const label = message.getAssociatedItem?.()?.name ?? item?.name ?? message.flavor ?? '';
    const data = { author: message.author?.id, timestamp: message.timestamp, speaker: message.speaker, flavor: label, rolls: rolls.map((r) => r.toJSON()) };
    if (!types[type]) return new Message(data);
    const system = Object.fromEntries(Object.entries({ item: item && { id: item.id, uuid: item.uuid, type: item.type }, activity: activity && { id: activity.id, uuid: activity.uuid, type: activity.type } }).filter(([, v]) => v));
    return new Message({ ...data, type, system });
  });
}

async function renderChat(element: HTMLElement, piece: Piece, refresh: number, sample: boolean): Promise<void> {
  const { messages, show, style, chat } = piece.block;
  const theme = style.box === 'light' ? 'theme-light' : 'theme-dark';
  const all = sample ? await sampleMessages() : game.messages.contents.filter((m: any) => isPublic(m));
  const midi = game.modules.get('midi-qol')?.active ? midiSettings() : {};
  const wanted = all.map((message: any) => {
    const sorted = sortMessage(message);
    let answer = verdict(sorted, show);
    const seen = [...sorted.rolls.keys()].filter((kind) => !midiHides(message, kind, midi));
    if (answer !== 'none' && sorted.rolls.size && message.flags?.['midi-qol']) {
      // Its card is made for the players' chat: the rolls sit among its buttons, in a layout our style does not reach.
      if (seen.length < sorted.rolls.size || (chat.custom && !chat.buttons)) answer = 'some';
      if (!seen.some((kind) => show.includes(kind))) answer = 'none';
    }
    return { message, sorted, answer };
  }).filter((m: any) => m.answer !== 'none').slice(-messages);
  const whole = new Set(wanted.filter((m: any) => m.answer === 'all').map((m: any) => m.message.id));
  for (const { message, sorted, answer } of wanted) {
    try {
      for (const part of answer === 'some' ? partsOf(message, sorted, show, midi) : [message]) {
        const card = await part.renderHTML({ canDelete: false });
        // D&D 5e hides a save or a check that its own card already sums up. Without that card it has to be seen.
        if (card.hidden && !whole.has(message.system?.origin?.id)) card.hidden = false;
        for (const summary of card.querySelectorAll('[data-message-id].card-summary')) {
          const source = game.messages.get((summary as HTMLElement).dataset.messageId);
          if (!source || !isPublic(source) || verdict(sortMessage(source), show) === 'none') summary.remove();
        }
        card.classList.remove('theme-light', 'theme-dark');
        card.classList.add('themed', theme);
        // Foundry and other modules write the player's color on the message itself, over any style.
        if (chat.custom) card.style.removeProperty('border-color');
        if (chat.custom && chat.formula) addFormula(card, part);
        if (chat.custom && chat.portrait) addPortrait(card, message, refresh);
        element.append(card);
      }
    } catch (error) {
      console.warn('Showrunner | A chat message could not be drawn', error);
    }
  }
}
