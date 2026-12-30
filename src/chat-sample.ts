/** Messages that exist only in the editor, to choose the look of the chat without sending anything. */
let sample: Promise<any[]> | null = null;

/** A d20 that shows the number we need: only its look matters. */
async function d20(formula: string, wanted?: number): Promise<any> {
  const D20 = CONFIG.Dice?.D20Roll ?? foundry.dice.Roll;
  for (let i = 0; i < 400; i++) {
    const roll = await new D20(formula, {}, { criticalSuccess: 20, criticalFailure: 1 }).evaluate();
    const shown = roll.dice[0]?.total;
    if (wanted ? shown === wanted : shown > 1 && shown < 20) return roll;
  }
  return new D20(formula, {}, { criticalSuccess: 20, criticalFailure: 1 }).evaluate();
}

async function build(): Promise<any[]> {
  const people = game.actors.filter((a: any) => a.type === 'character').slice(0, 4);
  const Message = CONFIG.ChatMessage.documentClass;
  const make = (i: number, data: object): any => {
    const actor = people[i % Math.max(1, people.length)];
    return new Message({ author: game.user.id, timestamp: Date.now(), speaker: { alias: actor?.name ?? 'Akra', actor: actor?.id ?? null }, ...data });
  };
  /** The system's own card where we know it, a plain roll everywhere else. In D&D only attacks can be critical. */
  const roll = async (i: number, flavor: string, formula: string, wanted?: number): Promise<any> => {
    const rolls = [(await d20(formula, wanted)).toJSON()];
    const types = CONFIG.ChatMessage.dataModels ?? {};
    try {
      if (wanted && types.attack) return make(i, { type: 'attack', flavor, rolls });
      if (types.check) return make(i, { type: 'check', flavor, rolls, system: { ability: 'wis', skill: 'prc', type: 'ability' } });
    } catch { /* The plain one. */ }
    return make(i, { flavor, rolls });
  };
  const pair = async (formula: string, rollType: string): Promise<object> => {
    const roll = await new foundry.dice.Roll(formula).evaluate();
    roll.options.rollType = rollType;
    return roll.toJSON();
  };
  return [
    make(0, { content: '<p>Did you hear that? Something moved behind the door.</p>' }),
    await roll(1, 'Wisdom (Perception) Check', '1d20 + 5'),
    await roll(2, 'Longsword - Attack Roll', '1d20 + 7', 20),
    await roll(3, 'Dagger - Attack Roll', '1d20 + 6', 1),
    // Only our own lines know how to show the two rolls together: see renderLines.
    make(0, { flavor: 'Warhammer', flags: { showrunner: { pair: true } }, rolls: [await pair('1d20 + 9', 'attack'), await pair('1d8 + 6', 'damage')] }),
  ];
}

/** Without them the chat is only empty: the rest of the preview must be drawn anyway. */
export const sampleMessages = (): Promise<any[]> => (sample ??= build().catch((error) => { console.warn('Showrunner | No sample messages', error); return []; }));
