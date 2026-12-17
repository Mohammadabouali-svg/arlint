import { protectedMask } from '../core/protected.ts';
import type { Rule, RuleReport } from '../core/types.ts';

const TATWEEL = '\u0640';
const MARK = /\p{M}/u;
const ARABIC = /\p{Script=Arabic}/u;
const LETTER = /\p{L}/u;
// Arabic letters that never join the letter after them, so a tatweel after them can't stretch
// anything: hamza, the alef forms, teh marbuta, dal, thal, reh, zain and waw.
const NON_JOINING_FORWARD = new Set([
    '\u0621',
    '\u0622',
    '\u0623',
    '\u0624',
    '\u0625',
    '\u0627',
    '\u0629',
    '\u062F',
    '\u0630',
    '\u0631',
    '\u0632',
    '\u0648',
    '\u0671',
]);

/**
 * Tatweel (`ـ`, U+0640) that can't stretch a letter: at the start of a word, after a space,
 * digit or Latin letter, or after a letter that doesn't join forward (`اـ`, `دـ`). It shows up
 * as a stray line and breaks search, so it is removed. Decorative tatweel between joining
 * letters (`كـتاب`), abbreviations such as `هـ` for the Hijri year, and tatweel carrying a
 * diacritic (`ـَ`, used to show a mark on its own) are left alone.
 */
export const strayTatweel: Rule = {
    id: 'chars/stray-tatweel',
    description: 'Remove tatweel (ـ) that is not stretching a joining letter.',
    severity: 'warning',
    fixable: true,
    check({ text, syntax }) {
        const reports: RuleReport[] = [];
        let mask: boolean[] | undefined;

        for (let i = 0; i < text.length; i++) {
            if (text.charAt(i) !== TATWEEL) continue;
            let end = i + 1;
            while (text.charAt(end) === TATWEEL) end++;
            const start = i;
            i = end - 1;

            mask ??= protectedMask(text, syntax);
            if (mask[start] || MARK.test(text.charAt(end)) || joinsForward(text, start)) continue;
            reports.push({
                start,
                end,
                message: `Remove the stray tatweel "${text.slice(start, end)}": it is not stretching a letter.`,
                fix: { start, end, text: '' },
            });
        }

        return reports;
    },
};

// Whether the letter before `index` (skipping diacritics) is an Arabic letter that joins forward.
function joinsForward(text: string, index: number): boolean {
    let j = index - 1;
    while (j >= 0 && MARK.test(text.charAt(j))) j--;
    const before = text.charAt(j);
    return ARABIC.test(before) && LETTER.test(before) && !NON_JOINING_FORWARD.has(before);
}
