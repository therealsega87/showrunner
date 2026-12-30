import { BAR_LOOKS, cleanRect, CHOICES, createStyle, FIXED_BOX, FIXED_IMAGE, FIXED_TEXT, itemsFor, slotOf, snap, type Block, type BlockStyle, type Item, type PageData, type Rect } from '../model.js';
import { renderPiece, type View } from '../render.js';
import { followRehearsal } from '../rehearsal.js';
import { changePage, MODULE_ID, onStoreChange, readLayout, startRehearsal } from '../store.js';
import { personOf } from '../samples.js';
import { PATH_PREFIX, rehearsal, t } from '../systems/adapter.js';
import { adapter } from '../systems/index.js';
import { catalogue, filterCatalogue, keepOpen, look, PARTIALS, readForm } from './look.js';
import { guideOpen, offerGuide, showGuide } from './guide.js';
import { openWindow } from './single.js';

const ID = 'showrunner-card';
const EDGES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const IMAGES = ['avatar', 'portrait', 'token'];
const BARS = ['hpBar', 'bar1', 'bar2'];
let CardApp: any = null;

const icon = (field: string): string => ({ [FIXED_TEXT]: 'fa-font', [FIXED_BOX]: 'fa-square', [FIXED_IMAGE]: 'fa-image', name: 'fa-signature', tokenName: 'fa-signature', ac: 'fa-shield-halved' } as Record<string, string>)[field] ?? (IMAGES.includes(field) ? 'fa-image-portrait' : BARS.includes(field) ? 'fa-heart' : 'fa-hashtag');

const newId = (): string => foundry.utils.randomID();
const item = (field: string, x: number, y: number, width: number, height: number, style: Partial<BlockStyle> = {}, text = ''): Item =>
  ({ id: newId(), field, text, when: 'always', image: '', slices: 1, x, y, width, height, style: { ...createStyle(), shadow: IMAGES.includes(field) || field === FIXED_BOX || field === FIXED_IMAGE ? 'none' : 'outline', ...style } });

/** A border that appears only while the character is acting. */
const turnFrame = (width: number, height: number): Item => ({ ...item(FIXED_BOX, 0, 0, width, height, { border: 6 }), when: 'turn' });

/** A card to start from: portrait, name and hit points. Everything can be moved. */
export function characterCard(): Pick<Block, 'width' | 'height' | 'items'> {
  const bar = BARS.find((id) => adapter().fields().some((f) => f.id === id));
  return {
    width: 240, height: 240,
    items: [
      item('avatar', 0, 0, 240, 240),
      item('name', 10, 8, 220, 30, { size: 24 }),
      ...(bar ? [item(bar, 10, 204, 220, 26, { ...BAR_LOOKS.clean, size: 16, barText: 'full' })] : []),
      { ...turnFrame(240, 240) },
    ],
  };
}

/** The same look as a grid overlay, with every stat free to move. drawn tells where they are now. */
export function cardFromBlock(block: Block, drawn: HTMLElement | null): Pick<Block, 'kind' | 'items'> {
  const box = drawn?.getBoundingClientRect();
  const scale = box?.width ? block.width / box.width : 1;
  const row = Math.max(20, Math.floor(block.height / Math.max(1, block.fields.length)));
  const items = block.fields.map((field, i) => {
    const cell = drawn && [...drawn.querySelectorAll<HTMLElement>('.sr-cell')].find((c) => c.dataset.field === field)?.getBoundingClientRect();
    const rect = cell && box
      ? { x: (cell.x - box.x) * scale, y: (cell.y - box.y) * scale, width: cell.width * scale, height: cell.height * scale }
      : { x: 0, y: Math.min(i * row, block.height - 20), width: block.width, height: row };
    return { ...item(field, 0, 0, 1, 1), style: { ...block.style }, ...cleanRect(rect, block.width, block.height) };
  });
  return { kind: 'card', items };
}

