import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { GUIDES } from '../src/apps/guide.js';
import { arrange, cleanPage, createBlock, emptyPage } from '../src/model.js';
import { adoptSamples, dropSamples, onAir } from '../src/samples.js';
import { share } from '../src/share.js';

const page = () => {
  const data = emptyPage();
  data.blocks = [
    { ...createBlock('card', 'demo', 'Demo'), sample: true, actors: ['sample-1', 'sample-2'], slots: { 'sample-1': 1 } },
    { ...createBlock('chat', 'log', 'Log'), sample: true, height: 300 },
    { ...createBlock('card', 'mine', 'Mine'), actors: ['a'] },
  ];
  return arrange(data).data;
};

it('keeps the samples out of the stream, and after saving too', () => {
  const layout = arrange(cleanPage(JSON.parse(JSON.stringify(page()))));
  expect(layout.pieces).toHaveLength(4);
  expect(onAir(layout).pieces.map((p) => p.key)).toEqual(['mine:a']);
});

it('deletes the samples and frees their room, without moving the others', () => {
  const data = page();
  const place = data.places['mine:a'];
  dropSamples(data);
  expect(data.blocks.map((b) => b.id)).toEqual(['mine']);
  expect(data.places).toEqual({ 'mine:a': place });
});

it('gives the samples to the party', () => {
  const data = page();
  const place = data.places['mine:a'];
  adoptSamples(data, ['a', 'b', 'c']);
  const layout = arrange(data);
  expect(onAir(layout).pieces.map((p) => p.key).sort()).toEqual(['demo:a', 'demo:b', 'demo:c', 'log', 'mine:a']);
  expect(layout.data.places['mine:a']).toEqual(place);
  expect(Object.keys(layout.data.places).some((k) => k.includes('sample'))).toBe(false);
  expect(layout.data.blocks[0].slots).toEqual({});
});

it('exports only what is yours', () => {
  const shared = share(page(), (id) => id, null);
  expect(shared.blocks.map((b) => b.id)).toEqual(['mine']);
  expect(share(page(), (id) => id, null, 'demo').blocks[0].sample).toBe(false);
});

it('has a text for every step of the guides, and no other', () => {
  const texts = JSON.parse(readFileSync(new URL('../lang/en.json', import.meta.url), 'utf8')).SHOWRUNNER.Guide;
  for (const [id, steps] of Object.entries(GUIDES)) {
    expect(Object.keys(texts[id]).sort()).toEqual(Object.keys(steps).sort());
    for (const step of Object.values<any>(texts[id])) { expect(step.Title).toBeTruthy(); expect(step.Text.length).toBeLessThan(290); }
  }
});
