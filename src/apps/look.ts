import { allFonts } from '../fonts.js';
import { BAR_LOOKS, CHAT_LOOKS, CHOICES, linesOf, WORDS, type Block, type BlockStyle } from '../model.js';
import { sampleBar } from '../render.js';
import { MODULE_ID } from '../store.js';
import { t } from '../systems/adapter.js';
import { adapter } from '../systems/index.js';

/** Parts of a window that more than one of them uses. */
export const PARTIALS = ['seg', 'look', 'bar', 'chat', 'catalogue', 'camera-form', 'images-form'].map((name) => `modules/${MODULE_ID}/templates/${name}.hbs`);

type Choice = { value: string; label: string };
const choices = (key: keyof typeof CHOICES): Choice[] => CHOICES[key].map((value) => ({ value, label: t(`${key[0].toUpperCase()}${key.slice(1)}.${value}`) }));
const fontChoices = (current: string[]): Choice[] => [...new Set([...allFonts(), ...current])].map((value) => ({ value, label: value }));

const WEIGHTS = { 300: 'light', 400: 'normal', 600: 'semibold', 700: 'bold', 900: 'black' } as const;

const weightChoices = (current: number): object[] => [...Object.entries(WEIGHTS).map(([value, key]) => ({ value: Number(value), label: t(`Weight.${key}`) })), ...(current in WEIGHTS ? [] : [{ value: current, label: String(current) }])];

export interface Shown { box?: boolean; text?: boolean; labels?: boolean; grid?: boolean; bar?: boolean; image?: boolean; turns?: boolean }
/** What look.hbs needs. show says which options make sense for what is being changed. */
export const look = (style: BlockStyle, show: Shown): object => ({
  // A bar without numbers has no text at all.
  style, show: { ...show, text: show.text && (!show.bar || show.labels || style.barText !== 'none'), title: show.bar || show.turns || show.image },
  weights: weightChoices(style.weight),
  choices: { ...Object.fromEntries((Object.keys(CHOICES) as (keyof typeof CHOICES)[]).map((key) => [key, choices(key)])), font: fontChoices([style.font]) },
  barAligns: style.barText !== 'none' && style.shape === 'bar',
  barLooks: show.bar ? Object.keys(BAR_LOOKS).map((value) => ({ value, label: t(`BarLooks.${value}`), sample: sampleBar(BAR_LOOKS[value]) })) : [],
});

export const chatLook = (block: Block, style = block.chat): object => ({
  mode: !style.custom ? 'foundry' : style.lines ? 'lines' : 'styled', modes: ['foundry', 'styled', 'lines'].map((value) => ({ value, label: t(`ChatMode.${value}`) })),
  together: block.together ? 'together' : 'separate', pairs: ['together', 'separate'].map((value) => ({ value, label: t(`Pair.${value}`) })),
  lines: linesOf(block).map((line, i) => ({ ...line, i, name: t(`Line.${line.part}`), first: !i, weights: weightChoices(line.weight), aligns: choices('align'), fonts: fontChoices([line.font]) })),
  words: WORDS.map((kind) => ({ kind, value: block.words[kind] ?? '', usual: t(`Rolled.${kind}`) })),
  style, looks: Object.entries(CHAT_LOOKS).map(([value, c]) => ({ value, label: t(`Chat.Looks.${value}`), card: c.cardColor, text: c.textColor, total: c.totalColor, accent: c.accent ? c.accentColor : 'transparent' })),
  choices: { cardSides: choices('cardSides'), totalAlign: choices('totalAlign'), font: fontChoices([style.nameFont, style.titleFont, style.textFont, style.totalFont]) },
});

/** The stats to choose from, by group. */
export function catalogue(used: string[] = []): object[] {
  const fields = adapter().fields();
  return [...new Set(fields.map((f) => f.group))].map((name) => ({
    name, fields: fields.filter((f) => f.group === name && !used.includes(f.id)),
  })).filter((g) => g.fields.length);
}

/** The fields marked "data-save", by name. The model checks the values. Lists of ticks are read by who shows them. */
export function readForm(form: HTMLElement): Record<string, unknown> {
  const inputs = [...form.querySelectorAll<HTMLInputElement>('[data-save][name]')].filter((i) => !['actor', 'show'].includes(i.getAttribute('name')!) && (i.type !== 'radio' || i.checked));
  return Object.fromEntries(inputs.map((i) => [i.getAttribute('name')!, i.type === 'checkbox' ? i.checked : i.value]));
}
/** The ticks with that name, or null when the window is not showing them: nothing must be lost for that. */
export function readTicks(form: HTMLElement, name: string): string[] | null {
  const all = [...form.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)];
  return all.length ? all.filter((i) => i.checked).map((i) => i.value) : null;
}

/** Drawing a window again closes its sections: this opens again the ones the GM had opened. */
export function keepOpen(root: HTMLElement, opened: Set<string>): void {
  root.querySelectorAll<HTMLDetailsElement>('details[data-keep]').forEach((d) => {
    const key = d.dataset.keep!;
    d.open = opened.has(key);
    d.addEventListener('toggle', () => { if (d.open) opened.add(key); else opened.delete(key); });
  });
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
