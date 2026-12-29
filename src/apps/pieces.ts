import { avatarFolderFound, party, scanAvatars } from '../avatar.js';
import { openCamera, openSettings } from './camera.js';
import { openImages } from './images.js';
import { openObs, pageUrl, sendToObs } from './obs.js';
import { addBlock, createBlock, cropList, cropOf, freePlaces, KINDS, unusedPlaces, type Block, type BlockKind, type Layout, type PageData, type Piece } from '../model.js';
import { renderPiece, showLastMessages } from '../render.js';
import { MODULE_ID, onStoreChange, observer, readAvatarFolder, readAvatars, readHiding, readLayout, writeAvatarFolder, writeAvatars, writePage } from '../store.js';
import { PATH_PREFIX, t } from '../systems/adapter.js';
import { adapter } from '../systems/index.js';
import { openWindow } from './single.js';

const ID = 'showrunner-pieces';

const ICONS: Record<BlockKind, string> = { data: 'fa-user', chat: 'fa-comments', turns: 'fa-list-ol', text: 'fa-font' };
const FONTS = ['Signika', 'Modesto Condensed', 'Amiri', 'Bruno Ace'];

/** One click for the usual pieces. Shown only when the game system has the field. */
const PRESETS = [
  { id: 'avatar', icon: 'fa-image-portrait', fields: ['avatar'], width: 240, height: 240 },
  { id: 'hpBar', icon: 'fa-heart', fields: ['hpBar'], width: 320, height: 40 },
  { id: 'ac', icon: 'fa-shield-halved', fields: ['ac'], width: 120, height: 80 },
] as const;

let PiecesApp: any = null;

