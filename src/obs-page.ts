import { isOurPage } from './stream-page.js';

const TRIES = 'showrunner.pageTries';

/** Which page this OBS source is for, written by Send to OBS in its custom CSS. Empty outside OBS. */
const purpose = (): string => getComputedStyle(document.documentElement).getPropertyValue('--showrunner-page').trim();

/** A few times in a row at most: if the server always sends us elsewhere, a page is better than an endless loop. */
function mayTry(): boolean {
  try {
    const recent = (JSON.parse(sessionStorage.getItem(TRIES) ?? '[]') as number[]).filter((at) => Date.now() - at < 120000);
    if (recent.length >= 4) return false;
    sessionStorage.setItem(TRIES, JSON.stringify([...recent, Date.now()]));
    return true;
  } catch { return false; }
}

/**
 * When OBS starts it has no login, and after it Foundry (or the host) opens the same page in every source.
 * Each source goes back to its own.
 */
export function keepOwnPage(): void {
  if (!(window as any).obsstudio) return;
  let left = 200;
  // OBS adds the style only when the page has finished loading.
  const timer = setInterval(() => {
    const page = purpose();
    if (!page && --left > 0) return;
    clearInterval(timer);
    const right = page === 'overlays' ? isOurPage() : page === 'game' ? game.view === 'game' : true;
    if (right) return;
    if (!mayTry()) { console.warn(`Showrunner | The server keeps opening another page instead of "${page}"`); return; }
    document.documentElement.style.visibility = 'hidden';
    location.replace(`${foundry.utils.getRoute(page === 'overlays' ? 'stream' : 'game')}${page === 'overlays' ? '?showrunner' : ''}`);
  }, 300);
}
