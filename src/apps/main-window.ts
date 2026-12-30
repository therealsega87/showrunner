import { avatarFolderFound, party, scanAvatars } from '../avatar.js';
import { bindCamera, cameraContext, openCamera, useMyZoom } from './camera.js';
import { cardFromBlock, characterCard, openCard } from './card.js';
import { ROLLS, NOTES, SHOW, type ShowKind } from '../chat-kinds.js';
import { bindImages, imageActions, imagesContext, openImages } from './images.js';
import { catalogue, chatLook, filterCatalogue, keepOpen, look, PARTIALS, readForm, readTicks } from './look.js';
import { bindObs, lookAtObs, obsContext, pageUrl, reloadObs, sendToObs, when } from './obs.js';
import { addBlock, BAR_LOOKS, CHAT_LOOKS, createBlock, createStyle, cropList, cropOf, freePlaces, KINDS, linesFrom, linesOf, unsent, unusedPlaces, type Block, type BlockKind, type Layout, type PageData } from '../model.js';
import { renderPiece, sampleBar, showCurrentTurn, showLastMessages } from '../render.js';
import { seenPanels } from '../panels.js';
import { followRehearsal } from '../rehearsal.js';
import { changePage, MODULE_ID, observer, observerChoices, onStoreChange, pageHistory, readAvatarFolder, readAvatars, readHiddenPanels, readHiding, readLayout, readSent, startRehearsal, stepPage, writeAlsoHide, writeAvatarFolder, writeAvatars, writeHiddenPanels, writeHiding, writeObserver } from '../store.js';
import { PATH_PREFIX, t } from '../systems/adapter.js';
import { adapter } from '../systems/index.js';
import { exportAll, exportOne, importFile } from './share.js';
import { openSetup, permit, unseen } from './setup.js';
import { offerGuide, showGuide } from './guide.js';
import { removeSamples, showSamples, useSamples } from './samples.js';
import { openWindow } from './single.js';
import { obsGone } from '../on-air.js';
import { onAir, personOf, SAMPLE_PEOPLE } from '../samples.js';

const ID = 'showrunner-main';
export type Tab = 'overlays' | 'game' | 'obs';

const ICONS: Record<BlockKind, string> = { data: 'fa-user', card: 'fa-id-card', chat: 'fa-comments', turns: 'fa-list-ol', text: 'fa-font' };

/** One click for the usual pieces. Shown only when the game system has the field. */
const PRESETS = [
  { id: 'avatar', icon: 'fa-image-portrait', fields: ['avatar'], width: 240, height: 240 },
  { id: 'hpBar', icon: 'fa-heart', fields: ['hpBar'], width: 320, height: 40 },
  { id: 'ac', icon: 'fa-shield-halved', fields: ['ac'], width: 120, height: 80 },
] as const;

const BAR_FIELDS = ['hpBar', 'bar1', 'bar2'];
const PICTURE_FIELDS = ['avatar', 'portrait', 'token'];
const template = (name: string): string => `modules/${MODULE_ID}/templates/${name}.hbs`;

let MainApp: any = null;