function define(): any {
  const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

  return class extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: ID, tag: 'form', classes: ['showrunner', 'standard-form'],
      window: { title: 'SHOWRUNNER.Pieces.Title', icon: 'fa-solid fa-clapperboard', resizable: true },
      position: { width: 1240, height: 760 },
      actions: {
        add(this: any, _e: Event, el: HTMLElement) { return this.add(el.dataset.kind as BlockKind); },
        addPreset(this: any, _e: Event, el: HTMLElement) { return this.addPreset(el.dataset.preset); },
        select(this: any, _e: Event, el: HTMLElement) { this.selected = el.dataset.id; return this.render(); },
        remove(this: any) { return this.removeSelected(); },
        addField(this: any, _e: Event, el: HTMLElement) { return this.edit((b: Block) => { b.fields.push(el.dataset.field!); }); },
        removeField(this: any, _e: Event, el: HTMLElement) { return this.edit((b: Block) => { b.fields = b.fields.filter((f) => f !== el.dataset.field); }); },
        fieldUp(this: any, _e: Event, el: HTMLElement) {
          return this.edit((b: Block) => {
            const i = b.fields.indexOf(el.dataset.field!);
            if (i > 0) [b.fields[i - 1], b.fields[i]] = [b.fields[i], b.fields[i - 1]];
          });
        },
        addPath(this: any) {
          const input = this.element.querySelector('[name="customPath"]') as HTMLInputElement;
          const path = input.value.trim();
          if (path) return this.edit((b: Block) => { b.fields.push(PATH_PREFIX + path); });
        },
        refresh(this: any) { return this.refreshAll(); },
        copyGame(this: any) { return copy(pageUrl('game')); },
        copyLink(this: any) { return copy(pageUrl('stream')); },
        copyCrops(this: any) { return copy(cropList(this.layout.pieces.filter((p: Piece) => p.block.id === this.selected))); },
        copyAllCrops(this: any) { return copy(cropList(this.layout.pieces)); },
        async free(this: any) { if (await this.confirm('Free')) return this.change((data: PageData) => { data.places = freePlaces(data).places; }); },
        sendObs: () => sendToObs(),
        openObs: () => openObs(),
        camera: () => openCamera(),
        images: () => openImages(),
        settings: () => openSettings(),
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/pieces.hbs`, scrollable: ['.sr-left', '.sr-right'] } };

    selected: string | null = null;
    search = '';
    layout: Layout = readLayout();
    #unsubscribe: (() => void) | null = null;
    #resize: ResizeObserver | null = null;

    constructor(options?: object) {
      const open = openWindow(ID);
      if (open) return open;
      super(options);
    }

    get block(): Block | undefined { return this.layout.data.blocks.find((b: Block) => b.id === this.selected); }

    #queue: Promise<unknown> = Promise.resolve();

    /** One change at a time, each on the latest data: two quick edits must not undo each other. */
    change(fn: (data: PageData) => void): Promise<void> {
      const next = this.#queue.then(async () => {
        const data = foundry.utils.deepClone(readLayout().data) as PageData;
        fn(data);
        await this.save(data);
      });
      this.#queue = next.catch(() => undefined);
      return next;
    }

    async save(data: PageData): Promise<void> {
      const layout = await writePage(data);
      const names = (keys: string[]): string => layout.pieces.filter((p) => keys.includes(p.key)).map((p) => pieceName(p.block, p.actorId)).join(', ');
      if (layout.moved.length) ui.notifications.warn(game.i18n.format('SHOWRUNNER.Pieces.Moved', { names: names(layout.moved) }));
      if (layout.resized.length) ui.notifications.info(game.i18n.format('SHOWRUNNER.Pieces.Resized', { names: names(layout.resized) }));
      if (layout.reused.length) ui.notifications.warn(game.i18n.format('SHOWRUNNER.Pieces.Reused', { names: names(layout.reused) }));
      if (layout.unplaced.length) ui.notifications.error(t('Pieces.Full'));
    }

    async edit(change: (block: Block) => void): Promise<void> {
      const id = this.selected;
      await this.change((data) => {
        const block = data.blocks.find((b) => b.id === id);
        if (block) change(block);
      });
    }

    async add(kind: BlockKind, extra: Partial<Block> = {}): Promise<void> {
      const block = { ...createBlock(kind, foundry.utils.randomID(), t(`Kind.${kind}`)), ...extra };
      await this.change((data) => {
        data.blocks = addBlock(data, block).blocks;
        // Not before its turn: a window drawn in between would not find it and select the first one.
        this.selected = block.id;
      });
    }

    async refreshAll(): Promise<void> {
      await scanAvatars();
      await this.change((data) => { data.refresh++; });
    }

    async addPreset(id: string): Promise<void> {
      const preset = PRESETS.find((p) => p.id === id);
      if (!preset) return;
      const { fields, width, height } = preset;
      await this.add('data', { name: t(`Preset.${id}`), fields: [...fields], actors: party().map((a) => a.id), width, height });
    }

    async removeSelected(): Promise<void> {
      const block = this.block;
      if (!block) return;
      if (!await this.confirm('Delete', block.name)) return;
      this.selected = null;
      await this.change((data) => { data.blocks = data.blocks.filter((b) => b.id !== block.id); });
    }

    confirm(key: string, name = ''): Promise<boolean> {
      return DialogV2.confirm({
        window: { title: `SHOWRUNNER.Pieces.${key}` },
        content: `<p>${game.i18n.format(`SHOWRUNNER.Pieces.${key}Text`, { name: foundry.utils.escapeHTML(name) })}</p>`,
      });
    }

    async _prepareContext(): Promise<object> {
      this.layout = readLayout();
      const { blocks } = this.layout.data;
      if (!this.block) this.selected = blocks[0]?.id ?? null;
      const block = this.block;
      const fields = adapter().fields();
      const label = (id: string): string => fields.find((f) => f.id === id)?.label ?? id.slice(PATH_PREFIX.length);
      const groups = [...new Set(fields.map((f) => f.group))].map((name) => ({
        name, fields: fields.filter((f) => f.group === name && !block?.fields.includes(f.id)),
      })).filter((g) => g.fields.length);
      const choices = (values: readonly string[], prefix: string): object[] => values.map((value) => ({ value, label: prefix ? t(`${prefix}.${value}`) : value }));
      const found = readAvatars();
      const people = [...new Set([...party(), ...blocks.flatMap((b: Block) => b.actors).map((id: string) => game.actors.get(id)).filter(Boolean)])] as any[];
      const fileOf = (id: string): string | null => { const file = found[id]?.split('/').pop(); try { return file ? decodeURIComponent(file) : null; } catch { return file ?? null; } };
      return {
        presets: PRESETS.filter((p) => p.fields.every((id) => fields.some((f) => f.id === id))).map((p) => ({ ...p, label: t(`Preset.${p.id}`) })),
        avatars: people.map((a) => ({ file: fileOf(a.id) ?? `${a.name}_obs`, found: !!found[a.id] })),
        avatarFolder: readAvatarFolder(), noFolder: !avatarFolderFound(),
        observer: observer()?.name, hiding: readHiding().on,
        kinds: KINDS.map((kind) => ({ kind, icon: ICONS[kind], label: t(`Kind.${kind}`) })),
        blocks: blocks.map((b: Block) => ({
          id: b.id, name: b.name, icon: ICONS[b.kind], active: b.id === this.selected,
          count: this.layout.pieces.filter((p) => p.block.id === b.id).length,
        })),
        total: this.layout.pieces.length, unused: unusedPlaces(this.layout.data).length,
        block, isData: block?.kind === 'data', isChat: block?.kind === 'chat', isText: block?.kind === 'text',
        actors: game.actors.contents
          .filter((a: any) => a.hasPlayerOwner || a.type === 'character' || block?.actors.includes(a.id))
          .map((a: any) => ({ id: a.id, name: a.name, checked: block?.actors.includes(a.id) })),
        chosen: block?.fields.map((id: string) => ({ id, label: label(id) })),
        groups, search: this.search,
        labels: choices(['none', 'before', 'above'], 'Labels'),
        boxes: choices(['none', 'light', 'dark'], 'Box'),
        aligns: choices(['left', 'center', 'right'], 'Align'),
        fonts: choices(FONTS, ''),
        crops: this.layout.pieces.filter((p) => p.block.id === this.selected).map((p) => {
          const c = cropOf(p);
          return { name: pieceName(p.block, p.actorId), ...c, copy: `${c.left} ${c.top} ${c.right} ${c.bottom}` };
        }),
      };
    }

    async _onRender(context: object, options: object): Promise<void> {
      await super._onRender(context, options);
      this.#unsubscribe ??= onStoreChange(() => void this.render());
      this.watch();
      const root = this.element as HTMLFormElement;
      root.querySelectorAll('[data-save]').forEach((input) => input.addEventListener('change', () => void this.saveForm()));
      // The picker reports every key typed: wait until the path is complete.
      root.querySelector('[name="avatarFolder"]')?.addEventListener('change', (event) => {
        const { value } = event.target as HTMLInputElement;
        clearTimeout(this.typing);
        this.typing = window.setTimeout(() => void this.setFolder(value), 700);
      });
      const search = root.querySelector('[name="search"]') as HTMLInputElement | null;
      search?.addEventListener('input', () => { this.search = search.value; this.filter(); });
      this.filter();
      await this.preview();
    }

    _onClose(options: object): void {
      super._onClose(options);
      this.#unsubscribe?.();
      this.#unsubscribe = null;
      this.#hooks.forEach(([name, id]) => Hooks.off(name, id));
      this.#hooks = [];
      clearTimeout(this.#soon);
      this.#resize?.disconnect();
      this.#resize = null;
    }

    #hooks: [string, number][] = [];
    #soon = 0;

    /** Keeps the preview up to date with the game, as the page in OBS is. */
    watch(): void {
      if (this.#hooks.length) return;
      const later = (): void => {
        clearTimeout(this.#soon);
        this.#soon = window.setTimeout(() => { if (this.rendered) void this.preview(); }, 300);
      };
      for (const name of ['updateActor', 'createChatMessage', 'deleteChatMessage', 'updateCombat', 'deleteCombat']) this.#hooks.push([name, Hooks.on(name, later)]);
    }

    filter(): void {
      const query = this.search.trim().toLowerCase();
      this.element.querySelectorAll('.sr-catalogue details').forEach((group: HTMLDetailsElement) => {
        let any = false;
        group.querySelectorAll('button').forEach((button) => {
          const match = !query || `${group.dataset.name} ${button.textContent}`.toLowerCase().includes(query);
          button.hidden = !match;
          any ||= match;
        });
        group.hidden = !any;
        if (query) group.open = true;
      });
    }

    typing = 0;

    async setFolder(folder: string): Promise<void> {
      await writeAvatarFolder(folder);
      await this.refreshAll();
      if (!avatarFolderFound()) await writeAvatars({});
      if (!avatarFolderFound()) ui.notifications.warn(t('Avatar.NoFolder'));
    }

    async saveForm(): Promise<void> {
      // Only our column: a chat card in the preview may have fields with the same names.
      const form = this.element.querySelector('.sr-right') as HTMLElement;
      const read = (name: string): any => {
        const element = form.querySelector<HTMLInputElement>(`[name="${name}"]`);
        return element && (element.type === 'checkbox' ? element.checked : element.value);
      };
      const actors = [...form.querySelectorAll<HTMLInputElement>('[name="actor"]:checked')].map((i) => i.value);
      await this.edit((b) => {
        const wide = b as any;
        for (const key of ['name', 'width', 'height', 'live', 'text', 'messages', 'rollsOnly']) wide[key] = read(key) ?? wide[key];
        for (const key of Object.keys(b.style)) wide.style[key] = read(`style.${key}`) ?? wide.style[key];
        if (b.kind === 'data') b.actors = actors;
      });
    }

    async preview(): Promise<void> {
      const page = this.element.querySelector('.sr-preview-page') as HTMLElement | null;
      if (!page) return;
      const box = page.parentElement!;
      this.#resize?.disconnect();
      this.#resize = new ResizeObserver(() => { page.style.transform = `scale(${box.clientWidth / 1920})`; });
      this.#resize.observe(box);
      const drawn = await Promise.all(this.layout.pieces.map(async (piece) => {
        const element = await renderPiece(piece, this.layout.data.refresh);
        element.classList.toggle('sr-selected', piece.block.id === this.selected);
        element.dataset.tooltip = pieceName(piece.block, piece.actorId);
        element.dataset.action = 'select';
        element.dataset.id = piece.block.id;
        return element;
      }));
      page.replaceChildren(...drawn);
      page.querySelectorAll<HTMLElement>('.sr-chat').forEach(showLastMessages);
    }
  };
}

export const pieceName = (block: Block, actorId: string | null): string =>
  actorId ? `${game.actors.get(actorId)?.name ?? '?'} - ${block.name}` : block.name;

async function copy(text: string): Promise<void> {
  await game.clipboard.copyPlainText(text);
  ui.notifications.info(game.i18n.format('SHOWRUNNER.Copied', { text }));
}

export async function openPieces(): Promise<any> {
  if (!game.user.isGM) return null;
  PiecesApp ??= define();
  const app = await new PiecesApp().render({ force: true });
  try {
    await scanAvatars();
    if (!avatarFolderFound()) await app.render();
  } catch (error) {
    console.error('Showrunner | The avatar folder could not be read', error);
  }
  return app;
}

/** A settings entry, so the window is reachable even without a scene. */
export function registerMenu(): void {
  PiecesApp ??= define();
  game.settings.registerMenu(MODULE_ID, 'pieces', {
    name: 'SHOWRUNNER.Pieces.Overlays', label: 'SHOWRUNNER.Pieces.OpenOverlays', hint: 'SHOWRUNNER.Hint', icon: 'fa-solid fa-clapperboard', type: PiecesApp, restricted: true,
  });
}
