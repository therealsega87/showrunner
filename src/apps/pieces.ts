import { avatarFolderFound, party, scanAvatars } from '../avatar.js';
import { openCamera, openSettings } from './camera.js';
import { cardFromBlock, characterCard, openCard } from './card.js';
import { catalogue, chatLook, filterCatalogue, look, PARTIALS, readForm } from './look.js';
import { openImages } from './images.js';
import { openObs, pageUrl, sendToObs } from './obs.js';
import { addBlock, CHAT_LOOKS, createBlock, cropList, cropOf, freePlaces, KINDS, unsent, unusedPlaces, type Block, type BlockKind, type Layout, type PageData, type Piece } from '../model.js';
import { renderPiece, showLastMessages } from '../render.js';
import { seenPanels } from '../panels.js';
import { followRehearsal } from '../rehearsal.js';
import { changePage, MODULE_ID, onStoreChange, observer, readAvatarFolder, readAvatars, readHiddenPanels, readHiding, readLayout, readSent, startRehearsal, writeAvatarFolder, writeAvatars, writeHiddenPanels } from '../store.js';
import { PATH_PREFIX, t } from '../systems/adapter.js';
import { adapter } from '../systems/index.js';
import { exportAll, exportOne, importFile } from './share.js';
import { openWindow } from './single.js';

const ID = 'showrunner-pieces';

