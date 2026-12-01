/**
 * Picking the right word for a count.
 *
 * English has two forms, Russian three (1 кристалл, 2 кристалла, 5 кристаллов)
 * and Arabic six, so "n + 's'" is wrong in two of the app's three languages.
 * The browser already knows each language's rules; this just asks it.
 */
export type PluralForms = { other: string } & Partial<Record<Intl.LDMLPluralRule, string>>;

const rules = new Map<string, Intl.PluralRules>();

export function plural(locale: string, n: number, forms: PluralForms): string {
  let rule = rules.get(locale);
  if (!rule) {
    rule = new Intl.PluralRules(locale);
    rules.set(locale, rule);
  }
  return forms[rule.select(n)] ?? forms.other;
}
