import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** What a Foundry 14 window is made of. A field of ours with one of these names replaces it, and TypeScript cannot tell. */
const FOUNDRY = ['parts', 'window', 'classList', 'id', 'title', 'element', 'form', 'minimized', 'rendered', 'state', 'hasFrame', 'children', 'parent', 'render', 'close',
  'setPosition', 'attachWindow', 'detachWindow', 'renderChild', 'minimize', 'maximize', 'bringToFront', 'changeTab', 'submit', 'addEventListener', 'removeEventListener', 'dispatchEvent', 'options', 'position', 'tabGroups'];

it('never replaces a part of Foundry in our windows', () => {
  const folder = new URL('../src/apps/', import.meta.url);
  let fields = 0;
  for (const file of readdirSync(folder)) {
    // Fields, methods and getters: one step inside "return class", which is itself inside a function.
    const code = readFileSync(new URL(file, folder), 'utf8');
    for (const [, name] of code.matchAll(/^ {4}(?:async |get |set )?(\w+)(?:: [^=;(\n]+)?(?: = |\()/gm)) {
      if (['constructor', 'if', 'for', 'return'].includes(name)) continue;
      fields++;
      // Adding something to a method of Foundry is fine, as long as its own still runs.
      if (code.includes(`super.${name}(`)) continue;
      expect(FOUNDRY, `${file}: ${name}`).not.toContain(name);
    }
  }
  expect(fields).toBeGreaterThan(40);
});