function define(): any {
  const { ApplicationV2, HandlebarsApplicationMixin, DialogV2 } = foundry.applications.api;

  return class extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: ID, tag: 'form', classes: ['showrunner', 'standard-form'],
      window: { title: 'SHOWRUNNER.Pieces.Title', icon: 'fa-solid fa-clapperboard', resizable: true },
      position: { width: 1240, height: 780 },
      actions: {
        select(this: any, _e: Event, el: HTMLElement) { this.selected = el.dataset.id; return this.render(); },
        addOverlay(this: any) { return this.choose(); },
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
        wholeParty(this: any) { return this.edit((b: Block) => { b.actors = [...new Set([...b.actors, ...party().map((a) => a.id)])]; }); },
        showAll(this: any, _e: Event, el: HTMLElement) { return this.showKinds(el.dataset.list, true); },
        showNone(this: any, _e: Event, el: HTMLElement) { return this.showKinds(el.dataset.list, false); },
        editCard(this: any) { return openCard(this.selected); },
        makeCard(this: any) { return this.makeCard(); },
        chatLook(this: any, _e: Event, el: HTMLElement) { return this.edit((b: Block) => {
          const colors = linesFrom(CHAT_LOOKS[el.dataset.look!]);
          b.chat = { ...CHAT_LOOKS[el.dataset.look!], lines: b.chat.lines };
          // The order and the fonts of the lines are the GM's: a look only brings its colors.
          b.lines = b.lines.map((l) => ({ ...l, color: colors.find((c) => c.part === l.part)!.color }));
        }); },
        lineUp(this: any, _e: Event, el: HTMLElement) {
          return this.edit((b: Block) => {
            b.lines = linesOf(b);
            const i = Number(el.dataset.line);
            if (i > 0) [b.lines[i - 1], b.lines[i]] = [b.lines[i], b.lines[i - 1]];
          });
        },
        barLook(this: any, _e: Event, el: HTMLElement) { return this.edit((b: Block) => { Object.assign(b.style, BAR_LOOKS[el.dataset.look!]); }); },
        undo(this: any) { return this.back('undo'); },
        redo(this: any) { return this.back('redo'); },
        tryBars: () => startRehearsal(),
        exportAll: () => exportAll(),
        importFile: () => importFile(),
        refresh(this: any) { return this.refreshAll(); },
        async free(this: any) { if (await this.confirm('Free')) return this.change((data: PageData) => { data.places = freePlaces(data).places; }); },
        async sendObs(this: any) { if (!await sendToObs() && this.rendered) { this.changeTab('obs', 'primary'); await this.render(); } },
        setup: () => openSetup(),
        guide(this: any) { return showGuide(this.tabGroups.primary, this); },
        showSamples: () => showSamples(),
        useSamples: () => useSamples(),
        async dropSamples(this: any) { if (await this.confirm('DropSamples')) { this.selected = null; await removeSamples(); } },
        permit: () => permit(),
        camera: () => openCamera(),
        images: () => openImages(),
        myZoom: () => useMyZoom(),
        ...imageActions,
        async connectObs(this: any) { await lookAtObs(); await this.render(); },
        reloadObs: () => reloadObs(),
        copyGame: () => copy(pageUrl('game')),
        copyLink: () => copy(pageUrl('stream')),
        copyAllCrops(this: any) { return copy(cropList(onAir(this.layout).pieces)); },
      },
    };

    static TABS = {
      primary: {
        initial: 'overlays', labelPrefix: 'SHOWRUNNER.Tab',
        tabs: [{ id: 'overlays', icon: 'fa-solid fa-layer-group' }, { id: 'game', icon: 'fa-solid fa-map' }, { id: 'obs', icon: 'fa-solid fa-plug' }],
      },
    };

    static PARTS = {
      tabs: { template: 'templates/generic/tab-navigation.hbs' },
      overlays: { template: template('overlays'), templates: PARTIALS.concat(template('catalogue')), scrollable: ['.sr-left', '.sr-middle', '.sr-right'] },
      game: { template: template('game'), scrollable: [''] },
      obs: { template: template('obs'), scrollable: [''] },
      footer: { template: template('footer') },
    };

    selected: string | null = null;
    search = '';
    /** Shows made-up messages in the preview, to choose the look of the chat. */
    sample = false;
    /** The preview shows the chosen overlay alone, as large as it can. */
    closeUp = false;
    /** What the right column shows: what is in the overlay, or how it looks. */
    side: 'content' | 'style' = 'content';
    opened = new Set<string>();
    offered = new Set<string>();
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

    async back(way: 'undo' | 'redo'): Promise<void> {
      if (!await stepPage(way)) ui.notifications.warn(t('Pieces.CannotGoBack'));
      await this.render();
    }

    /** Ticks or clears a whole list of messages at once. */
    showKinds(list: string, on: boolean): Promise<void> {
      const kinds: readonly ShowKind[] = list === 'rolls' ? ROLLS : NOTES;
      return this.edit((b) => { b.show = SHOW.filter((k) => (kinds.includes(k) ? on && k !== 'hitPoints' : b.show.includes(k))); });
    }

    /** The window that shows what can be added. */
    async choose(): Promise<void> {
      const fields = adapter().fields();
      const kinds = [
        { id: 'card', sample: `<img src="${party()[0]?.img ?? 'icons/svg/mystery-man.svg'}" alt="">${sampleBar(BAR_LOOKS.clean!)}` },
        ...PRESETS.filter((p) => p.fields.every((id) => fields.some((f) => f.id === id))).map(({ id, icon }) => ({ id, sample: id === 'hpBar' ? sampleBar(BAR_LOOKS.clean!) : id === 'avatar' ? `<img src="${party()[0]?.img ?? 'icons/svg/mystery-man.svg'}" alt="">` : `<i class="fa-solid ${icon}"></i>` })),
        { id: 'data', sample: '<b>HP 118/156<br>AC 24</b>' }, { id: 'chat', sample: '<span class="sr-chat-sample">Akra<b>24</b></span>' },
        { id: 'turns', sample: '<span class="sr-turn-sample"><span>Rotbeast</span><span>Akra</span><span>Goblin ×8</span></span>' }, { id: 'text', sample: '<b>Episode 12</b>' },
      ];
      const label = (id: string): string => t((KINDS as readonly string[]).includes(id) ? `Kind.${id}` : `Preset.${id}`);
      const id = await foundry.applications.api.DialogV2.wait({
        window: { title: 'SHOWRUNNER.Pieces.Add', icon: 'fa-solid fa-plus' }, classes: ['showrunner', 'sr-add'], position: { width: 780 }, rejectClose: false,
        content: `<div class="sr-kinds">${kinds.map(({ id: kind, sample }, i) => `<label><input type="radio" name="kind" value="${kind}"${i ? '' : ' checked'}><span class="sr-kind-sample">${sample}</span><strong>${label(kind)}</strong><small>${t(`About.${kind}`)}</small></label>`).join('')}</div><p class="hint">${t('Pieces.AddHint')}</p>`,
        buttons: [
          { action: 'add', label: 'SHOWRUNNER.Pieces.AddOne', icon: 'fa-solid fa-plus', class: 'bright', default: true, callback: (_e: Event, button: HTMLButtonElement) => (button.form!.elements.namedItem('kind') as RadioNodeList).value },
          { action: 'import', label: 'SHOWRUNNER.Share.ImportShort', icon: 'fa-solid fa-file-import' },
        ],
        // A double click is as good as the button.
        render: (_e: Event, dialog: any) => dialog.element.querySelector('.sr-kinds').addEventListener('dblclick', () => dialog.element.querySelector('[data-action="add"]').click()),
      });
      if (!id) return;
      this.side = 'content';
      if (id === 'import') await importFile();
      else if (id === 'card') await this.addCard();
      else if ((KINDS as readonly string[]).includes(id)) await this.add(id as BlockKind);
      else await this.addPreset(id);
    }

    async duplicate(id: string): Promise<void> {
      await this.change((data) => {
        const block = data.blocks.find((b) => b.id === id);
        if (!block) return;
        const copied = { ...foundry.utils.deepClone(block), id: foundry.utils.randomID(), name: `${block.name} (2)` };
        data.blocks.push(copied);
        this.selected = copied.id;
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
      const style = id === 'hpBar' ? { style: { ...createStyle(), ...BAR_LOOKS.clean, size: 20, barText: 'full' as const, shadow: 'outline' as const } } : {};
      await this.add('data', { name: t(`Preset.${id}`), fields: [...fields], actors: party().map((a) => a.id), width, height, ...style });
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

    async remove(id: string): Promise<void> {
      const block = this.layout.data.blocks.find((b: Block) => b.id === id);
      if (!block) return;
      if (!await this.confirm('Delete', block.name)) return;
      if (this.selected === id) this.selected = null;
      await this.change((data) => { data.blocks = data.blocks.filter((b) => b.id !== block.id); });
    }

    confirm(key: string, name = ''): Promise<boolean> {
      return DialogV2.confirm({
        window: { title: `SHOWRUNNER.Pieces.${key}` },
        content: `<p>${game.i18n.format(`SHOWRUNNER.Pieces.${key}Text`, { name: foundry.utils.escapeHTML(name) })}</p>`,
      });
    }

    /** Each page of the window has its own guide. */
    changeTab(tab: string, group: string, options?: object): void {
      super.changeTab(tab, group, options);
      if (this.rendered) void offerGuide(this.tabGroups.primary, this as any);
    }

    /** The menu with three dots of the window. */
    _getHeaderControls(): object[] {
      return [...super._getHeaderControls(), { icon: 'fa-solid fa-list-check', label: 'SHOWRUNNER.Setup.Open', action: 'setup' }, { icon: 'fa-solid fa-circle-question', label: 'SHOWRUNNER.Guide.Open', action: 'guide' }, { icon: 'fa-solid fa-broom', label: 'SHOWRUNNER.Pieces.Free', action: 'free', visible: () => unusedPlaces(readLayout().data).length > 0 }];
    }

    async _prepareContext(options: object): Promise<object> {
      this.layout = readLayout();
      const { blocks } = this.layout.data;
      if (!this.block) this.selected = blocks[0]?.id ?? null;
      const { block } = this;
      const { pieces } = this.layout;
      // The samples are only for the editor.
      const air = onAir(this.layout).pieces;
      const fields = adapter().fields();
      const label = (id: string): string => fields.find((f) => f.id === id)?.label ?? id.slice(PATH_PREFIX.length);
      const sent = readSent();
      const waiting = sent.scenes.length ? unsent(air, sent.places) : air.length;
      const user = observer();
      const blind = unseen().map((a) => a.name).join(', ');
      const shownActors = new Set(pieces.map((p) => p.actorId));
      const unlinked = [...new Set(canvas.scene?.tokens.filter((k: any) => !k.actorLink && shownActors.has(k.actorId)).map((k: any) => k.name) ?? [])].join(', ');
      const found = readAvatars();
      const people = [...new Set([...party(), ...blocks.flatMap((b: Block) => b.actors).map((id: string) => game.actors.get(id)).filter(Boolean)])] as any[];
      const fileOf = (id: string): string | null => { const file = found[id]?.split('/').pop(); try { return file ? decodeURIComponent(file) : null; } catch { return file ?? null; } };
      const has = (list: string[]): boolean => !!block?.fields.some((id: string) => list.includes(id));
      const options2 = (list: readonly string[], key: string): object[] => list.map((value) => ({ value, label: t(`${key}.${value}`) }));
      const tick = (id: string, list: readonly ShowKind[]): object => ({
        id, title: t(`Chat.List.${id}`),
        list: list.map((value) => ({ value, label: t(`Show.${value}`), hint: game.i18n.has(`SHOWRUNNER.ShowHint.${value}`) ? t(`ShowHint.${value}`) : '', checked: block?.show.includes(value) })),
      });
      const { on: hiding, also } = readHiding();
      const hidden = readHiddenPanels();
      const seen = seenPanels();
      return {
        ...await super._prepareContext(options),
        problems: [
          ...(user ? [] : [{ text: t('Setup.NoObserver'), button: t('Setup.Open') }]),
          ...(blind ? [{ text: game.i18n.format('SHOWRUNNER.Setup.Blind', { names: blind }), button: t('Setup.Open') }] : []),
          ...(unlinked ? [{ text: game.i18n.format('SHOWRUNNER.Pieces.Unlinked', { names: unlinked }) }] : []),
        ],
        blocks: blocks.map((b: Block) => {
          const mine = pieces.filter((p) => p.block.id === b.id);
          return { id: b.id, name: b.name, icon: ICONS[b.kind], active: b.id === this.selected, sample: b.sample, count: mine.length, waiting: !b.sample && sent.scenes.length > 0 && unsent(mine, Object.fromEntries(Object.entries(sent.places).filter(([key]) => mine.some((p) => p.key === key)))) > 0 };
        }),
        avatars: people.map((a) => ({ file: fileOf(a.id) ?? `${a.name}_obs`, found: !!found[a.id] })),
        avatarCount: `${people.filter((a) => found[a.id]).length}/${people.length}`, avatarFolder: readAvatarFolder(), noFolder: !avatarFolderFound(),
        history: pageHistory(), total: pieces.length, air: air.length, samples: blocks.some((b: Block) => b.sample), noParty: !party().length, empty: !blocks.length,
        views: [{ value: 'page', label: t('Pieces.WholePage') }, { value: 'one', label: t('Pieces.CloseUp') }], view: this.closeUp ? 'one' : 'page',
        sides: options2(['content', 'style'], 'Side'), side: this.side,
        block, content: this.side === 'content' || block?.kind === 'card',
        isData: block?.kind === 'data', isCard: block?.kind === 'card', isChat: block?.kind === 'chat', isText: block?.kind === 'text', hasActors: block?.kind === 'data' || block?.kind === 'card',
        kinds: [tick('rolls', ROLLS), tick('notes', NOTES)], sample: this.sample,
        actors: block?.sample ? SAMPLE_PEOPLE.map((a) => ({ id: a.id, name: a.name, checked: block.actors.includes(a.id) })) : game.actors.contents
          .filter((a: any) => a.hasPlayerOwner || a.type === 'character' || block?.actors.includes(a.id))
          .map((a: any) => ({ id: a.id, name: a.name, checked: block?.actors.includes(a.id) })),
        chosen: block?.fields.map((id: string) => ({ id, label: label(id) })),
        groups: catalogue(block?.fields), search: this.search,
        look: block && look(block.style, { box: block.kind !== 'chat' || !block.chat.custom, text: block.kind !== 'chat', labels: block.kind === 'data', grid: block.kind === 'data', bar: block.kind === 'data' && has(BAR_FIELDS), image: block.kind === 'data' && has(PICTURE_FIELDS), turns: block.kind === 'turns' }),
        chat: block?.kind === 'chat' && chatLook(block),
        unsent: waiting, gone: obsGone(), sendState: !air.length ? '' : waiting ? game.i18n.format('SHOWRUNNER.Obs.Unsent', { count: waiting }) : t('Obs.UpToDate'),
        sendInfo: sent.scenes.length ? game.i18n.format(sent.at ? 'SHOWRUNNER.Obs.LastSent' : 'SHOWRUNNER.Obs.LastScene', { scene: sent.scenes[0], time: when(sent.at) }) : air.length ? t('Obs.NeverSent') : '',
        game: {
          users: Object.entries(observerChoices()).map(([value, name]) => ({ value, label: name })), user: user?.id ?? '', online: user?.active, blind, hiding, also,
          panels: [...seen, ...hidden.filter((h) => !seen.some((p) => p.selector === h)).map((h) => ({ selector: h, label: h }))].map((p) => ({ ...p, checked: hidden.includes(p.selector) })),
        },
        camera: cameraContext(), images: imagesContext(), obs: obsContext(),
        crops: air.map((p) => ({ name: pieceName(p.block, p.actorId), ...cropOf(p) })),
      };
    }

    async _onFirstRender(context: object, options: object): Promise<void> {
      await super._onFirstRender(context, options);
      const of = (el: HTMLElement): string => el.closest<HTMLElement>('[data-id]')!.dataset.id!;
      const isCard = (el: HTMLElement): boolean => this.layout.data.blocks.find((b: Block) => b.id === of(el))?.kind === 'card';
      const item = (label: string, icon: string, run: (id: string) => unknown, visible: (el: HTMLElement) => boolean = () => true): object =>
        ({ label, icon: `fa-solid ${icon}`, onClick: (_e: Event, el: HTMLElement) => run(of(el)), visible });
      const entries = [
        item('SHOWRUNNER.Card.Edit', 'fa-pen-ruler', (id) => openCard(id), isCard),
        item('SHOWRUNNER.Card.Duplicate', 'fa-clone', (id) => this.duplicate(id)),
        item('SHOWRUNNER.Share.ExportOne', 'fa-file-export', (id) => exportOne(id)),
        item('SHOWRUNNER.Pieces.LookClosely', 'fa-magnifying-glass-plus', (id) => { this.selected = id; this.closeUp = true; return this.render(); }),
        item('SHOWRUNNER.Pieces.Delete', 'fa-trash', (id) => this.remove(id)),
      ];
      const Menu = foundry.applications.ux.ContextMenu.implementation;
      new Menu(this.element, '.sr-row', entries, { fixed: true, jQuery: false });
      new Menu(this.element, '.sr-more', entries, { fixed: true, jQuery: false, eventName: 'click' });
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
      keepOpen(root, this.opened);
      const on = (selector: string, fn: (input: HTMLInputElement) => void): void =>
        root.querySelectorAll<HTMLInputElement>(selector).forEach((input) => input.addEventListener('change', () => fn(input)));
      on('[name="sample"]', (i) => { this.sample = i.checked; void this.preview(); });
      on('[name="view"]', (i) => { this.closeUp = i.value === 'one'; void this.preview(); });
      on('[name="side"]', (i) => { this.side = i.value as 'content' | 'style'; void this.render(); });
      on('[name="chatMode"]', (i) => void this.edit((b) => {
        b.chat.custom = i.value !== 'foundry';
        b.chat.lines = i.value === 'lines';
        if (b.chat.lines && !b.lines.length) b.lines = linesFrom(b.chat);
      }));
      on('[name="pair"]', (i) => void this.edit((b) => { b.together = i.value === 'together'; }));
      on('.sr-right [data-save]', () => void this.saveForm());
      on('[name="observer"]', (i) => void writeObserver(i.value));
      on('[name="hideInterface"]', (i) => void writeHiding(i.checked));
      on('[name="alsoHide"]', (i) => void writeAlsoHide(i.value.trim()));
      on('[name="panel"]', () => void writeHiddenPanels(readTicks(root, 'panel') ?? []));
      bindCamera(root.querySelector('.sr-camera-form')!);
      bindImages(root.querySelector('.sr-images-form')!);
      bindObs(root.querySelector('.sr-obs')!);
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
      void offerGuide(this.tabGroups.primary, this as any);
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
      this.#hooks.push(['userConnected', Hooks.on('userConnected', () => { if (this.rendered) void this.render(); })]);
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
      const actors = readTicks(form, 'actor');
      const show = readTicks(form, 'show');
      const values = readForm(form);
      await this.edit((b) => {
        // The form names the lines by their number, so they must be there.
        if (b.chat.lines) b.lines = linesOf(b);
        for (const [name, value] of Object.entries(values)) foundry.utils.setProperty(b, name, value);
        if (actors) b.actors = actors;
        if (show) b.show = show as ShowKind[];
      });
    }

    async preview(): Promise<void> {
      const page = this.element.querySelector('.sr-preview-page') as HTMLElement | null;
      if (!page) return;
      const box = page.parentElement!;
      this.#resize?.disconnect();
      this.#resize = new ResizeObserver(() => {
        const piece = this.closeUp ? this.layout.pieces.find((p) => p.block.id === this.selected) : null;
        page.classList.toggle('sr-alone', !!piece);
        const scale = piece ? Math.min(3, (box.clientWidth - 16) / piece.width, (box.clientHeight - 16) / piece.height) : box.clientWidth / 1920;
        page.style.transform = piece
          ? `translate(${(box.clientWidth - piece.width * scale) / 2 - piece.x * scale}px, ${(box.clientHeight - piece.height * scale) / 2 - piece.y * scale}px) scale(${scale})`
          : `scale(${scale})`;
        // While its page is hidden nothing can scroll.
        page.querySelectorAll<HTMLElement>('.sr-chat').forEach(showLastMessages);
        page.querySelectorAll<HTMLElement>('.sr-turns').forEach(showCurrentTurn);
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
      page.querySelectorAll<HTMLElement>('.sr-turns').forEach(showCurrentTurn);
    }
  };
}

export const pieceName = (block: Block, actorId: string | null): string =>
  actorId ? `${personOf(actorId)?.name ?? '?'} - ${block.name}` : block.name;

async function copy(text: string): Promise<void> {
  await game.clipboard.copyPlainText(text);
  ui.notifications.info(game.i18n.format('SHOWRUNNER.Copied', { text }));
}

/** open: the sections to open on that page. */
export async function openMain(tab: Tab = 'overlays', open: string[] = []): Promise<any> {
  if (!game.user.isGM) return null;
  MainApp ??= define();
  const app = new MainApp();
  open.forEach((key) => app.opened.add(key));
  if (app.rendered) app.changeTab(tab, 'primary');
  else app.tabGroups.primary = tab;
  await app.render({ force: true });
  app.bringToFront();
  if (tab !== 'overlays') return app;
  try {
    await scanAvatars();
    if (!avatarFolderFound()) await app.render();
  } catch (error) {
    console.error('Showrunner | The avatar folder could not be read', error);
  }
  return app;
}
