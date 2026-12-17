import type { Rule } from '../core/types.ts';
import { strayControls } from './bidi-stray-controls.ts';
import { unisolatedLtr } from './bidi-unisolated-ltr.ts';
import { lookalikeLetters } from './chars-lookalikes.ts';
import { presentationForms } from './chars-presentation-forms.ts';
import { repeatedSpaces } from './chars-repeated-spaces.ts';
import { strayTatweel } from './chars-stray-tatweel.ts';
import { mixedDigits } from './digits-mixed.ts';
import { extraKeys } from './i18n-extra-keys.ts';
import { missingKeys } from './i18n-missing-keys.ts';
import { placeholderDrift } from './i18n-placeholders.ts';
import { pluralForms } from './i18n-plural-forms.ts';
import { untranslated } from './i18n-untranslated.ts';
import { latinPunctuationInArabic } from './punct-latin-in-arabic.ts';
import { punctuationSpacing } from './punct-spacing.ts';

export {
    extraKeys,
    latinPunctuationInArabic,
    lookalikeLetters,
    missingKeys,
    mixedDigits,
    placeholderDrift,
    pluralForms,
    presentationForms,
    punctuationSpacing,
    repeatedSpaces,
    strayControls,
    strayTatweel,
    unisolatedLtr,
    untranslated,
};

/** Every built-in rule, sorted by id. */
export const allRules: readonly Rule[] = [
    strayControls,
    unisolatedLtr,
    lookalikeLetters,
    presentationForms,
    repeatedSpaces,
    strayTatweel,
    mixedDigits,
    extraKeys,
    missingKeys,
    placeholderDrift,
    pluralForms,
    untranslated,
    latinPunctuationInArabic,
    punctuationSpacing,
];

/** Looks up a built-in rule by its id, such as `punct/latin-in-arabic`. */
export function getRule(id: string): Rule | undefined {
    return allRules.find((rule) => rule.id === id);
}
