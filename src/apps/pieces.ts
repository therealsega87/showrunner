import { customAvatar, ensureAvatarFolder, forgetAvatars } from '../avatar.js';
import { addBlock, avatarFile, createBlock, cropOf, KINDS, type Block, type BlockKind, type Layout, type PageData } from '../model.js';
import { renderPiece } from '../render.js';
import { MODULE_ID, onStoreChange, readAvatarFolder, readGameView, readLayout, writeAvatarFolder, writeGameView, writePage } from '../store.js';
import { PATH_PREFIX, t } from '../systems/adapter.js';
import { adapter } from '../systems/index.js';

const ICONS: Record<BlockKind, string> = { data: 'fa-user', chat: 'fa-comments', turns: 'fa-list-ol', text: 'fa-font' };
const FONTS = ['Signika', 'Modesto Condensed', 'Amiri', 'Bruno Ace'];

/** One click for the usual pieces. Shown only when the game system has the field. */
const PRESETS = [
  { id: 'avatar', icon: 'fa-image-portrait', fields: ['avatar'], width: 240, height: 240 },
  { id: 'hpBar', icon: 'fa-heart', fields: ['hpBar'], width: 320, height: 40 },
  { id: 'ac', icon: 'fa-shield-halved', fields: ['ac'], width: 120, height: 80 },
] as const;

let app: any = null;
let PiecesApp: any = null;

function define(): any {
  const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

  return class extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: 'showrunner-pieces', tag: 'form', classes: ['showrunner', 'standard-form'],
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
        refresh(this: any) { forgetAvatars(); return this.change((data: PageData) => { data.refresh++; }); },
        copyGame(this: any) { return copy(`${location.origin}${foundry.utils.getRoute('game')}`); },
        copyLink(this: any) { return copy(`${location.origin}${foundry.utils.getRoute('stream')}?showrunner`); },
        copyCrop(this: any, _e: Event, el: HTMLElement) { return copy(el.dataset.crop!); },
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/pieces.hbs`, scrollable: ['.sr-left', '.sr-right'] } };

    selected: string | null = null;
    search = '';
    layout: Layout = readLayout();
    #unsubscribe: (() => void) | null = null;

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
      this.selected = block.id;
      await this.change((data) => { data.blocks = addBlock(data, block).blocks; });
    }

    async addPreset(id: string): Promise<void> {
      const preset = PRESETS.find((p) => p.id === id);
      if (!preset) return;
      const party = game.users.filter((u: any) => !u.isGM && u.character).map((u: any) => u.character.id);
      const owned = game.actors.filter((a: any) => a.type === 'character' && a.hasPlayerOwner).map((a: any) => a.id);
      const { fields, width, height } = preset;
      await this.add('data', { name: t(`Preset.${id}`), fields: [...fields], actors: party.length ? party : owned, width, height });
    }

    async removeSelected(): Promise<void> {
      const block = this.block;
      if (!block) return;
      const yes = await DialogV2.confirm({
        window: { title: 'SHOWRUNNER.Pieces.Delete' },
        content: `<p>${game.i18n.format('SHOWRUNNER.Pieces.DeleteText', { name: foundry.utils.escapeHTML(block.name) })}</p>`,
      });
      if (!yes) return;
      this.selected = null;
      await this.change((data) => { data.blocks = data.blocks.filter((b) => b.id !== block.id); });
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
      const showsAvatar = block?.kind === 'data' && block.fields.includes('avatar');
      const avatars = showsAvatar ? await Promise.all(block!.actors.map((id) => game.actors.get(id)).filter(Boolean).map(async (a: any) => ({
        file: avatarFile(a.name), found: !!await customAvatar(a),
      }))) : [];
      const view = readGameView();
      return {
        presets: PRESETS.filter((p) => p.fields.every((id) => fields.some((f) => f.id === id))).map((p) => ({ ...p, label: t(`Preset.${p.id}`) })),
        view, showsAvatar, avatars, avatarFolder: readAvatarFolder(),
        users: [{ value: '', label: t('Game.NoUser') }, ...game.users.filter((u: any) => !u.isGM).map((u: any) => ({ value: u.id, label: u.name }))],
        kinds: KINDS.map((kind) => ({ kind, icon: ICONS[kind], label: t(`Kind.${kind}`) })),
        blocks: blocks.map((b: Block) => ({
          id: b.id, name: b.name, icon: ICONS[b.kind], active: b.id === this.selected,
          count: this.layout.pieces.filter((p) => p.block.id === b.id).length,
        })),
        total: this.layout.pieces.length,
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
      const root = this.element as HTMLFormElement;
      root.querySelectorAll('[data-save]').forEach((input) => input.addEventListener('change', () => void this.saveForm()));
      root.querySelectorAll('[data-save-game]').forEach((input) => input.addEventListener('change', () => void this.saveGame()));
      root.querySelector('[name="avatarFolder"]')?.addEventListener('change', (event) => {
        forgetAvatars();
        void writeAvatarFolder((event.target as HTMLInputElement).value);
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
      app = null;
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

    async saveGame(): Promise<void> {
      const input = (name: string): HTMLInputElement => this.element.querySelector(`[name="${name}"]`);
      await writeGameView({ userId: input('gameUser').value, clean: input('gameClean').checked, hide: input('gameHide').value });
    }

    async saveForm(): Promise<void> {
      const form = this.element as HTMLFormElement;
      const read = (name: string): any => {
        const element = form.elements.namedItem(name) as HTMLInputElement | null ?? form.querySelector(`[name="${name}"]`);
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
      page.style.transform = `scale(${page.parentElement!.clientWidth / 1920})`;
      const drawn = await Promise.all(this.layout.pieces.map(async (piece) => {
        const element = await renderPiece(piece);
        element.classList.toggle('sr-selected', piece.block.id === this.selected);
        element.dataset.tooltip = pieceName(piece.block, piece.actorId);
        element.dataset.action = 'select';
        element.dataset.id = piece.block.id;
        return element;
      }));
      page.replaceChildren(...drawn);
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
  if (app?.rendered) { app.bringToFront(); return app; }
  forgetAvatars();
  void ensureAvatarFolder();
  app = new PiecesApp();
  return app.render(true);
}

/** A settings entry, so the window is reachable even without a scene. */
export function registerMenu(): void {
  PiecesApp ??= define();
  game.settings.registerMenu(MODULE_ID, 'pieces', {
    name: 'SHOWRUNNER.Pieces.Title', label: 'SHOWRUNNER.Open', hint: 'SHOWRUNNER.Hint', icon: 'fa-solid fa-clapperboard', type: PiecesApp, restricted: true,
  });
}
