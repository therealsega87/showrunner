import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { cropOf, type Rect } from '../src/model.js';
import { answer, socketUrl } from '../src/obs/client.js';
import { sha256 } from '../src/obs/sha256.js';
import { isGameUrl, isOverlayUrl, markCss, matchingScene, pieceAt, reloadPages, sameServer, shownBy, syncObs, type Plan } from '../src/obs/sync.js';

it('computes the same digest as Node, for any length', () => {
  for (const text of ['', 'abc', 'è una prova', ...[55, 56, 63, 64, 65, 200].map((n) => 'x'.repeat(n))]) {
    expect(sha256(text)).toBe(createHash('sha256').update(text).digest('base64'));
  }
  expect(answer('p', 's', 'c')).toHaveLength(44);
});

it('completes the address', () => {
  expect(['', '127.0.0.1', 'pc:5000', 'wss://x.y/'].map(socketUrl)).toEqual(['ws://127.0.0.1:4455', 'ws://127.0.0.1:4455', 'ws://pc:5000', 'wss://x.y:4455']);
});

it('recognises our pages', () => {
  expect(isOverlayUrl('http://a:30000/route/stream?showrunner')).toBe(true);
  expect(isOverlayUrl('http://a:30000/stream')).toBe(false);
  expect(isGameUrl('http://a/game')).toBe(true);
  expect(isGameUrl(undefined)).toBe(false);
});

/** A small OBS: scenes with items, and browser sources. */
function fakeObs(scenes: Record<string, any[]> = { Main: [] }, inputs: Record<string, any> = {}) {
  let id = 100;
  const calls: string[] = [];
  const add = (scene: string, sourceName: string) => {
    const item = { sceneItemId: ++id, sourceName, sceneItemTransform: { positionX: 0, positionY: 0 } as any };
    scenes[scene].push(item);
    return { sceneItemId: id };
  };
  const request = async (type: string, d: any = {}): Promise<any> => {
    calls.push(type);
    switch (type) {
      case 'GetSceneList': return { scenes: Object.keys(scenes).filter((n) => !n.startsWith('group:')).map((sceneName) => ({ sceneName })) };
      case 'GetGroupSceneItemList': return { sceneItems: structuredClone(scenes[`group:${d.sceneName}`]) };
      case 'GetSceneItemList': return { sceneItems: structuredClone(scenes[d.sceneName]) };
      case 'GetInputList': return { inputs: Object.keys(inputs).map((inputName) => ({ inputName })) };
      case 'GetInputSettings': return { inputSettings: inputs[d.inputName] };
      case 'SetInputSettings': Object.assign(inputs[d.inputName], d.inputSettings); return {};
      case 'CreateScene': scenes[d.sceneName] = []; return {};
      case 'CreateInput': inputs[d.inputName] = d.inputSettings; return add(d.sceneName, d.inputName);
      case 'CreateSceneItem': return add(d.sceneName, d.sourceName);
      case 'SetSceneItemTransform': Object.assign((scenes[d.sceneName] ?? scenes[`group:${d.sceneName}`]).find((i) => i.sceneItemId === d.sceneItemId).sceneItemTransform, d.sceneItemTransform); return {};
      case 'SetSceneItemIndex': { const list = scenes[d.sceneName]; const i = list.findIndex((x) => x.sceneItemId === d.sceneItemId); list.splice(d.sceneItemIndex, 0, ...list.splice(i, 1)); return {}; }
      default: throw new Error(type);
    }
  };
  return { request, scenes, inputs, calls };
}
const rect = (x: number, y: number, width = 100, height = 100): Rect => ({ x, y, width, height });
const plan = (places: Record<string, Rect>, more: Partial<Plan> = {}): Plan => ({
  scene: 'Main', scenes: [], previous: {}, overlayUrl: 'http://f/stream?showrunner', gameUrl: null, pieces: Object.entries(places).map(([key, r]) => ({ key, ...r })), ...more,
});
const cropped = (r: Rect, sourceName = 'Pezzi') => {
  const c = cropOf(r);
  return { sceneItemId: r.x * 10000 + r.y, sourceName, sceneItemTransform: { cropLeft: c.left, cropTop: c.top, cropRight: c.right, cropBottom: c.bottom, positionX: 777, scaleX: 2 } };
};
const pezzi = () => ({ Pezzi: { url: 'http://localhost:30000/stream?showrunner', width: 1920, height: 1080 } });

