import { avatarFolderFound, party } from '../avatar.js';
import { unsent } from '../model.js';
import { MODULE_ID, observer, onStoreChange, readAvatarFolder, readAvatars, readAir, readObs, readSent, readSetupAlone, writeSetupAlone } from '../store.js';
import { t } from '../systems/adapter.js';
import { openMain } from './main-window.js';
import { when } from './obs.js';
import { offerGuide, showGuide } from './guide.js';
import { openWindow } from './single.js';

const ID = 'showrunner-setup';
let SetupApp: any = null;

/** The characters the OBS user cannot see. The camera skips them, and so does the map vision. */
export const unseen = (): any[] => { const user = observer(); return user ? party().filter((a) => !a.testUserPermission(user, 'OBSERVER')) : []; };

/** Raises the permission of the OBS user on those characters, never of anybody else, and never lowers one. */
export async function permit(): Promise<void> {
  const user = observer();
  const actors = unseen();
  if (!user || !actors.length) return;
  const names = foundry.utils.escapeHTML(actors.map((a) => a.name).join(', '));
  const sure = await foundry.applications.api.DialogV2.confirm({
    window: { title: 'SHOWRUNNER.Setup.Permit', icon: 'fa-solid fa-eye' },
    content: `<p>${game.i18n.format('SHOWRUNNER.Setup.PermitText', { user: foundry.utils.escapeHTML(user.name), names })}</p>`,
  });
  if (!sure) return;
  for (const actor of actors) await actor.update({ ownership: { [user.id]: foundry.CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER } });
}

interface Step { id: string; ok: boolean; title: string; text: string; button: string; off?: boolean }
export function setupSteps(): Step[] {
  const user = observer();
  const blind = unseen();
  const people = party();
  const pictures = people.filter((a) => readAvatars()[a.id]).length;
  const { worked } = readObs();
  const sent = readSent();
  const { pieces } = readAir();
  const waiting = sent.scenes.length ? unsent(pieces, sent.places) : pieces.length;
  const text = (key: string, data: object = {}): string => game.i18n.format(`SHOWRUNNER.Setup.${key}`, data);
  return [
    { id: 'observer', ok: !!user, title: t('Settings.Observer.Name'), text: user ? text('Observer', { name: user.name }) : t('Setup.NoObserver'), button: t(user ? 'Setup.Change' : 'Setup.Choose') },
    { id: 'permit', ok: !!user && !blind.length, title: t('Setup.Permissions'), text: !user ? t('Setup.First') : blind.length ? text('Blind', { names: blind.map((a) => a.name).join(', ') }) : t('Setup.Seen'), button: t('Setup.Permit'), off: !blind.length },
    { id: 'avatars', ok: avatarFolderFound(), title: t('Avatar.Title'), text: avatarFolderFound() ? text('Avatars', { count: pictures, total: people.length, folder: readAvatarFolder() }) : t('Avatar.NoFolder'), button: t('Avatar.Folder') },
    { id: 'obs', ok: worked > 0, title: t('Setup.Obs'), text: worked ? game.i18n.format('SHOWRUNNER.Obs.Worked', { time: when(worked) }) : t('Setup.NoObs'), button: t(worked ? 'Setup.Change' : 'Obs.Connect') },
    { id: 'overlays', ok: pieces.length > 0 && !waiting, title: t('Pieces.Overlays'), text: !pieces.length ? t('Pieces.None') : waiting ? game.i18n.format('SHOWRUNNER.Obs.Unsent', { count: waiting }) : t('Obs.UpToDate'), button: t('Setup.Go') },
  ];
}

function define(): any {
  const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
  return class extends HandlebarsApplicationMixin(ApplicationV2) {
    static DEFAULT_OPTIONS = {
      id: ID, tag: 'form', classes: ['showrunner', 'standard-form'],
      window: { title: 'SHOWRUNNER.Setup.Title', icon: 'fa-solid fa-list-check', resizable: true },
      position: { width: 560, height: 'auto' },
      actions: {
        guide(this: any) { return showGuide('setup', this); },
        step: (_e: Event, el: HTMLElement) => {
          const { step } = el.dataset;
          if (step === 'permit') return permit();
          return openMain(step === 'observer' ? 'game' : step === 'obs' ? 'obs' : 'overlays', step === 'avatars' ? ['avatars'] : []);
        },
      },
    };

    static PARTS = { main: { template: `modules/${MODULE_ID}/templates/setup.hbs` } };

    offered = new Set<string>();
    #stop: (() => void)[] = [];

    constructor(options?: object) {
      const open = openWindow(ID);
      if (open) return open;
      super(options);
    }

    async _prepareContext(): Promise<object> {
      const steps = setupSteps();
      return { steps, title: game.i18n.format('SHOWRUNNER.Setup.Ready', { count: steps.filter((s) => s.ok).length, total: steps.length }), alone: readSetupAlone() };
    }

    async _onRender(context: object, options: object): Promise<void> {
      await super._onRender(context, options);
      if (!this.#stop.length) {
        const draw = (): void => { if (this.rendered) void this.render(); };
        const id = Hooks.on('updateActor', draw);
        this.#stop = [onStoreChange(draw), () => Hooks.off('updateActor', id)];
      }
      this.element.querySelector('[name="alone"]').addEventListener('change', (event: Event) => void writeSetupAlone((event.target as HTMLInputElement).checked));
      void offerGuide('setup', this as any);
    }

    _getHeaderControls(): object[] {
      return [...super._getHeaderControls(), { icon: 'fa-solid fa-circle-question', label: 'SHOWRUNNER.Guide.Open', action: 'guide' }];
    }

    _onClose(options: object): void {
      super._onClose(options);
      this.#stop.forEach((fn) => fn());
      this.#stop = [];
    }
  };
}

export function openSetup(): any {
  if (!game.user.isGM) return null;
  SetupApp ??= define();
  return new SetupApp().render({ force: true });
}

/** Only for the GM who asked for it. */
export function remindSetup(): void {
  if (readSetupAlone() && setupSteps().some((s) => !s.ok)) openSetup();
}
