import { protectedMask } from '../core/protected.ts';
import type { Rule, RuleReport } from '../core/types.ts';

// Arabic marks always belong to Arabic text; Latin marks only count after an Arabic word.
const ARABIC_MARKS = new Set(['،', '؛', '؟']);
const LATIN_MARKS = new Set([',', ';', '?', '!', ':', '.']);
// Marks that take a space after them when an Arabic word follows directly. The full stop is
// left out: abbreviations such as أ.د are written without a space.
const SPACE_AFTER = new Set(['،', '؛', '؟', ',', ';', '?', '!', ':']);

const LETTER = /\p{L}/u;
const ARABIC = /\p{Script=Arabic}/u;
const BLANK = /[ \t]/;

/**
 * Spacing around punctuation in Arabic text: no space before `،` `؛` `؟` `!` `:` `.` (and
 * Latin `,` `;` `?` after an Arabic word), and a space after them when an Arabic word follows
 * directly. Indentation, ellipses, decimals (`.5`), emoticons (`:)`), emoji shortcodes and
 * protected spans such as URLs and placeholders are left alone.
 */
export const punctuationSpacing: Rule = {
    id: 'punct/spacing',
    description: 'No space before punctuation and one space after it in Arabic text.',
    severity: 'warning',
    fixable: true,
    check({ text, syntax }) {
        const reports: RuleReport[] = [];
        let mask: boolean[] | undefined;

        for (let i = 0; i < text.length; i++) {
            const ch = text.charAt(i);
            if (!ARABIC_MARKS.has(ch) && !LATIN_MARKS.has(ch)) continue;
            mask ??= protectedMask(text, syntax);
            if (mask[i]) continue;
            const arabicBefore = ARABIC_MARKS.has(ch) || previousLetterIsArabic(text, mask, i);
            if (!arabicBefore) continue;

            const blankStart = startOfBlanks(text, i);
            if (blankStart < i && hasSpaceBefore(text, blankStart, i)) {
                reports.push({
                    start: blankStart,
                    end: i,
                    message: `Remove the space before "${ch}".`,
                    fix: { start: blankStart, end: i, text: '' },
                });
            }

            const next = text.charAt(i + 1);
            if (
                SPACE_AFTER.has(ch) &&
                next !== '' &&
                !mask[i + 1] &&
                ARABIC.test(next) &&
                LETTER.test(next)
            ) {
                reports.push({
                    start: i,
                    end: i + 1,
                    message: `Add a space after "${ch}".`,
                    fix: { start: i + 1, end: i + 1, text: ' ' },
                });
            }
        }

        return reports;
    },
};

function startOfBlanks(text: string, end: number): number {
    let start = end;
    while (start > 0 && BLANK.test(text.charAt(start - 1))) start--;
    return start;
}

// Whether the blanks in text[start, mark) are a stray space before the mark at `mark`, rather
// than indentation, an ellipsis, a decimal, an emoticon or a shortcode.
function hasSpaceBefore(text: string, start: number, mark: number): boolean {
    const before = text.charAt(start - 1);
    if (before === '' || before === '\n' || before === '\r') return false;

    const ch = text.charAt(mark);
    const next = text.charAt(mark + 1);
    if (ch === '.' && (next === '.' || before === '.' || before === '…')) return false;
    if (ch === '.' || ch === ':' || ch === '!') {
        // Followed by the end, a space, another mark or an Arabic word: a sentence mark. Else,
        // such as `.5`, `:)` or `:smile:`, is something else.
        return (
            next === '' || /[\s،؛؟,;?!:.]/.test(next) || (ARABIC.test(next) && LETTER.test(next))
        );
    }
    return true;
}

function previousLetterIsArabic(text: string, mask: readonly boolean[], from: number): boolean {
    for (let i = from - 1; i >= 0; i--) {
        if (mask[i]) continue;
        const ch = text.charAt(i);
        if (LETTER.test(ch)) return ARABIC.test(ch);
    }
    return false;
}
