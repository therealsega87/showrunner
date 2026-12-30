import { onStoreChange, readRehearsal } from './store.js';
import { rehearsal } from './systems/adapter.js';

/** A hit, a worse one, down, a cure and some temporary points, while the turn goes from one card to the next. */
const STEPS = [{ ratio: 1, temp: 0 }, { ratio: 0.45, temp: 0 }, { ratio: 0.15, temp: 0 }, { ratio: 0, temp: 0 }, { ratio: 0.8, temp: 0 }, { ratio: 0.8, temp: 0.3 }].map((step, turn) => ({ ...step, turn }));
const PACE = 1800;
let timer = 0;

/** Plays the trial when the GM starts it. draw is called at every step, and at the end with the real values. */
export function followRehearsal(draw: () => void): () => void {
  let last = readRehearsal();
  return onStoreChange(() => {
    const at = readRehearsal();
    if (at === last) return;
    last = at;
    clearTimeout(timer);
    const play = (i: number): void => {
      rehearsal.now = STEPS[i] ?? null;
      draw();
      if (rehearsal.now) timer = window.setTimeout(() => play(i + 1), PACE);
    };
    play(0);
  });
}
