import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { neverGiveUp } from '../src/on-air.js';

/** A socket that keeps only its listeners, as Foundry has filled it. */
class Wire {
  fns = new Map<string, ((x?: any) => void)[]>();
  connected = true;
  on(name: string, fn: (x?: any) => void) { this.fns.set(name, [...(this.fns.get(name) ?? []), fn]); return this; }
  off(name: string) { this.fns.delete(name); return this; }
  hear(name: string, x?: any) { this.fns.get(name)?.forEach((fn) => fn(x)); }
}
let socket: any, left: any, reload: any;
beforeEach(() => {
  vi.useFakeTimers();
  left = vi.fn(); reload = vi.fn();
  socket = Object.assign(new Wire(), { io: Object.assign(new Wire(), { reconnectionAttempts: vi.fn() }), connect: vi.fn(), disconnect: vi.fn() });
  for (const name of ['session', 'shutdown', 'logOut']) socket.on(name, left);
  socket.io.on('reconnect', left);
  vi.stubGlobal('window', { obsstudio: {}, setInterval });
  vi.stubGlobal('document', { addEventListener: vi.fn() });
  vi.stubGlobal('location', { reload, search: '', href: '' });
  vi.stubGlobal('ui', { notifications: {} });
  vi.stubGlobal('game', { view: 'game', userId: 'obs', user: { id: 'obs' }, socket, users: new Map(), settings: { get: () => '' } });
  neverGiveUp();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('stays on its last picture when the world is closed, and comes back with it', () => {
  socket.hear('disconnect');
  socket.hear('shutdown');
  socket.hear('session', null);
  socket.hear('session', { sessionId: 'x', userId: null });
  vi.advanceTimersByTime(9000);
  expect(left).not.toHaveBeenCalled();
  expect(reload).not.toHaveBeenCalled();
  expect(socket.connect).toHaveBeenCalledTimes(2);
  socket.hear('session', { sessionId: 'y', userId: 'obs' });
  expect(reload).toHaveBeenCalledTimes(1);
});

it('does not load the map again after a break nobody notices', () => {
  socket.hear('disconnect');
  vi.advanceTimersByTime(1000);
  socket.hear('session', { sessionId: 'x', userId: 'obs' });
  expect(reload).not.toHaveBeenCalled();
  socket.hear('disconnect');
  vi.advanceTimersByTime(6000);
  socket.hear('session', { sessionId: 'x', userId: 'obs' });
  expect(reload).toHaveBeenCalledTimes(1);
});
