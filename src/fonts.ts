/** Icons are drawn with fonts too, but nobody writes with them. */
const ICONS = /awesome|icon|glyph|symbol|dice/i;
const bare = (family: string): string => family.trim().replace(/^["']|["']$/g, '');

type Definitions = Record<string, { fonts?: unknown[] }>;
/** Foundry's and the modules' fonts, then the ones the GM added in Foundry's Additional Fonts. */
const defined = (): Definitions[] => [CONFIG.fontDefinitions ?? {}, game.settings.get('core', 'fonts') ?? {}];

/** Fonts written in the style sheets of the system and the modules. */
function fromStyles(): string[] {
  const found: string[] = [];
  const read = (sheet: CSSStyleSheet | null): void => {
    // The sheets of other sites cannot be read.
    let rules: CSSRule[] = [];
    try { rules = [...sheet?.cssRules ?? []]; } catch { return; }
    for (const rule of rules) {
      if (rule instanceof CSSFontFaceRule) found.push(rule.style.getPropertyValue('font-family'));
      else if (rule instanceof CSSImportRule) read(rule.styleSheet);
      else if ('cssRules' in rule) read(rule as unknown as CSSStyleSheet);
    }
  };
  [...document.styleSheets].forEach(read);
  return found;
}

export function allFonts(): string[] {
  const names = [...defined().flatMap((d) => Object.keys(d)), ...fromStyles()].map(bare).filter((f) => f && !ICONS.test(f));
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

/** Foundry loads these only to draw the map, and the page of the overlays has none. */
export async function loadFonts(): Promise<void> {
  const { FontConfig } = foundry.applications.settings.menus;
  await Promise.all(defined().flatMap((d) => Object.entries(d)).map(([family, definition]) => FontConfig.loadFont(family, { fonts: [], ...definition })));
}
