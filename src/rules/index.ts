import type { Rule } from '../core/types.ts';
import { latinPunctuationInArabic } from './punct-latin-in-arabic.ts';

export { latinPunctuationInArabic };

/** Every built-in rule, sorted by id. */
export const allRules: readonly Rule[] = [latinPunctuationInArabic];

/** Looks up a built-in rule by its id, such as `punct/latin-in-arabic`. */
export function getRule(id: string): Rule | undefined {
    return allRules.find((rule) => rule.id === id);
}
