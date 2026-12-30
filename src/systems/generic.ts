import { bar, commonFields, defeated, field, number, pretend, readCommon, rehearsal, type SystemAdapter, type Value } from './adapter.js';

/** Any system: identity, conditions, and whatever the character's token bars point to. */
export const generic: SystemAdapter = {
  id: 'generic',
  fields: () => [...commonFields(), ...['1', '2'].flatMap((n) => [
    field(`bar${n}`, 'Health', `Bar${n}`), field(`bar${n}Value`, 'Health', `Bar${n}Value`),
  ])],
  // Not every system has hit points in the first bar, so only the mark on the token counts.
  down: (actor) => defeated(actor) || rehearsal.now?.ratio === 0,
  read(actor, id): Value | null {
    const match = /^bar([12])(Value)?$/.exec(id);
    if (!match) return readCommon(actor, id);
    const path = actor.prototypeToken?.[`bar${match[1]}`]?.attribute;
    const data = path ? foundry.utils.getProperty(actor.system, path) : null;
    if (typeof data === 'number') return match[2] ? number(data) : null;
    if (!data) return null;
    const { value } = pretend(data.value, data.max);
    return match[2] ? { text: `${value ?? 0}/${data.max ?? 0}` } : bar(value, data.max);
  },
};
