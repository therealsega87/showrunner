/**
 * A formula people can read: "1d20 + 11" instead of "1d20r1=1 + 5 + 6 + 0". Keeps what changes how the dice are read,
 * such as advantage. Anything more than dice and numbers added together stays as it is.
 */
export function tidyFormula(roll: { formula: string; terms?: any[] }): string {
  let text = '';
  let bonus = 0;
  let sign = 1;
  for (const term of roll.terms ?? []) {
    if (term.operator === '+' || term.operator === '-') sign = term.operator === '-' ? -sign : sign;
    else if (term.operator) return roll.formula;
    else if (typeof term.faces === 'number') {
      const keep = (term.modifiers ?? []).filter((m: string) => /^k[hl]/i.test(m)).join('');
      text += `${text ? (sign < 0 ? ' - ' : ' + ') : sign < 0 ? '-' : ''}${term.number}d${term.faces}${keep}`;
      sign = 1;
    } else if (typeof term.number === 'number') { bonus += sign * term.number; sign = 1; } else return roll.formula;
  }
  if (!text) return roll.formula;
  return bonus ? `${text} ${bonus < 0 ? '-' : '+'} ${Math.abs(bonus)}` : text;
}
