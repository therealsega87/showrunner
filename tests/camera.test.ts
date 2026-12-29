import { describe, expect, it } from 'vitest';
import { around, cleanCamera, frame, glide, inArea, sameToken, settled } from '../src/camera-model.js';

const screen = { width: 1920, height: 1080 };
const token = { x: 1000, y: 1000, width: 100, height: 100 };

it('repairs damaged settings and starts switched off', () => {
  expect(cleanCamera('x')).toMatchObject({ follow: 'off', tokens: [], movement: 'smooth', zoom: 100 });
  expect(cleanCamera({ follow: 'party', zoom: 9999, offsetX: -90, tokens: [{ token: 'a' }, { token: 'a', actor: '', z: 1 }] }))
    .toMatchObject({ follow: 'party', zoom: 300, offsetX: -40, tokens: [{ token: 'a', actor: '' }] });
});

it('finds a character again on another scene, but not the twin of an unlinked token', () => {
  expect(sameToken({ token: 'a', actor: 'x' }, { token: 'b', actor: 'x' })).toBe(true);
  expect(sameToken({ token: 'a', actor: '' }, { token: 'b', actor: '' })).toBe(false);
});

describe('framing', () => {
  it('centres the subject at the chosen zoom', () => {
    expect(frame(cleanCamera({ zoom: 150 }), token, screen, 100)).toEqual({ x: 1050, y: 1050, scale: 1.5 });
  });
  it('puts the subject to the right with a positive horizontal position', () => {
    const view = frame(cleanCamera({ offsetX: 25, zoom: 200 }), token, screen, 100);
    expect((1050 - view.x) * view.scale).toBe(480);
  });
  it('fits everyone, with room around, and never gets closer than allowed', () => {
    const wide = around([token, { x: 4900, y: 1000, width: 100, height: 100 }]);
    const camera = cleanCamera({ framing: 'fit', margin: 4, zoom: 100 });
    expect(frame(camera, wide, screen, 100).scale).toBeCloseTo(1920 / 4800);
    expect(frame(cleanCamera({ framing: 'fit', margin: 1, zoom: 100 }), token, screen, 100).scale).toBe(1);
  });
});

describe('movement', () => {
  const now = { x: 0, y: 0, scale: 1 };
  it('stays still inside the middle area', () => {
    const camera = cleanCamera({ area: 40 });
    expect(inArea(camera, now, { x: 380, y: 0, scale: 1 }, screen)).toBe(true);
    expect(inArea(camera, now, { x: 390, y: 0, scale: 1 }, screen)).toBe(false);
    expect(inArea(camera, now, { x: 0, y: 0, scale: 1.5 }, screen)).toBe(false);
  });
  it('stops a little earlier when asked, so a small step does not start it again', () => {
    expect(settled(now, { x: 4, y: 0, scale: 1 })).toBe(false);
    expect(settled(now, { x: 4, y: 0, scale: 1 }, 5)).toBe(true);
  });
  it('arrives, and moves the same at 30 and 60 frames', () => {
    const goal = { x: 1000, y: 500, scale: 2 };
    let a = now, b = now;
    for (let i = 0; i < 30; i++) a = glide(a, goal, 4, 1000 / 30);
    for (let i = 0; i < 60; i++) b = glide(b, goal, 4, 1000 / 60);
    expect(a.x).toBeCloseTo(b.x, 6);
    expect(a.scale).toBeCloseTo(b.scale, 6);
    for (let i = 0; i < 300; i++) a = glide(a, goal, 4, 1000 / 30);
    expect(settled(a, goal)).toBe(true);
  });
});
