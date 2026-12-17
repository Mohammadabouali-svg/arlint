import { hasArabic } from '../core/arabic.ts';
import { findPlaceholders } from '../core/placeholders.ts';
import { protectedMask } from '../core/protected.ts';
import type { Rule } from '../core/types.ts';

const LATIN = /\p{Script=Latin}/u;
const WHITESPACE = /\s/u;
// Words that stay the same in Arabic UI text: acronyms (OK, API, PDF) and brand names with an
// inner capital (GitHub, iPhone).
const KEPT_WORD = /^(?:[A-Z\d]{1,6}|\p{L}*\p{Ll}\p{Lu}\p{L}*)$/u;

/**
 * Strings in an Arabic locale file that are still in another language: the same as the
 * source text, or with Latin letters and no Arabic. Placeholders, code, URLs and other
 * protected spans don't count, and a single acronym or brand name (`OK`, `PDF`, `GitHub`) is
 * left alone. Only strings with a source text are checked, so it needs a source file.
 */
export const untranslated: Rule = {
    id: 'i18n/untranslated',
    description: 'Translate strings that are still in the source language.',
    severity: 'warning',
    fixable: false,
    scope: 'translation',
    check({ text, source, syntax }) {
        const mask = protectedMask(text, syntax);
        for (const placeholder of findPlaceholders(text)) {
            mask.fill(true, placeholder.start, placeholder.end);
        }
        let prose = '';
        for (let i = 0; i < text.length; i++) prose += mask[i] ? ' ' : text.charAt(i);
        prose = prose.trim();
        if (hasArabic(prose) || !LATIN.test(prose)) return [];
        if (!WHITESPACE.test(prose) && KEPT_WORD.test(prose.replace(/[.!?:]+$/u, ''))) return [];

        return [
            {
                start: 0,
                end: text.length,
                message:
                    text === source
                        ? 'This text is the same as the source text; translate it.'
                        : 'This text has no Arabic; translate it.',
            },
        ];
    },
};
