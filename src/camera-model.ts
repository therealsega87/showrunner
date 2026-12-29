/** What the game camera follows and how it moves. No Foundry code here. */
import { isObject, oneOf, whole, type Point, type Rect } from './model.js';

export const FOLLOW = ['off', 'tokens', 'party', 'turn'] as const;
export const MOVEMENT = ['smooth', 'area', 'cut'] as const;
export const FRAMING = ['fixed', 'fit'] as const;

/** The actor finds the same character again on another scene. */
export interface Followed { token: string; actor: string }

export interface Camera {
  follow: (typeof FOLLOW)[number];
  tokens: Followed[];
  /** smooth: always centred. area: still until the subject leaves the middle. cut: the same, without a glide. */
  movement: (typeof MOVEMENT)[number];
  /** 1 slow, 10 fast. */
  speed: number;
  /** Size of the middle area, percent of the screen. */
  area: number;
  framing: (typeof FRAMING)[number];
  /** Percent. With "fit" it is the closest the camera may get. */
  zoom: number;
  /** Squares left around the subjects, "fit" only. */
  margin: number;
  /** Where the subject sits, percent of the screen from the centre. */
  offsetX: number;
  offsetY: number;
}

export interface View extends Point { scale: number }
export interface Screen { width: number; height: number }

export function cleanCamera(raw: unknown): Camera {
  const c = isObject(raw) ? raw : {};
  const tokens = (Array.isArray(c.tokens) ? c.tokens : [])
    .filter((t): t is Followed => isObject(t) && typeof t.token === 'string' && typeof t.actor === 'string')
    .map(({ token, actor }) => ({ token, actor }));
  return {
    follow: oneOf(c.follow, FOLLOW, 'off'),
    tokens,
    movement: oneOf(c.movement, MOVEMENT, 'smooth'),
    speed: whole(c.speed, 1, 10, 4),
    area: whole(c.area, 10, 80, 40),
    framing: oneOf(c.framing, FRAMING, 'fixed'),
    zoom: whole(c.zoom, 20, 300, 100),
    margin: whole(c.margin, 1, 20, 4),
    offsetX: whole(c.offsetX, -40, 40, 0),
    offsetY: whole(c.offsetY, -40, 40, 0),
  };
}

export const sameToken = (a: Followed, b: Followed): boolean => a.token === b.token || (!!a.actor && a.actor === b.actor);

export function around(rects: Rect[]): Rect {
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  return { x, y, width: Math.max(...rects.map((r) => r.x + r.width)) - x, height: Math.max(...rects.map((r) => r.y + r.height)) - y };
}

/** The view that frames the subject as asked. */
export function frame(camera: Camera, subject: Rect, screen: Screen, square: number): View {
  let scale = camera.zoom / 100;
  if (camera.framing === 'fit') {
    const space = camera.margin * square * 2;
    scale = Math.min(scale, screen.width / (subject.width + space), screen.height / (subject.height + space));
  }
  return {
    x: subject.x + subject.width / 2 - (camera.offsetX / 100) * screen.width / scale,
    y: subject.y + subject.height / 2 - (camera.offsetY / 100) * screen.height / scale,
    scale,
  };
}

/** True while the subject is still in the middle area, at about the right zoom. */
export const inArea = (camera: Camera, now: View, goal: View, screen: Screen): boolean =>
  Math.abs(goal.x - now.x) * now.scale <= (camera.area / 200) * screen.width
  && Math.abs(goal.y - now.y) * now.scale <= (camera.area / 200) * screen.height
  && Math.abs(goal.scale / now.scale - 1) < 0.1;

/** Close enough to stop. The end of a glide is very slow, so the "area" movement stops a few pixels before. */
export const settled = (now: View, goal: View, pixels = 0.5): boolean =>
  Math.abs(goal.x - now.x) * now.scale < pixels && Math.abs(goal.y - now.y) * now.scale < pixels && Math.abs(goal.scale / now.scale - 1) < pixels / 500;

/** One step towards the goal. The result does not depend on the frame rate. */
export function glide(now: View, goal: View, speed: number, ms: number): View {
  const part = 1 - Math.exp(-ms * speed / 1500);
  const step = (a: number, b: number): number => a + (b - a) * part;
  return { x: step(now.x, goal.x), y: step(now.y, goal.y), scale: now.scale * (goal.scale / now.scale) ** part };
}
