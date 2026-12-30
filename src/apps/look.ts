import { CHAT_LOOKS, CHOICES, type BlockStyle, type ChatStyle } from '../model.js';
import { MODULE_ID } from '../store.js';
import { t } from '../systems/adapter.js';
import { adapter } from '../systems/index.js';

/** Shared by the main window and the card editor. */
export const PARTIALS = ['look', 'chat'].map((name) => `modules/${MODULE_ID}/templates/${name}.hbs`);

/** Fonts every Foundry has, then the ones the GM added in Foundry's own Additional Fonts. */
function fonts(): string[] {
  const own = ['Signika', 'Modesto Condensed', 'Amiri', 'Bruno Ace'];
  let added: string[] = [];
  try { added = Object.keys(foundry.applications.settings.menus.FontConfig.getAvailableFontChoices()); } catch { /* Only ours. */ }
  return [...new Set([...own, ...added])];
}

type Choice = { value: string; label: string };
const choices = (key: keyof typeof CHOICES): Choice[] => CHOICES[key].map((value) => ({ value, label: t(`${key[0].toUpperCase()}${key.slice(1)}.${value}`) }));
const fontChoices = (current: string[]): Choice[] => [...new Set([...fonts(), ...current])].map((value) => ({ value, label: value }));

export interface Shown { box?: boolean; text?: boolean; grid?: boolean; bar?: boolean; image?: boolean }
export const look = (style: BlockStyle, show: Shown): object => ({
  prefix: 'style', style, show,
  choices: { ...Object.fromEntries((Object.keys(CHOICES) as (keyof typeof CHOICES)[]).map((key) => [key, choices(key)])), font: fontChoices([style.font]) },
});

export const chatLook = (style: ChatStyle): object => ({
  style, looks: Object.keys(CHAT_LOOKS).map((value) => ({ value, label: t(`Chat.Looks.${value}`) })),
  choices: { font: fontChoices([style.nameFont, style.titleFont, style.textFont, style.totalFont]) },
});

/** The stats to choose from, by group. */
export function catalogue(used: string[] = []): object[] {
  const fields = adapter().fields();
  return [...new Set(fields.map((f) => f.group))].map((name) => ({
    name, fields: fields.filter((f) => f.group === name && !used.includes(f.id)),
  })).filter((g) => g.fields.length);
}

/** The fields marked "data-save", by name. The model checks the values. */
export function readForm(form: HTMLElement): Record<string, unknown> {
  const inputs = [...form.querySelectorAll<HTMLInputElement>('[data-save][name]')].filter((i) => i.name !== 'actor' && i.getAttribute('name') !== 'actor');
  return Object.fromEntries(inputs.map((i) => [i.getAttribute('name')!, i.type === 'checkbox' ? i.checked : i.value]));
}

/** Shows only the groups and stats that match the search. */
export function filterCatalogue(root: HTMLElement, search: string): void {
  const query = search.trim().toLowerCase();
  root.querySelectorAll<HTMLDetailsElement>('.sr-catalogue details').forEach((group) => {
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
