import { around, frame, glide, inArea, sameToken, settled, type Camera, type View } from './camera-model.js';
import type { Rect } from './model.js';
import { party } from './avatar.js';
import { isObserver, onStoreChange, readCamera } from './store.js';

/** Moves the map on the observer's page. Every other page only changes the settings. */
export function startCamera(): void {
  let camera = readCamera();
  let active = false;
  let moving = true;
  let changingLevel = false;
  const refresh = (): void => {
    camera = readCamera();
    active = isObserver() && camera.follow !== 'off';
    moving = true;
  };
  onStoreChange(refresh);
  refresh();

  const tick = (): void => {
    if (!active || !canvas.ready || canvas.loading || changingLevel) return;
    const wanted = subjects(camera);
    const level = otherLevel(wanted);
    if (level) {
      changingLevel = true;
      void canvas.scene.view({ level }).catch((error: unknown) => console.warn('Showrunner | Could not change level', error)).finally(() => { changingLevel = false; });
      return;
    }
    // Nothing the players can see: stay on the last shot and give nothing away.
    const boxes = wanted.filter((t) => t.visible && !t.document.hidden).map(boxOf);
    if (!boxes.length) return;
    const screen = { width: window.innerWidth, height: window.innerHeight };
    const now: View = { x: canvas.stage.pivot.x, y: canvas.stage.pivot.y, scale: canvas.stage.scale.x };
    const goal: View = canvas._constrainView(frame(camera, around(boxes), screen, canvas.grid.size));
    if (settled(now, goal, camera.movement === 'area' ? 5 : 0.5)) { moving = false; return; }
    if (camera.movement !== 'smooth' && !moving && inArea(camera, now, goal, screen)) return;
    moving = true;
    canvas.pan(camera.movement === 'cut' ? goal : glide(now, goal, camera.speed, Math.min(canvas.app.ticker.elapsedMS, 100)));
  };

  let ticker: any = null;
  Hooks.on('canvasReady', () => {
    moving = true;
    if (ticker === canvas.app.ticker) return;
    ticker = canvas.app.ticker;
    ticker.add(tick);
  });
}

function boxOf(token: any): Rect {
  const { x, y } = token.center;
  const { width, height } = token.document.getSize();
  return { x: x - width / 2, y: y - height / 2, width, height };
}

function partyTokens(): any[] {
  const ids = new Set(party().map((a) => a.id));
  return canvas.tokens.placeables.filter((t: any) => ids.has(t.document.actorId));
}

function subjects(camera: Camera): any[] {
  if (camera.follow === 'tokens') {
    return canvas.tokens.placeables.filter((t: any) => camera.tokens.some((f) => sameToken(f, followed(t.document))));
  }
  if (camera.follow === 'turn') {
    const combat = game.combats?.find((c: any) => c.active && c.started);
    if (combat) {
      const current = combat.combatant;
      const token = current && !current.hidden ? canvas.tokens.get(current.tokenId) : null;
      return token ? [token] : [];
    }
  }
  return partyTokens();
}

/** An unlinked token shares its actor with its twins, so only its own id counts. */
export const followed = (token: any): { token: string; actor: string } => ({ token: token.id, actor: token.actorLink ? token.actorId ?? '' : '' });

/** The level to show when every player's token we follow is on another one. An enemy never moves the page to its level. */
function otherLevel(tokens: any[]): string | null {
  const owned = tokens.filter((t) => t.actor?.hasPlayerOwner && !t.document.hidden);
  const levels = new Set(owned.map((t) => t.document.level));
  const [level] = levels;
  return levels.size === 1 && level && canvas.level && level !== canvas.level.id && canvas.scene.levels?.has(level) ? level : null;
}
