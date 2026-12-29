/** Talks to the WebSocket server that OBS 28 and later include (protocol 5). No Foundry code here. */
import { sha256 } from './sha256.js';

export type Request = (type: string, data?: object) => Promise<any>;
export type ObsProblem = 'unreachable' | 'password' | 'lost';
export class ObsError extends Error {
  constructor(readonly problem: ObsProblem) { super(problem); }
}
export interface Obs { request: Request; close(): void }

const PATIENCE = 6000;

export function socketUrl(address: string): string {
  const plain = address.trim().replace(/\/+$/, '') || '127.0.0.1';
  const full = /^wss?:\/\//i.test(plain) ? plain : `ws://${plain}`;
  return /:\d+$/.test(full) ? full : `${full}:4455`;
}

export const answer = (password: string, salt: string, challenge: string): string => sha256(sha256(password + salt) + challenge);

export function connectObs(address: string, password: string): Promise<Obs> {
  return new Promise((resolve, reject) => {
    let socket: WebSocket;
    try { socket = new WebSocket(socketUrl(address)); } catch { reject(new ObsError('unreachable')); return; }
    const waiting = new Map<string, { resolve: (v: any) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
    let ready = false;
    let count = 0;
    const fail = (problem: ObsProblem): void => {
      clearTimeout(patience);
      reject(new ObsError(problem));
      for (const w of waiting.values()) { clearTimeout(w.timer); w.reject(new ObsError('lost')); }
      waiting.clear();
      socket.close();
    };
    const patience = setTimeout(() => fail('unreachable'), PATIENCE);
    const send = (op: number, d: object): void => socket.send(JSON.stringify({ op, d }));

    const request: Request = (type, data = {}) => new Promise((done, failed) => {
      if (socket.readyState !== WebSocket.OPEN) { failed(new ObsError('lost')); return; }
      const requestId = String(++count);
      const timer = setTimeout(() => { waiting.delete(requestId); failed(new ObsError('lost')); }, PATIENCE);
      waiting.set(requestId, { resolve: done, reject: failed, timer });
      send(6, { requestType: type, requestId, requestData: data });
    });

    socket.onmessage = (event) => {
      const { op, d } = JSON.parse(String(event.data));
      if (op === 0) {
        const auth = d.authentication;
        if (auth && !password) { fail('password'); return; }
        send(1, { rpcVersion: 1, eventSubscriptions: 0, ...(auth && { authentication: answer(password, auth.salt, auth.challenge) }) });
      } else if (op === 2) {
        ready = true;
        clearTimeout(patience);
        resolve({ request, close: () => socket.close() });
      } else if (op === 7) {
        const w = waiting.get(d.requestId);
        if (!w) return;
        waiting.delete(d.requestId);
        clearTimeout(w.timer);
        if (d.requestStatus.result) w.resolve(d.responseData ?? {});
        else w.reject(new Error(`OBS ${d.requestType}: ${d.requestStatus.comment ?? d.requestStatus.code}`));
      }
    };
    // 4009 is OBS refusing the password.
    socket.onclose = (event) => fail(event.code === 4009 ? 'password' : ready ? 'lost' : 'unreachable');
  });
}
