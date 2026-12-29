import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const read = (file: string): string => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const manifest = JSON.parse(read('module.json'));

it('has one version everywhere, ready for a release', () => {
  expect(JSON.parse(read('package.json')).version).toBe(manifest.version);
  expect(JSON.parse(read('package-lock.json')).version).toBe(manifest.version);
  expect(read('CHANGELOG.md')).toMatch(new RegExp(`^## ${manifest.version.replaceAll('.', '\\.')}\\b`, 'm'));
  expect(manifest.download).toBe(`${manifest.url}/releases/download/v${manifest.version}/module.zip`);
  expect(manifest.manifest).toBe(`${manifest.url}/releases/latest/download/module.json`);
});

it('names files that exist, and the id the code uses', () => {
  for (const file of [...manifest.styles, ...manifest.languages.map((l: { path: string }) => l.path), manifest.license]) expect(existsSync(new URL(`../${file}`, import.meta.url))).toBe(true);
  for (const file of manifest.esmodules) expect(existsSync(new URL(`../${file.replace('dist/', 'src/').replace('.js', '.ts')}`, import.meta.url))).toBe(true);
  expect(read('src/store.ts')).toContain(`export const MODULE_ID = '${manifest.id}';`);
});
