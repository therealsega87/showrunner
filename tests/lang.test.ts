import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { NOTES, ROLLS } from '../src/chat-kinds.js';
import { BAR_LOOKS, CHAT_LOOKS, CHOICES, KINDS, LINE_PARTS, WORDS } from '../src/model.js';

const root = new URL('../', import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, root), 'utf8');
const files = (folder: string): string[] => readdirSync(new URL(folder, root), { recursive: true }).map(String).filter((f) => /\.(ts|hbs)$/.test(f)).map((f) => `${folder}${f}`);
const lang = JSON.parse(read('lang/en.json')).SHOWRUNNER;
const text = (key: string): unknown => key.split('.').reduce((o: any, part) => o?.[part], lang);
const code = [...files('src/'), ...files('templates/')].map(read).join('\n');

it('has every text the windows ask for', () => {
  const keys = new Set([...code.matchAll(/SHOWRUNNER\.([\w.]+\w)(?=["'`])/g), ...code.matchAll(/\bt\('([\w.]+)'\)/g)].map((m) => m[1]));
  expect(keys.size).toBeGreaterThan(150);
  expect([...keys].filter((key) => key !== 'Tab' && typeof text(key) !== 'string')).toEqual([]);
});

it('has a name for every choice', () => {
  const name = (key: string): string => key[0].toUpperCase() + key.slice(1);
  const wanted = [
    ...Object.entries(CHOICES).filter(([key]) => key !== 'when').flatMap(([key, list]) => list.map((v) => `${name(key)}.${v}`)),
    ...CHOICES.when.map((v) => `Card.When.${v}`), ...KINDS.map((k) => `Kind.${k}`), ...[...KINDS, 'avatar', 'hpBar', 'ac'].map((k) => `About.${k}`),
    ...[...ROLLS, ...NOTES].map((k) => `Show.${k}`), ...LINE_PARTS.map((k) => `Line.${k}`), ...WORDS.map((k) => `Rolled.${k}`), ...Object.keys(BAR_LOOKS).map((k) => `BarLooks.${k}`), ...Object.keys(CHAT_LOOKS).map((k) => `Chat.Looks.${k}`),
  ];
  expect(wanted.filter((key) => typeof text(key) !== 'string')).toEqual([]);
});

it('keeps no text that nobody uses', () => {
  const all: string[] = [];
  const walk = (value: any, path: string): void => { if (typeof value === 'string') all.push(path); else for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k); };
  walk(lang, '');
  // Built from a value: "Show.attack" is asked for as `Show.${value}`.
  const built = [...code.matchAll(/(?:SHOWRUNNER\.|`)([A-Z]\w*(?:\.\w+)*\.)\$\{/g)].map((m) => m[1]);
  const prefixes = [...built, ...Object.keys(CHOICES).map((k) => `${k[0].toUpperCase()}${k.slice(1)}.`), 'Tab.', 'Side.', 'Field.', 'Group.', 'Short.', 'Camera.Follow.', 'Camera.Movement.', 'Camera.Framing.', 'Setup.', 'Settings.', 'Menu.'];
  expect(all.filter((key) => !prefixes.some((p) => key.startsWith(p)) && !/^Pieces\.\w+Text$/.test(key) && !code.includes(`confirm('${key.slice(7)}'`) && !new RegExp(`['"\`.]${key.replaceAll('.', '\\.')}['"\`]`).test(code))).toEqual([]);
});