describe('sending to OBS', () => {
  it('starts from nothing: one source, one crop each, the map below', async () => {
    const obs = fakeObs();
    const result = await syncObs(obs.request, plan({ a: rect(0, 0), b: rect(100, 0) }, { scene: 'Showrunner', gameUrl: 'http://f/game' }));
    expect(result).toEqual({ created: 2, updated: 0, kept: 0, game: true, elsewhere: null });
    expect(Object.keys(obs.inputs)).toEqual(['Showrunner Game', 'Showrunner Overlays']);
    const items = obs.scenes.Showrunner;
    expect(items.map((i) => i.sourceName)).toEqual(['Showrunner Game', 'Showrunner Overlays', 'Showrunner Overlays']);
    expect(shownBy(items[2].sceneItemTransform)).toEqual(rect(100, 0));
  });

  it('sending twice changes nothing', async () => {
    const obs = fakeObs();
    const places = { a: rect(0, 0), b: rect(100, 0) };
    await syncObs(obs.request, plan(places, { gameUrl: 'http://f/game' }));
    const before = structuredClone(obs.scenes);
    expect(await syncObs(obs.request, plan(places, { gameUrl: 'http://f/game', previous: places }))).toEqual({ created: 0, updated: 0, kept: 2, game: false, elsewhere: null });
    expect(obs.scenes).toEqual(before);
  });

  it('adopts the crops already made by hand and adds only what is new', async () => {
    const obs = fakeObs({ Main: [cropped(rect(0, 0)), cropped(rect(100, 0))] }, pezzi());
    expect(await syncObs(obs.request, plan({ a: rect(0, 0), b: rect(100, 0), c: rect(200, 0) }))).toMatchObject({ created: 1, kept: 2 });
    expect(Object.keys(obs.inputs)).toEqual(['Pezzi']);
    expect(obs.scenes.Main[0].sceneItemTransform.positionX).toBe(777);
  });

  it('follows a piece that moved or grew, in every scene of this world, and leaves its position in OBS alone', async () => {
    const obs = fakeObs({ Main: [cropped(rect(0, 0)), cropped(rect(100, 0))], Other: [cropped(rect(0, 0))] }, pezzi());
    // a goes where b was, b goes elsewhere.
    const result = await syncObs(obs.request, plan({ a: rect(100, 0, 150, 100), b: rect(500, 500) }, { previous: { a: rect(0, 0), b: rect(100, 0) }, scenes: ['Other'] }));
    expect(result).toMatchObject({ created: 0, updated: 3 });
    expect(obs.scenes.Main.map((i) => shownBy(i.sceneItemTransform))).toEqual([rect(100, 0, 150, 100), rect(500, 500)]);
    expect(shownBy(obs.scenes.Other[0].sceneItemTransform)).toEqual(rect(100, 0, 150, 100));
    expect(obs.scenes.Main[0].sceneItemTransform).toMatchObject({ positionX: 777, scaleX: 2 });
  });

  it('leaves the scenes of another campaign alone', async () => {
    const obs = fakeObs({ Main: [], Campaign2: [cropped(rect(0, 0))] }, pezzi());
    expect(await syncObs(obs.request, plan({ a: rect(0, 0, 300, 300) }, { previous: { a: rect(0, 0) } }))).toMatchObject({ created: 1, updated: 0 });
    expect(shownBy(obs.scenes.Campaign2[0].sceneItemTransform)).toEqual(rect(0, 0));
    expect(await matchingScene(obs.request, [rect(0, 0)])).toBe('Campaign2');
    expect(await matchingScene(fakeObs({ Campaign2: [cropped(rect(0, 0))] }, pezzi()).request, [rect(5, 5)])).toBeNull();
  });

  it('finds crops inside groups and does not make them twice', async () => {
    const obs = fakeObs({ Main: [{ sceneItemId: 9, sourceName: 'Cards', isGroup: true, sceneItemTransform: {} }], 'group:Cards': [cropped(rect(0, 0))] }, pezzi());
    expect(await syncObs(obs.request, plan({ a: rect(200, 0) }, { previous: { a: rect(0, 0) } }))).toMatchObject({ created: 0, updated: 1 });
    expect(shownBy(obs.scenes['group:Cards'][0].sceneItemTransform)).toEqual(rect(200, 0));
  });

  it('knows the crops of every overlay source, and copies the one in this scene', async () => {
    const two = { Other: { url: 'http://f/stream?showrunner', width: 1920, height: 1080 }, ...pezzi() };
    const obs = fakeObs({ Main: [cropped(rect(0, 0))] }, two);
    expect(await syncObs(obs.request, plan({ a: rect(0, 0), b: rect(100, 0) }))).toMatchObject({ created: 1, kept: 1 });
    expect(obs.scenes.Main[1].sourceName).toBe('Pezzi');
  });

  it('warns when the source in OBS opens another Foundry', async () => {
    const obs = fakeObs({ Main: [cropped(rect(0, 0))] }, pezzi());
    expect((await syncObs(obs.request, plan({ a: rect(0, 0) }, { overlayUrl: 'https://my.game/stream?showrunner' }))).elsewhere).toBe('http://localhost:30000');
    expect(sameServer('http://localhost:30000/stream', 'http://192.168.1.5:30000/stream')).toBe(true);
    expect(sameServer('http://localhost:30000/stream', 'http://localhost:30001/stream')).toBe(false);
  });

  it('respects a crop the GM trimmed', async () => {
    const obs = fakeObs({ Main: [cropped(rect(10, 10, 80, 80))] }, pezzi());
    expect(await syncObs(obs.request, plan({ a: rect(0, 0) }, { previous: { a: rect(0, 0) } }))).toMatchObject({ created: 0, updated: 0, kept: 1 });
  });

  it('uses the page left uncropped, never deletes, and fixes the page size', async () => {
    const obs = fakeObs({ Main: [{ sceneItemId: 1, sourceName: 'Pezzi', sceneItemTransform: {} }, cropped(rect(900, 900))] }, { Pezzi: { url: 'http://f/stream?showrunner' } });
    expect(await syncObs(obs.request, plan({ a: rect(0, 0) }, { previous: { gone: rect(900, 900) } }))).toMatchObject({ created: 1 });
    expect(obs.scenes.Main).toHaveLength(2);
    expect(obs.inputs.Pezzi).toMatchObject({ width: 1920, height: 1080 });
  });

  it('reloads only our pages, from their own address', async () => {
    const obs = fakeObs({}, { ...pezzi(), Map: { url: 'http://f/game' }, Other: { url: 'http://x/' } });
    expect(await reloadPages(obs.request, 5)).toBe(2);
    expect(obs.inputs.Other.url).toBe('http://x/');
    expect(isOverlayUrl(obs.inputs.Pezzi.url)).toBe(true);
    expect(obs.inputs.Map.url).toBe('http://f/game?reload=5');
  });
});

