import type { SystemAdapter } from './adapter.js';
import { dnd5e } from './dnd5e.js';
import { generic } from './generic.js';

/** dnd5e goes through the same door every other system will use. */
export const adapter = (): SystemAdapter => (game.system.id === 'dnd5e' ? dnd5e : generic);