const ICONS: Record<BlockKind, string> = { data: 'fa-user', card: 'fa-id-card', chat: 'fa-comments', turns: 'fa-list-ol', text: 'fa-font' };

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
        addCard(this: any) { return this.addCard(); },
        editCard(this: any) { return openCard(this.selected); },
        makeCard(this: any) { return this.makeCard(); },
        exportAll: () => exportAll(),
        exportOne(this: any) { exportOne(this.selected); },
        importFile: () => importFile(),
        tryBars: () => startRehearsal(),
        zoom(this: any) { this.closeUp = !this.closeUp; return this.render(); },
        chatLook(this: any, _e: Event, el: HTMLElement) { return this.edit((b: Block) => { b.chat = { ...CHAT_LOOKS[el.dataset.look!] }; }); },
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/pieces.hbs`, templates: PARTIALS, scrollable: ['.sr-left', '.sr-right'] } };

    selected: string | null = null;
    search = '';
    /** Shows made-up messages in the preview, to choose the look of the chat. */
    sample = false;
    /** The preview shows the chosen overlay alone, as large as it can. */
    closeUp = false;
    opened: string[] = [];
    layout: Layout = readLayout();
    #unsubscribe: (() => void) | null = null;
    #resize: ResizeObserver | null = null;

    constructor(options?: object) {
      const open = openWindow(ID);
      if (open) return open;
      super(options);
    }

    get block(): Block | undefined { return this.layout.data.blocks.find((b: Block) => b.id === this.selected); }

    async change(fn: (data: PageData) => void): Promise<void> {
      const layout = await changePage(fn);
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

    async addCard(): Promise<void> {
      await this.add('card', { name: t('Preset.card'), actors: party().map((a) => a.id), ...characterCard() });
    }

    /** Same place and size, so the crops in OBS stay right. */
    async makeCard(): Promise<void> {
      const { block } = this;
      if (block?.kind !== 'data' || !await this.confirm('MakeCard', block.name)) return;
      const drawn = this.element.querySelector('.sr-preview-page .sr-selected') as HTMLElement | null;
      const card = cardFromBlock(block, drawn);
      await this.edit((b) => Object.assign(b, card));
      openCard(block.id);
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
      const sent = readSent();
      const hidden = readHiddenPanels();
      const seen = seenPanels();
      const shownActors = new Set(this.layout.pieces.map((p) => p.actorId));
      const found = readAvatars();
      const people = [...new Set([...party(), ...blocks.flatMap((b: Block) => b.actors).map((id: string) => game.actors.get(id)).filter(Boolean)])] as any[];
      const fileOf = (id: string): string | null => { const file = found[id]?.split('/').pop(); try { return file ? decodeURIComponent(file) : null; } catch { return file ?? null; } };
      return {
        presets: PRESETS.filter((p) => p.fields.every((id) => fields.some((f) => f.id === id))).map((p) => ({ ...p, label: t(`Preset.${p.id}`) })),
        avatars: people.map((a) => ({ file: fileOf(a.id) ?? `${a.name}_obs`, found: !!found[a.id] })),
        avatarFolder: readAvatarFolder(), noFolder: !avatarFolderFound(),
        observer: observer()?.name, hiding: readHiding().on,
        kinds: KINDS.filter((kind) => kind !== 'card').map((kind) => ({ kind, icon: ICONS[kind], label: t(`Kind.${kind}`) })),
        blocks: blocks.map((b: Block) => ({
          id: b.id, name: b.name, icon: ICONS[b.kind], active: b.id === this.selected,
          count: this.layout.pieces.filter((p) => p.block.id === b.id).length,
        })),
        total: this.layout.pieces.length, unused: unusedPlaces(this.layout.data).length,
        unsent: sent.scenes.length ? unsent(this.layout.pieces, sent.places) : 0,
        unlinked: [...new Set(canvas.scene?.tokens.filter((k: any) => !k.actorLink && shownActors.has(k.actorId)).map((k: any) => k.name) ?? [])].join(', '),
        panels: [...seen, ...hidden.filter((h) => !seen.some((p) => p.selector === h)).map((h) => ({ selector: h, label: h }))].map((p) => ({ ...p, checked: hidden.includes(p.selector) })),
        block, isData: block?.kind === 'data', isCard: block?.kind === 'card', closeUp: this.closeUp, hasActors: block?.kind === 'data' || block?.kind === 'card', sample: this.sample, isChat: block?.kind === 'chat', isText: block?.kind === 'text',
        actors: game.actors.contents
          .filter((a: any) => a.hasPlayerOwner || a.type === 'character' || block?.actors.includes(a.id))
          .map((a: any) => ({ id: a.id, name: a.name, checked: block?.actors.includes(a.id) })),
        chosen: block?.fields.map((id: string) => ({ id, label: label(id) })),
        groups: catalogue(block?.fields), search: this.search,
        look: block && look(block.style, { box: block.kind !== 'chat' || !block.chat.custom, text: block.kind !== 'chat', grid: block.kind === 'data', bar: block.kind === 'data', image: block.kind === 'data', turns: block.kind === 'turns' }),
        chat: block?.kind === 'chat' && chatLook(block.chat),
        crops: this.layout.pieces.filter((p) => p.block.id === this.selected).map((p) => {
          const c = cropOf(p);
          return { name: pieceName(p.block, p.actorId), ...c, copy: `${c.left} ${c.top} ${c.right} ${c.bottom}` };
        }),
      };
    }

    async _onRender(context: object, options: object): Promise<void> {
      await super._onRender(context, options);
      if (!this.#unsubscribe) {
        const stops = [onStoreChange(() => { if (this.rendered) void this.render(); }), followRehearsal(() => { if (this.rendered) void this.preview(); })];
        this.#unsubscribe = () => stops.forEach((stop) => stop());
      }
      this.watch();
      const root = this.element as HTMLFormElement;
      // A new drawing must not close the sections the GM opened.
      root.querySelectorAll<HTMLDetailsElement>('details[data-keep]').forEach((d) => {
        d.open = this.opened.includes(d.dataset.keep!);
        d.addEventListener('toggle', () => { this.opened = [...this.opened.filter((k) => k !== d.dataset.keep), ...(d.open ? [d.dataset.keep!] : [])]; });
      });
      root.querySelector('[name="sample"]')?.addEventListener('change', (event) => { this.sample = (event.target as HTMLInputElement).checked; void this.preview(); });
      root.querySelectorAll('[name="panel"]').forEach((input) => input.addEventListener('change', () => {
        void writeHiddenPanels([...root.querySelectorAll<HTMLInputElement>('[name="panel"]:checked')].map((i) => i.value));
      }));
      root.querySelectorAll('[data-save]').forEach((input) => input.addEventListener('change', () => void this.saveForm()));
      // The picker reports every key typed: wait until the path is complete.
      root.querySelector('[name="avatarFolder"]')?.addEventListener('change', (event) => {
        const { value, picker } = event.currentTarget as any;
        // Only when this very path was picked there: one typed later may be anywhere.
        const picked = picker?.request === value || picker?.target === value ? picker : null;
        clearTimeout(this.typing);
        this.typing = window.setTimeout(() => void this.setFolder(value, picked?.activeSource, picked?.source?.bucket), 700);
      });
      const search = root.querySelector('[name="search"]') as HTMLInputElement | null;
      search?.addEventListener('input', () => { this.search = search.value; filterCatalogue(root, search.value); });
      filterCatalogue(root, this.search);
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
      for (const name of ['updateActor', 'createChatMessage', 'deleteChatMessage', 'updateCombat', 'deleteCombat', 'createCombatant', 'updateCombatant', 'deleteCombatant']) this.#hooks.push([name, Hooks.on(name, later)]);
    }

    typing = 0;

    async setFolder(folder: string, source?: string, bucket?: string): Promise<void> {
      await writeAvatarFolder(folder, source, bucket);
      await this.refreshAll();
      if (!avatarFolderFound()) await writeAvatars({});
      if (!avatarFolderFound()) ui.notifications.warn(t('Avatar.NoFolder'));
    }

    async saveForm(): Promise<void> {
      // Only our column: a chat card in the preview may have fields with the same names.
      const form = this.element.querySelector('.sr-right') as HTMLElement;
      const actors = [...form.querySelectorAll<HTMLInputElement>('[name="actor"]:checked')].map((i) => i.value);
      const values = readForm(form);
      await this.edit((b) => {
        for (const [name, value] of Object.entries(values)) foundry.utils.setProperty(b, name, value);
        if (b.kind === 'data' || b.kind === 'card') b.actors = actors;
      });
    }

    async preview(): Promise<void> {
      const page = this.element.querySelector('.sr-preview-page') as HTMLElement | null;
      if (!page) return;
      const box = page.parentElement!;
      this.#resize?.disconnect();
      this.#resize = new ResizeObserver(() => {
        const piece = this.closeUp ? this.layout.pieces.find((p) => p.block.id === this.selected) : null;
        const scale = piece ? Math.min(3, (box.clientWidth - 16) / piece.width, (box.clientHeight - 16) / piece.height) : box.clientWidth / 1920;
        page.style.transform = piece
          ? `translate(${(box.clientWidth - piece.width * scale) / 2 - piece.x * scale}px, ${(box.clientHeight - piece.height * scale) / 2 - piece.y * scale}px) scale(${scale})`
          : `scale(${scale})`;
      });
      this.#resize.observe(box);
      const drawn = await Promise.all(this.layout.pieces.map(async (piece) => {
        const element = await renderPiece(piece, this.layout.data.refresh, { sample: this.sample });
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
