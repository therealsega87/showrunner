/** The rows of the turn order. No Foundry code here. */

export interface Row { name: string; count: number; current: boolean; down: boolean }

const keyOf = (combatant: any): string | null =>
  (typeof combatant.getGroupingKey === 'function' ? combatant.getGroupingKey() : combatant.group?.id) ?? null;

/** The name its players see on the map: the one of a band may hold notes of the GM. */
function groupName(members: any[]): string {
  const names = members.map((c) => c.token?.name ?? c.name);
  const actor = members[0].token?.baseActor?.prototypeToken?.name ?? members[0].name;
  return names.every((n) => n === names[0]) || !names.every((n) => n.includes(actor)) ? names[0] : actor;
}

/**
 * One row for each combatant, or for each group: those of Foundry, the bands of Minion! and the ones D&D 5e makes by itself,
 * exactly as in the combat tracker. Hidden combatants are not even counted: the number would tell that they are there.
 */
export function turnRows(combat: any): Row[] {
  const groups = new Map<string, any[]>();
  for (const combatant of combat.turns) {
    if (combatant.hidden) continue;
    const key = keyOf(combatant) ?? `one:${combatant.id}`;
    groups.set(key, [...(groups.get(key) ?? []), combatant]);
  }
  const now = combat.combatant?.id;
  return [...groups.values()].map((members) => {
    const standing = members.filter((c) => !c.isDefeated).length;
    return {
      name: members.length > 1 ? groupName(members) : members[0].name,
      count: members.length > 1 ? standing : 1,
      current: members.some((c) => c.id === now),
      down: standing === 0,
    };
  });
}
