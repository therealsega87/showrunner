import { bar, commonFields, defeated, field, number, pretend, readCommon, signed, word, type Field, type SystemAdapter, type Value } from './adapter.js';

const abilities = (): [string, any][] => Object.entries(CONFIG.DND5E?.abilities ?? {});
const abbreviation = (key: string, config: any): string => String(config?.abbreviation ?? key).toUpperCase();

function abilityFields(): Field[] {
  return abilities().flatMap(([key, config]) => {
    const short = abbreviation(key, config);
    return [['score', 'Scores'], ['mod', 'Modifiers'], ['save', 'Saves']].map(([type, group]) => ({
      id: `${type}.${key}`, group: field('x', group, 'Name').group, label: game.i18n.localize(config.label), short,
    }));
  });
}

export const dnd5e: SystemAdapter = {
  id: 'dnd5e',
  fields: () => [
    ...commonFields(),
    field('classes', 'Identity', 'Classes'),
    field('level', 'Identity', 'Level', 'LV'),
    field('species', 'Identity', 'Species'),
    field('hpBar', 'Health', 'HpBar'),
    field('hp', 'Health', 'Hp', t5('HP')),
    field('hpFull', 'Health', 'HpFull', t5('HP')),
    field('hpMax', 'Health', 'HpMax', 'MAX'),
    field('hpTemp', 'Health', 'HpTemp', 'TEMP'),
    field('deathSaves', 'Health', 'DeathSaves'),
    field('ac', 'Combat', 'Ac', t5('AC')),
    field('spellDc', 'Combat', 'SpellDc', t5('DC')),
    field('initiative', 'Combat', 'Initiative', 'INIT'),
    field('speed', 'Combat', 'Speed'),
    field('prof', 'Combat', 'Prof', 'PROF'),
    ...abilityFields(),
    field('perception', 'State', 'Perception'),
    field('inspiration', 'State', 'Inspiration'),
    field('exhaustion', 'State', 'Exhaustion'),
    ...Array.from({ length: 9 }, (_, i) => ({ ...field(`slots.${i + 1}`, 'Spells', 'Slots', String(i + 1)), label: game.i18n.format('SHOWRUNNER.Field.Slots', { level: i + 1 }) })),
    field('slots.pact', 'Spells', 'PactSlots', 'PACT'),
  ],
  rolled(message) {
    const { skill, tool, ability, type } = message.system ?? {};
    const old = message.flags?.dnd5e?.roll ?? {};
    const config = CONFIG.DND5E ?? {};
    if (type === 'initiative') return '';
    const toolId = tool ?? old.toolId;
    const label = config.skills?.[skill ?? old.skillId]?.label ?? (toolId && game.dnd5e?.documents?.Trait?.keyLabel?.(`tool:${toolId}`)) ?? config.abilities?.[ability ?? old.abilityId ?? old.ability]?.label;
    return label ? game.i18n.localize(label) : '';
  },
  down(actor) {
    const hp = actor.system?.attributes?.hp;
    const max = hp?.effectiveMax ?? hp?.max;
    return defeated(actor) || (max > 0 && pretend(hp.value, max).value === 0);
  },
  read(actor, id): Value | null {
    const system = actor.system ?? {};
    const attributes = system.attributes ?? {};
    const max = attributes.hp?.effectiveMax ?? attributes.hp?.max;
    const hp = pretend(attributes.hp?.value, max, attributes.hp?.temp);
    const [type, key] = id.split('.');
    switch (type) {
      case 'classes': return word(Object.values(actor.classes ?? {}).map((c: any) => `${c.name} ${c.system?.levels ?? ''}`.trim()).join(' / '));
      case 'level': return system.details?.level ? number(system.details.level) : null;
      case 'species': return word(system.details?.race?.name ?? system.details?.race);
      case 'hpBar': return bar(hp.value, max, hp.temp);
      case 'hp': return number(hp.value);
      case 'hpFull': return typeof hp.value === 'number' ? { text: `${hp.value}/${max ?? 0}` } : null;
      case 'hpMax': return number(max);
      case 'hpTemp': return number(hp.temp);
      case 'deathSaves': return hp.value === 0 && attributes.death ? { text: `${attributes.death.success}/${attributes.death.failure}` } : null;
      case 'ac': return number(attributes.ac?.value);
      case 'spellDc': return attributes.spellcasting ? number(attributes.spell?.dc) : null;
      case 'initiative': return signed(attributes.init?.total);
      case 'speed': return attributes.movement?.walk ? number(attributes.movement.walk) : null;
      case 'prof': return signed(attributes.prof);
      case 'score': return number(system.abilities?.[key]?.value);
      case 'mod': return signed(system.abilities?.[key]?.mod);
      case 'save': return signed(system.abilities?.[key]?.save?.value ?? system.abilities?.[key]?.save);
      case 'perception': return number(system.skills?.prc?.passive);
      case 'inspiration': return attributes.inspiration ? { text: '★' } : null;
      case 'exhaustion': return attributes.exhaustion ? number(attributes.exhaustion) : null;
      case 'slots': {
        const slots = system.spells?.[key === 'pact' ? 'pact' : `spell${key}`];
        return slots?.max ? { text: `${slots.value}/${slots.max}` } : null;
      }
      default: return readCommon(actor, id);
    }
  },
};

function t5(key: string): string {
  return game.i18n.localize(`SHOWRUNNER.Short.${key}`);
}
