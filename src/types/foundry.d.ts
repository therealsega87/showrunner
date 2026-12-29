// Minimal ambient types: only what this early version touches.
declare const game: any;
declare const ui: any;
declare const canvas: any;
declare const CONFIG: any;
declare const foundry: any;
declare const Hooks: {
  on(name: string, fn: (...args: any[]) => unknown): number;
  off(name: string, id: number): void;
  once(name: string, fn: (...args: any[]) => unknown): number;
};
