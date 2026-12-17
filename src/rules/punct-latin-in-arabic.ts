import { protectedMask } from '../core/protected.ts';
import type { Rule, RuleReport } from '../core/types.ts';

const REPLACEMENTS: Readonly<Record<string, { readonly arabic: string; readonly name: string }>> = {
    ',': { arabic: '،', name: 'comma' },
    ';': { arabic: '؛', name: 'semicolon' },
    '?': { arabic: '؟', name: 'question mark' },
};

const LETTER = /\p{L}/u;
const ARABIC = /\p{Script=Arabic}/u;
const DIGIT = /\p{Nd}/u;

type Neighbour = 'arabic' | 'other' | 'none';

/**
 * Latin `,` `;` `?` used in Arabic text. The punctuation is checked against the nearest
 * letter on each side, skipping spaces, digits, symbols and protected spans: it is reported
 * when either neighbour is an Arabic letter, so punctuation between two Latin runs is left
 * alone. Number separators (`1,000`), URLs, emails, placeholders, HTML and code spans are
 * never touched.
 */
export const latinPunctuationInArabic: Rule = {
    id: 'punct/latin-in-arabic',
    description: 'Use Arabic punctuation (، ؛ ؟) instead of Latin , ; ? in Arabic text.',
    severity: 'error',
    fixable: true,
    check({ text, syntax }) {
        const reports: RuleReport[] = [];
        let mask: boolean[] | undefined;

        for (let i = 0; i < text.length; i++) {
            const replacement = REPLACEMENTS[text.charAt(i)];
            if (!replacement) continue;
            mask ??= protectedMask(text, syntax);
            if (mask[i]) continue;
            if (isDigit(text.charAt(i - 1)) && isDigit(text.charAt(i + 1))) continue;

            const before = neighbour(text, mask, i, -1);
            const after = neighbour(text, mask, i, 1);
            if (before !== 'arabic' && after !== 'arabic') continue;

            reports.push({
                start: i,
                end: i + 1,
                message: `Use the Arabic ${replacement.name} "${replacement.arabic}" instead of "${text.charAt(i)}".`,
                fix: { start: i, end: i + 1, text: replacement.arabic },
            });
        }

        return reports;
    },
};

function isDigit(ch: string): boolean {
    return ch !== '' && DIGIT.test(ch);
}

function neighbour(text: string, mask: readonly boolean[], from: number, step: 1 | -1): Neighbour {
    for (let i = from + step; i >= 0 && i < text.length; i += step) {
        if (mask[i]) continue;
        const ch = text.charAt(i);
        if (LETTER.test(ch)) return ARABIC.test(ch) ? 'arabic' : 'other';
    }
    return 'none';
}
