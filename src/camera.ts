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
  let levelRetry = 0;
  let partyIds = new Set<string>();
  let partyRead = 0;
  const refresh = (): void => {
    camera = readCamera();
    active = isObserver() && camera.follow !== 'off';
    moving = true;
  };
  onStoreChange(refresh);
  refresh();

  /** Asking every actor who owns it is slow in a big world, and this runs at every frame. */
  const partyTokens = (): any[] => {
    if (Date.now() - partyRead > 1000) {
      partyIds = new Set(party().map((a) => a.id));
      partyRead = Date.now();
    }
    return canvas.scene.tokens.filter((t: any) => partyIds.has(t.actorId));
  };

  /** An error here would stop the whole map: Foundry draws it in the same loop. */
  const tick = (): void => {
    if (!active || !canvas.ready || canvas.loading || changingLevel) return;
    try {
      step();
    } catch (error) {
      active = false;
      console.error('Showrunner | The camera stopped. Change a camera option to start it again.', error);
    }
  };

  const step = (): void => {
    const wanted = subjects(camera, partyTokens);
    const level = Date.now() > levelRetry ? otherLevel(wanted) : null;
    if (level) {
      changingLevel = true;
      // If the page cannot change level, do not ask again at every frame.
      levelRetry = Date.now() + 3000;
      void changeLevel(level).finally(() => { changingLevel = false; });
      return;
    }
    // Nothing the players can see: stay on the last shot and give nothing away.
    const boxes = wanted.filter((t) => !t.hidden && t.object?.visible).map((t) => boxOf(t.object));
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

async function changeLevel(level: string): Promise<void> {
  try { await canvas.scene.view({ level }); } catch (error) { console.warn('Showrunner | Could not change level', error); }
}

/** Token documents and not drawn tokens: Foundry draws only those on the levels in view. */
function subjects(camera: Camera, partyTokens: () => any[]): any[] {
  if (camera.follow === 'tokens') {
    return canvas.scene.tokens.filter((t: any) => camera.tokens.some((f) => sameToken(f, followed(t))));
  }
  if (camera.follow === 'turn') {
    // A fight left open on another scene must not freeze the camera on this one.
    const current = game.combats?.find((c: any) => c.active && c.started)?.combatant;
    if (current?.sceneId === canvas.scene.id) {
      const token = !current.hidden ? canvas.scene.tokens.get(current.tokenId) : null;
      return token ? [token] : [];
    }
  }
  return partyTokens();
}

/** An unlinked token shares its actor with its twins, so only its own id counts. */
export const followed = (token: any): { token: string; actor: string } => ({ token: token.id, actor: token.actorLink ? token.actorId ?? '' : '' });

/** The level to show when every player's token we follow is on another one. An enemy never moves the page to its level. */
function otherLevel(tokens: any[]): string | null {
  if (!canvas.level) return null;
  const shown = tokens.filter((t) => !t.hidden);
  if (!shown.length || shown.some((t) => t.level === canvas.level.id)) return null;
  const levels = new Set(shown.filter((t) => t.actor?.hasPlayerOwner).map((t) => t.level));
  const [level] = levels;
  return levels.size === 1 && canvas.scene.levels?.has(level) ? level : null;
}
