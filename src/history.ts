/** Steps back and forward. No Foundry code here. */
export class History<T> {
  #steps: { before: T; after: T }[] = [];
  #at = 0;
  #limit: number;
  #same: (value: T) => string;

  constructor(same: (value: T) => string, limit = 50) {
    this.#same = same;
    this.#limit = limit;
  }

  get canUndo(): boolean { return this.#at > 0; }
  get canRedo(): boolean { return this.#at < this.#steps.length; }

  add(before: T, after: T): void {
    if (this.#same(before) === this.#same(after)) return;
    this.#steps = [...this.#steps.slice(0, this.#at), { before, after }].slice(-this.#limit);
    this.#at = this.#steps.length;
  }

  /** What to go back to. When the present is not what we left, somebody else changed it: the steps are of no use any more. */
  step(way: 'undo' | 'redo', present: T): T | null {
    const step = this.#steps[way === 'undo' ? this.#at - 1 : this.#at];
    if (!step) return null;
    const [from, to] = way === 'undo' ? [step.after, step.before] : [step.before, step.after];
    if (this.#same(from) !== this.#same(present)) {
      this.#steps = [];
      this.#at = 0;
      return null;
    }
    this.#at += way === 'undo' ? -1 : 1;
    return to;
  }
}
