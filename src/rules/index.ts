import type { Rule } from '../core/types.ts';
import { mixedDigits } from './digits-mixed.ts';
import { latinPunctuationInArabic } from './punct-latin-in-arabic.ts';
import { punctuationSpacing } from './punct-spacing.ts';

export { latinPunctuationInArabic, mixedDigits, punctuationSpacing };

/** Every built-in rule, sorted by id. */
export const allRules: readonly Rule[] = [
    mixedDigits,
    latinPunctuationInArabic,
    punctuationSpacing,
];

/** Looks up a built-in rule by its id, such as `punct/latin-in-arabic`. */
export function getRule(id: string): Rule | undefined {
    return allRules.find((rule) => rule.id === id);
}