function define(): any {
  const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
  return class extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: ID, tag: 'form', classes: ['showrunner', 'standard-form'],
      window: { title: 'SHOWRUNNER.Card.Title', icon: 'fa-solid fa-object-group', resizable: true },
      position: { width: 1200, height: 720 },
      actions: {
        select(this: any, _e: Event, el: HTMLElement) { return this.select(el.dataset.id!); },
        addField(this: any, _e: Event, el: HTMLElement) { return this.add(el.dataset.field!); },
        addPath(this: any) {
          const path = (this.element.querySelector('[name="customPath"]') as HTMLInputElement).value.trim();
          if (path) return this.add(PATH_PREFIX + path);
        },
        remove(this: any) { return this.removeItem(); },
        duplicate(this: any) { return this.duplicate(); },
        addOpen(this: any) { this.adding = true; return this.render(); },
        addDone(this: any) { this.adding = false; return this.render(); },
        barLook(this: any, _e: Event, el: HTMLElement) {
          return this.edit((b: Block) => { const target = b.items.find((i) => i.id === this.itemId); if (target) Object.assign(target.style, BAR_LOOKS[el.dataset.look!]); });
        },
        align(this: any, _e: Event, el: HTMLElement) { return this.align(el.dataset.to!); },
        toggle(this: any, _e: Event, el: HTMLElement) { return this.toggle(el.dataset.id!); },
        reset(this: any) { return this.edit((b: Block) => { delete b.exceptions[this.actorId]; }); },
        addFrame(this: any) {
          return this.edit((b: Block) => { const frame = turnFrame(b.width, b.height); b.items.push(frame); this.itemId = frame.id; this.adding = false; this.shownState = 'turn'; });
        },
        undo(this: any) { return this.travel(this.past, this.future); },
        redo(this: any) { return this.travel(this.future, this.past); },
        tryBars: () => startRehearsal(),
        guide(this: any) { return showGuide('card', this); },
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/card.hbs`, templates: PARTIALS, scrollable: ['.sr-left', '.sr-right'] } };

    blockId = '';
    actorId = '';
    itemId: string | null = null;
    /** The changes go to the shown character alone. */
    only = false;
    grid = 10;
    /** The state to look at while working. */
    shownState: NonNullable<View['state']> = 'normal';
    zoom = 1;
    search = '';
    /** The left column shows what can be added, instead of the elements. */
    adding = false;
    side: 'style' | 'position' = 'style';
    opened = new Set<string>();
    offered = new Set<string>();
    past: Block[] = [];
    future: Block[] = [];
    dragging = false;
    #stop: (() => void) | null = null;
    #resize: ResizeObserver | null = null;
    #soon = 0;
    #typing = 0;
    #hook: number | null = null;
    #mine = true;
    #watch = (event: Event): void => { this.#mine = !!this.element?.contains(event.target as Node); };
    #keys = (event: KeyboardEvent): void => { if (this.#mine && !guideOpen() && this.rendered && !this.minimized) this.key(event); };

    constructor(options?: object) {
      const open = openWindow(ID);
      if (open) return open;
      super(options);
    }

    get block(): Block | undefined { return readLayout().data.blocks.find((b) => b.id === this.blockId && b.kind === 'card'); }

    takeKeys(): void { this.#mine = true; }

    show(blockId: string): void {
      if (this.blockId === blockId) return;
      Object.assign(this, { blockId, actorId: '', itemId: null, only: false, adding: false, shownState: 'normal', past: [], future: [] });
    }

    /** What is on the stage: the common layout, or the one of a single character. Hidden elements stay in the list. */
    shown(block: Block): Item[] { return this.only ? itemsFor(block, this.actorId) : block.items; }

    async edit(change: (block: Block) => void): Promise<void> {
      const { blockId } = this;
      await changePage((data: PageData) => {
        const block = data.blocks.find((b) => b.id === blockId);
        if (!block) return;
        this.past = [...this.past.slice(-49), foundry.utils.deepClone(block)];
        this.future = [];
        change(block);
      });
    }

    async travel(from: Block[], to: Block[]): Promise<void> {
      const target = from.pop();
      if (!target) return;
      await changePage((data) => {
        const i = data.blocks.findIndex((b) => b.id === this.blockId);
        if (i < 0) return;
        to.push(foundry.utils.deepClone(data.blocks[i]));
        // The characters are chosen in the other window, and are not part of this history.
        data.blocks[i] = { ...target, actors: data.blocks[i].actors, name: data.blocks[i].name };
      });
    }

    select(id: string | null): Promise<unknown> { this.itemId = id; return this.render(); }

    place(block: Block, id: string, rect: Rect): void {
      const target = block.items.find((i) => i.id === id);
      if (!target) return;
      const { x, y, width, height } = cleanRect(rect, block.width, block.height);
      if (this.only) (block.exceptions[this.actorId] ??= {})[id] = { x, y, width, height, hidden: block.exceptions[this.actorId]?.[id]?.hidden ?? false };
      else Object.assign(target, { x, y, width, height });
    }

    async add(field: string): Promise<void> {
      const { block } = this;
      if (!block) return;
      const { width: w, height: h } = block;
      const size: [number, number] = IMAGES.includes(field) ? [Math.min(w, h) / 2, Math.min(w, h) / 2] : BARS.includes(field) ? [w * 0.8, 20] : field === FIXED_IMAGE ? [w, h] : field === FIXED_BOX ? [w * 0.6, h * 0.3] : [w * 0.6, 32];
      const [width, height] = size.map(Math.round);
      const added = item(field, Math.round((w - width) / 2), Math.round((h - height) / 2), width, height, field === FIXED_BOX ? { box: 'custom', opacity: 70 } : { size: BARS.includes(field) ? 14 : 24 }, field === FIXED_TEXT ? t('Card.Text') : '');
      await this.edit((b) => { b.items.push(added); this.itemId = added.id; this.adding = false; });
    }

    async removeItem(): Promise<void> {
      const id = this.itemId;
      if (!id) return;
      this.itemId = null;
      await this.edit((b) => { b.items = b.items.filter((i) => i.id !== id); });
    }

    async duplicate(): Promise<void> {
      const id = newId();
      await this.edit((b) => {
        const i = b.items.findIndex((x) => x.id === this.itemId);
        if (i < 0) return;
        b.items.splice(i + 1, 0, { ...foundry.utils.deepClone(b.items[i]), id, x: b.items[i].x + 10, y: b.items[i].y + 10 });
        this.itemId = id;
      });
    }

    reorder(step: number): Promise<void> {
      return this.edit((b) => {
        const i = b.items.findIndex((x) => x.id === this.itemId);
        const j = i + step;
        if (i >= 0 && b.items[j]) [b.items[i], b.items[j]] = [b.items[j], b.items[i]];
      });
    }

    /** Puts an element just over, or just under, another one. The list has the top one first. */
    drop(id: string, target: string, over: boolean): Promise<void> {
      return this.edit((b) => {
        const moved = b.items.find((i) => i.id === id);
        if (!moved || id === target) return;
        b.items = b.items.filter((i) => i !== moved);
        b.items.splice(b.items.findIndex((i) => i.id === target) + (over ? 1 : 0), 0, moved);
      });
    }

    align(to: string): Promise<void> {
      return this.edit((b) => {
        const i = this.shown(b).find((x) => x.id === this.itemId);
        if (!i) return;
        const { width: w, height: h } = b;
        const places: Record<string, Partial<Rect>> = {
          left: { x: 0 }, center: { x: Math.round((w - i.width) / 2) }, right: { x: w - i.width },
          top: { y: 0 }, middle: { y: Math.round((h - i.height) / 2) }, bottom: { y: h - i.height }, fill: { x: 0, y: 0, width: w, height: h },
        };
        this.place(b, i.id, { x: i.x, y: i.y, width: i.width, height: i.height, ...places[to] });
      });
    }

    /** Hides an element for one character, or shows it again. */
    toggle(id: string): Promise<void> {
      return this.edit((b) => {
        const base = b.items.find((i) => i.id === id);
        if (!base) return;
        const own = (b.exceptions[this.actorId] ??= {});
        const { x, y, width, height } = own[id] ?? base;
        own[id] = { x, y, width, height, hidden: !own[id]?.hidden };
      });
    }

    async _prepareContext(): Promise<object> {
      const { block } = this;
      if (!block) return { gone: true };
      const actors = block.actors.map((id) => personOf(id)).filter(Boolean);
      if (!actors.some((a: any) => a.id === this.actorId)) { this.actorId = actors[0]?.id ?? ''; this.only = false; }
      const shown = this.shown(block);
      const selected = shown.find((i) => i.id === this.itemId);
      if (!block.items.some((i) => i.id === this.itemId)) this.itemId = null;
      const fields = adapter().fields();
      const label = (i: Item): string => (i.field === FIXED_TEXT ? i.text || t('Card.Text') : i.field === FIXED_BOX ? t('Card.Box') : i.field === FIXED_IMAGE ? i.image.split('/').pop() || t('Card.Image') : fields.find((f) => f.id === i.field)?.label ?? i.field.slice(PATH_PREFIX.length));
      const name = personOf(this.actorId)?.name ?? '';
      const own = block.exceptions[this.actorId];
      const kind = selected && (IMAGES.includes(selected.field) ? { image: true, box: true } : [FIXED_BOX, FIXED_IMAGE].includes(selected.field) ? { box: true, image: selected.field === FIXED_IMAGE && selected.slices === 1 } : BARS.includes(selected.field) ? { bar: true, text: true, box: true } : { text: true, labels: ![FIXED_TEXT, 'name', 'tokenName'].includes(selected.field), box: true }) || null;
      return {
        block, name, only: this.only, own: !!own, grid: this.grid, search: this.search,
        actors: actors.map((a: any) => ({ value: a.id, label: a.name + (block.exceptions[a.id] ? ' *' : '') })), actorId: this.actorId,
        // Top first, as in every program with layers.
        items: block.items.map((i) => ({ id: i.id, label: label(i), icon: icon(i.field), turn: i.when === 'turn', other: i.when === 'other', down: i.when === 'down', active: i.id === this.itemId, hidden: this.only && !!own?.[i.id]?.hidden })).reverse(),
        selected, title: selected && label(selected), adding: this.adding, side: this.side, placing: this.side === 'position',
        sides: ['style', 'position'].map((value) => ({ value, label: t(`Side.${value}`) })), isText: selected?.field === FIXED_TEXT, isImage: selected?.field === FIXED_IMAGE, canLabel: !!kind && 'labels' in kind && !!kind.labels && selected!.style.labels !== 'none',
        whens: CHOICES.when.map((value) => ({ value, label: t(`Card.When.${value}`) })), state: this.shownState,
        states: ['normal', 'turn', 'down'].map((value) => ({ value, label: t(`Card.State.${value}`) })),
        strip: !!selected && selected.slices > 1, slot: slotOf(block, this.actorId) + 1, look: selected && look(selected.style, kind!),
        groups: catalogue(), fixedText: FIXED_TEXT, fixedBox: FIXED_BOX, fixedImage: FIXED_IMAGE,
        canUndo: this.past.length > 0, canRedo: this.future.length > 0,
      };
    }

    async _onRender(context: object, options: object): Promise<void> {
      await super._onRender(context, options);
      if (!this.#stop) {
        const stops = [
          onStoreChange(() => { if (this.rendered && !this.dragging) void this.render(); }),
          followRehearsal(() => { if (this.rendered && !this.dragging) void this.draw(); }),
        ];
        this.#stop = () => stops.forEach((stop) => stop());
        this.#hook = Hooks.on('updateActor', () => {
          clearTimeout(this.#soon);
          this.#soon = window.setTimeout(() => { if (this.rendered && !this.dragging) void this.draw(); }, 300);
        });
        // Drawing the window again takes the focus away. The keys are ours until the GM clicks somewhere else,
        // and are caught before Foundry, which would undo a move on the map or delete the selected token.
        window.addEventListener('pointerdown', this.#watch, true);
        window.addEventListener('keydown', this.#keys, true);
      }
      const root = this.element as HTMLFormElement;
      const { block } = this;
      if (!block) return;
      keepOpen(root, this.opened);
      this.layers(root);
      const on = (selector: string, fn: (input: HTMLInputElement) => void): void =>
        root.querySelectorAll<HTMLInputElement>(selector).forEach((input) => input.addEventListener('change', () => fn(input)));
      on('[name="actorId"]', (i) => { this.actorId = i.value; void this.render(); });
      on('[name="only"]', (i) => { this.only = i.checked; void this.render(); });
      on('[name="state"]', (i) => { this.shownState = i.value as NonNullable<View['state']>; void this.render(); });
      on('[name="side"]', (i) => { this.side = i.value as 'style' | 'position'; void this.render(); });
      on('[name="slot"]', (i) => void this.edit((b) => { b.slots[this.actorId] = Number(i.value); }));
      on('[data-block]', (i) => void this.edit((b) => { (b as any)[i.dataset.block!] = Number(i.value); }));
      on('[name="grid"]', (i) => { this.grid = Math.min(100, Math.max(1, Math.round(Number(i.value)) || 1)); void this.render(); });
      // A path picker reports every key typed: wait until it is complete.
      on('.sr-right [data-save]', (i) => {
        clearTimeout(this.#typing);
        if (i.tagName === 'FILE-PICKER') this.#typing = window.setTimeout(() => void this.saveItem(), 700);
        else void this.saveItem();
      });
      on('[data-card]', () => void this.edit((b) => {
        for (const key of ['width', 'height'] as const) b[key] = Number(root.querySelector<HTMLInputElement>(`[data-card="${key}"]`)!.value);
      }));
      const search = root.querySelector<HTMLInputElement>('[name="search"]');
      search?.addEventListener('input', () => { this.search = search.value; filterCatalogue(root, search.value); });
      filterCatalogue(root, this.search);
      const stage = root.querySelector('.sr-stage') as HTMLElement;
      stage.addEventListener('pointerdown', (event) => this.press(event, stage));
      this.#resize?.disconnect();
      this.#resize = new ResizeObserver(() => this.fit());
      this.#resize.observe(stage);
      await this.draw();
      void offerGuide('card', this as any);
    }

    /** The guide explains the options: something has to be chosen, best of all a bar. */
    async prepare(): Promise<void> {
      const items = this.block?.items ?? [];
      if (!this.itemId) await this.select((items.find((i) => BARS.includes(i.field)) ?? items.at(-1))?.id ?? null);
    }

    _getHeaderControls(): object[] {
      return [...super._getHeaderControls(), { icon: 'fa-solid fa-circle-question', label: 'SHOWRUNNER.Guide.Open', action: 'guide' }];
    }

    _onClose(options: object): void {
      super._onClose(options);
      this.#stop?.();
      this.#stop = null;
      window.removeEventListener('pointerdown', this.#watch, true);
      window.removeEventListener('keydown', this.#keys, true);
      if (this.#hook !== null) Hooks.off('updateActor', this.#hook);
      this.#hook = null;
      clearTimeout(this.#soon);
      this.#resize?.disconnect();
    }

    async saveItem(): Promise<void> {
      const id = this.itemId;
      const values = readForm(this.element.querySelector('.sr-right'));
      // Only one side of the column is shown at a time.
      const rect = 'x' in values ? Object.fromEntries((['x', 'y', 'width', 'height'] as const).map((key) => [key, Number(values[key])])) as unknown as Rect : null;
      await this.edit((b) => {
        const target = b.items.find((i) => i.id === id);
        if (!target) return;
        for (const [name, value] of Object.entries(values)) if (name.startsWith('style.') || ['text', 'when', 'image', 'slices'].includes(name)) foundry.utils.setProperty(target, name, value);
        if (rect) this.place(b, id!, rect);
      });
    }

    /** Dragging a row of the list changes what is in front. */
    layers(root: HTMLElement): void {
      const mark = (row: HTMLElement | null, over = false): void => root.querySelectorAll<HTMLElement>('.sr-row').forEach((r) => { r.classList.toggle('sr-over', r === row && over); r.classList.toggle('sr-under', r === row && !over); });
      const at = (event: DragEvent): { row: HTMLElement | null; over: boolean } => {
        const row = (event.target as HTMLElement).closest<HTMLElement>('.sr-row');
        const box = row?.getBoundingClientRect();
        return { row, over: !!box && event.clientY < box.top + box.height / 2 };
      };
      new foundry.applications.ux.DragDrop.implementation({
        dragSelector: '.sr-row', dropSelector: '.sr-list',
        callbacks: {
          dragstart: (event: DragEvent) => { event.dataTransfer!.effectAllowed = 'move'; event.dataTransfer!.setData('text/plain', (event.currentTarget as HTMLElement).dataset.id!); },
          dragover: (event: DragEvent) => { const { row, over } = at(event); mark(row, over); },
          dragend: () => mark(null),
          drop: (event: DragEvent) => {
            const { row, over } = at(event);
            const id = event.dataTransfer!.getData('text/plain');
            mark(null);
            if (row && this.block?.items.some((i) => i.id === id)) void this.drop(id, row.dataset.id!, over);
          },
        },
      }).bind(root);
    }

    async draw(): Promise<void> {
      const { block } = this;
      const page = this.element?.querySelector('.sr-stage-card') as HTMLElement | null;
      if (!block || !page) return;
      const shown = this.shown(block);
      const piece = await renderPiece({ key: block.id, block: { ...block, items: shown, exceptions: {} }, actorId: this.actorId || null, x: 0, y: 0, width: block.width, height: block.height }, readLayout().data.refresh, rehearsal.now ? {} : { state: this.shownState });
      // What this state does not show cannot be grabbed by mistake. It can still be chosen in the list.
      const reachable = shown.filter((i) => i.id === this.itemId || i.when === 'always' || i.when === this.shownState || (i.when === 'other' && this.shownState !== 'turn'));
      const handles = reachable.map((i) => {
        const handle = document.createElement('div');
        handle.className = `sr-handle${i.id === this.itemId ? ' active' : ''}`;
        handle.dataset.id = i.id;
        if (i.id === this.itemId) handle.append(...EDGES.map((edge) => { const pull = document.createElement('div'); pull.className = 'sr-pull'; pull.dataset.edge = edge; return pull; }));
        this.move(handle, i);
        return handle;
      });
      const grid = document.createElement('div');
      grid.className = 'sr-stage-grid';
      if (this.grid > 3) grid.style.backgroundSize = `${this.grid}px ${this.grid}px`;
      else grid.hidden = true;
      Object.assign(page.style, { width: `${block.width}px`, height: `${block.height}px` });
      page.replaceChildren(piece, grid, ...handles);
      this.fit();
    }

    move(element: HTMLElement, r: Rect): void {
      Object.assign(element.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.width}px`, height: `${r.height}px` });
    }

    /** As large as the window allows, with some room around for what sticks out. */
    fit(): void {
      const { block } = this;
      const stage = this.element?.querySelector('.sr-stage') as HTMLElement | null;
      const page = stage?.querySelector('.sr-stage-card') as HTMLElement | null;
      if (!stage || !page || !block) return;
      this.zoom = Math.max(0.1, Math.min(4, (stage.clientWidth - 60) / block.width, (stage.clientHeight - 60) / block.height));
      page.style.transform = `translate(${Math.round((stage.clientWidth - block.width * this.zoom) / 2)}px, ${Math.round((stage.clientHeight - block.height * this.zoom) / 2)}px) scale(${this.zoom})`;
      stage.style.setProperty('--sr-zoom', String(this.zoom));
    }

    /** The first press selects, and the same press can already drag. What is selected can be dragged from under others. */
    press(event: PointerEvent, stage: HTMLElement): void {
      const { block } = this;
      const target = event.target as HTMLElement;
      if (!block || event.button !== 0) return;
      // An input left open would keep the keys, and its change must be saved first.
      (document.activeElement as HTMLElement | null)?.blur();
      const handle = target.closest<HTMLElement>('.sr-handle');
      if (!handle) { if (this.itemId) void this.select(null); return; }
      event.preventDefault();
      const id = handle.dataset.id!;
      const start = this.shown(block).find((i) => i.id === id);
      if (!start) return;
      const edges = target.dataset.edge ?? 'move';
      const others = this.shown(block).filter((i) => i.id !== id);
      const drawn = stage.querySelector<HTMLElement>(`[data-item="${id}"]`);
      const page = stage.querySelector('.sr-stage-card') as HTMLElement;
      let rect: Rect = start;
      let moved = false;
      this.dragging = true;
      const drag = (e: PointerEvent): void => {
        const dx = (e.clientX - event.clientX) / this.zoom, dy = (e.clientY - event.clientY) / this.zoom;
        if (!moved && Math.hypot(e.clientX - event.clientX, e.clientY - event.clientY) < 3) return;
        moved = true;
        const wanted = { x: start.x, y: start.y, width: start.width, height: start.height };
        if (edges === 'move') { wanted.x += dx; wanted.y += dy; } else {
          if (edges.includes('e')) wanted.width = Math.max(4, start.width + dx);
          if (edges.includes('s')) wanted.height = Math.max(4, start.height + dy);
          if (edges.includes('w')) { wanted.width = Math.max(4, start.width - dx); wanted.x = start.x + start.width - wanted.width; }
          if (edges.includes('n')) { wanted.height = Math.max(4, start.height - dy); wanted.y = start.y + start.height - wanted.height; }
        }
        const result = e.altKey ? snap(wanted, [], { width: 1e6, height: 1e6 }, 1, 0, edges) : snap(wanted, others, block, this.grid, 5 / this.zoom, edges);
        rect = cleanRect(result.rect, block.width, block.height);
        this.move(handle, rect);
        if (drawn) this.move(drawn, rect);
        page.querySelectorAll('.sr-guide').forEach((g) => g.remove());
        for (const { axis, at } of e.altKey ? [] : result.guides) {
          const guide = document.createElement('div');
          guide.className = 'sr-guide';
          guide.dataset.axis = axis;
          guide.style[axis === 'x' ? 'left' : 'top'] = `${at}px`;
          page.append(guide);
        }
      };
      const end = (): void => {
        stage.removeEventListener('pointermove', drag);
        stage.removeEventListener('pointerup', end);
        stage.removeEventListener('pointercancel', end);
        this.dragging = false;
        this.itemId = id;
        if (moved) void this.edit((b) => this.place(b, id, rect));
        else void this.render();
      };
      stage.setPointerCapture(event.pointerId);
      stage.addEventListener('pointermove', drag);
      stage.addEventListener('pointerup', end);
      stage.addEventListener('pointercancel', end);
    }

    key(event: KeyboardEvent): void {
      if ((event.target as HTMLElement).closest('input:not([type="radio"], [type="checkbox"]), select, textarea, color-picker, [contenteditable]')) return;
      const command = event.ctrlKey || event.metaKey;
      const letter = event.key.toLowerCase();
      const arrows: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      const step = event.shiftKey ? 10 : 1;
      let done: unknown = null;
      if (command && letter === 'z' && !event.shiftKey) done = this.travel(this.past, this.future);
      else if (command && (letter === 'y' || letter === 'z')) done = this.travel(this.future, this.past);
      else if (command && letter === 'd') done = this.duplicate();
      else if (this.itemId && !command && event.key === 'Delete') done = this.removeItem();
      else if (event.key === 'Delete') done = true;
      else if (this.itemId && (event.key === 'PageUp' || event.key === 'PageDown')) done = this.reorder(event.key === 'PageUp' ? 1 : -1);
      else if (arrows[event.key] && !this.itemId) done = true;
      else if (arrows[event.key]) {
        const [x, y] = arrows[event.key];
        done = this.edit((b) => {
          const i = this.shown(b).find((k) => k.id === this.itemId);
          if (i) this.place(b, i.id, { x: i.x + x * step, y: i.y + y * step, width: i.width, height: i.height });
        });
      }
      if (!done) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
}

export async function openCard(blockId: string | null): Promise<void> {
  if (!game.user.isGM || !blockId) return;
  CardApp ??= define();
  const app = new CardApp();
  app.show(blockId);
  app.takeKeys();
  await app.render({ force: true });
  app.bringToFront();
}
