import { party } from '../avatar.js';
import { allFonts } from '../fonts.js';
import { adopt, fontsOf, merge, picturesOf, readShared, share, ShareError } from '../share.js';
import { personOf } from '../samples.js';
import { changePage, readAir, readImages, readLayout, writeImages } from '../store.js';
import { t } from '../systems/adapter.js';

const people = (list: any[]): { id: string; name: string; token: string }[] => list.map((a) => ({ id: a.id, name: a.name, token: a.prototypeToken?.name ?? '' }));
const fileName = (name: string): string => name.normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'overlay';

function download(name: string, only?: string): void {
  const data = share(readLayout().data, (id) => personOf(id)?.name, readImages(), only);
  foundry.utils.saveDataToFile(JSON.stringify(data, null, 2), 'application/json', `showrunner-${fileName(name)}.json`);
}

export const exportAll = (): void => download(game.world.title);
export function exportOne(id: string): void {
  const block = readLayout().data.blocks.find((b) => b.id === id);
  if (block) download(block.name, id);
}

/** What the file names but this world does not have. It is only told: the overlays work anyway. */
async function lacks(blocks: Parameters<typeof fontsOf>[0]): Promise<string[]> {
  const fonts = allFonts();
  const pictures = await Promise.all(picturesOf(blocks).map(async (src) => ((await foundry.canvas.srcExists(src)) ? '' : src)));
  return [...fontsOf(blocks).filter((f) => !fonts.includes(f)), ...pictures.filter(Boolean)];
}

export async function importFile(): Promise<void> {
  const answer = await foundry.applications.api.DialogV2.prompt({
    window: { title: 'SHOWRUNNER.Share.Import', icon: 'fa-solid fa-file-import' },
    position: { width: 460 },
    content: `<div class="form-group"><label>${t('Share.File')}</label><div class="form-fields"><input type="file" name="file" accept=".json,application/json"></div></div>
      <label class="checkbox"><input type="radio" name="mode" value="add" checked> ${t('Share.Add')}</label>
      <label class="checkbox"><input type="radio" name="mode" value="replace"> ${t('Share.Replace')}</label>
      <p class="hint">${t('Share.Hint')}</p>`,
    ok: { label: 'SHOWRUNNER.Share.Import', callback: (_e: Event, button: HTMLButtonElement) => ({ file: (button.form!.elements.namedItem('file') as HTMLInputElement).files?.[0], mode: (button.form!.elements.namedItem('mode') as RadioNodeList).value }) },
    rejectClose: false,
  });
  if (!answer?.file) return;
  try {
    const shared = readShared(await answer.file.text());
    const incoming = adopt(shared, people(game.actors.contents), people(party()));
    const replace = answer.mode === 'replace';
    if (replace && readAir().pieces.length) download(`${game.world.title}-backup`);
    const layout = await changePage((data) => { Object.assign(data, merge(data, incoming, replace, () => foundry.utils.randomID())); });
    if (replace && shared.images) await writeImages(shared.images);
    ui.notifications.info(game.i18n.format('SHOWRUNNER.Share.Done', { count: incoming.blocks.length }));
    if (incoming.missing.length) ui.notifications.warn(game.i18n.format('SHOWRUNNER.Share.Missing', { names: incoming.missing.join(', ') }));
    if (layout.unplaced.length) ui.notifications.error(t('Pieces.Full'));
    const lost = await lacks(incoming.blocks);
    if (lost.length) ui.notifications.warn(game.i18n.format('SHOWRUNNER.Share.Lacks', { names: lost.join(', ') }), { permanent: true });
  } catch (error) {
    if (!(error instanceof ShareError)) throw error;
    ui.notifications.error(t(`Share.Problem.${error.problem}`));
  }
}