it('finds the piece under a crop', () => {
  expect(pieceAt(rect(110, 10, 50, 50), { a: rect(0, 0), b: rect(100, 0) })).toBe('b');
  expect(pieceAt(rect(700, 700), { a: rect(0, 0) })).toBeNull();
});

it('tells every source which page it is for, and keeps the CSS written by the user', async () => {
  const obs = fakeObs({ Main: [cropped(rect(0, 0))] }, { Pezzi: { url: 'http://f/stream?showrunner', width: 1920, height: 1080, css: 'body { color: red; }' }, Map: { url: 'http://f/game' }, Theirs: { url: 'http://other/game' }, Web: { url: 'http://f/news' } });
  await syncObs(obs.request, plan({ a: rect(0, 0) }));
  expect(obs.inputs.Pezzi.css).toMatch(/^body \{ color: red; \}\n[^]*body\.vtt[^]*\n:root \{ --showrunner-page: overlays; \}$/);
  expect(obs.inputs.Map.css).toMatch(/background-color[^]*\n:root \{ --showrunner-page: game; \}$/);
  expect([obs.inputs.Theirs.css, obs.inputs.Web.css]).toEqual([undefined, undefined]);
  expect(markCss(markCss('x', 'game'), 'overlays')).toBe(markCss('x', 'overlays'));
  // The CSS written by the versions before 0.7.1.
  expect(markCss('x\n:root { --showrunner-page: game; }', 'game')).toBe(markCss('x', 'game'));
  obs.calls.length = 0;
  await syncObs(obs.request, plan({ a: rect(0, 0) }));
  expect(obs.calls).not.toContain('SetInputSettings');
});
