import { party } from '../avatar.js';
import { createBlock, createStyle, type Block, type PageData } from '../model.js';
import { adoptSamples, dropSamples, SAMPLE_PEOPLE } from '../samples.js';
import { changePage, readGreeted, readLayout, readSent, writeGreeted, writePage } from '../store.js';
import { t } from '../systems/adapter.js';
import { adapter } from '../systems/index.js';
import { characterCard } from './card.js';

function sampleBlocks(): Block[] {
  const make = (kind: Block['kind'], name: string, more: Partial<Block>): Block => ({ ...createBlock(kind, foundry.utils.randomID(), name), sample: true, ...more });
  const card = characterCard();
  const armor = adapter().fields().some((f) => f.id === 'ac');
  if (armor) {
    card.items.push({
      id: foundry.utils.randomID(), field: 'ac', text: '', when: 'always', image: '', slices: 1, x: 186, y: 154, width: 44, height: 40,
      style: { ...createStyle(), size: 22, align: 'center', shadow: 'outline', box: 'custom', fill: '#7a1f1f', border: 2, borderColor: '#c9a227', radius: 20 },
    });
  }
  return [
    make('card', t('Kind.card'), { actors: SAMPLE_PEOPLE.map((a) => a.id), ...card }),
    make('chat', t('Kind.chat'), { height: 460, messages: 4 }),
    make('turns', t('Kind.turns'), { height: 300, style: { ...createBlock('turns', 'x', '').style, box: 'custom', size: 28 } }),
    make('text', t('Samples.Title'), { width: 620, height: 70, text: t('Samples.Text'), style: { ...createStyle(), font: 'Modesto Condensed', size: 48, weight: 400, shadow: 'outline' } }),
  ];
}

const add = (data: PageData): void => { data.blocks.push(...sampleBlocks()); };
export const showSamples = (): Promise<unknown> => changePage(add);
export const removeSamples = (): Promise<unknown> => changePage(dropSamples);
export const useSamples = (): Promise<unknown> => changePage((data) => adoptSamples(data, party().map((a) => a.id)));

/** Once for each world, and never in one that already has its own overlays. */
export async function greet(): Promise<void> {
  if (readGreeted()) return;
  const { data } = readLayout();
  if (!data.blocks.length && !readSent().scenes.length) {
    add(data);
    await writePage(data);
  }
  await writeGreeted();
}
