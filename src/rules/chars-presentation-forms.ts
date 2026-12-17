import { protectedMask } from '../core/protected.ts';
import type { Rule, RuleReport } from '../core/types.ts';

/**
 * Whether `code` is an Arabic presentation form that stands for ordinary letters: Presentation
 * Forms-A (U+FB50-U+FDFF) and -B (U+FE70-U+FEFC). Left out, because people use them on purpose:
 * ornate parentheses and honorifics (U+FD3E-U+FD4F) and word ligatures such as the rial sign
 * and the basmala (U+FDF0-U+FDFF). U+FEFF is the byte order mark, a job for the bidi rules.
 */
function isPresentationForm(code: number): boolean {
    if (code >= 0xfe70 && code <= 0xfefc) return true;
    if (code < 0xfb50 || code > 0xfdff) return false;
    return !(code >= 0xfd3e && code <= 0xfd4f) && !(code >= 0xfdf0 && code <= 0xfdff);
}

/**
 * Isolated forms of diacritics (U+FE70-U+FE7E even, U+FC5E-U+FC63), which NFKC turns into a
 * space followed by the combining mark. In the source they sit right after their letter.
 */
function isIsolatedMark(code: number): boolean {
    return (
        (code >= 0xfe70 && code <= 0xfe7e && code % 2 === 0) || (code >= 0xfc5e && code <= 0xfc63)
    );
}

// What a combining mark can sit on: a letter or another mark.
const MARK_BASE = /[\p{L}\p{M}]$/u;

/**
 * The regular text for a run of presentation forms: its NFKC form, except that isolated
 * diacritics stay attached to the letter before them instead of becoming a space and a mark.
 * Undefined when such a diacritic has no letter to attach to, so there is no safe fix.
 */
function regularText(run: string, before: string): string | undefined {
    let output = '';
    for (const char of run) {
        const normalized = char.normalize('NFKC');
        if (isIsolatedMark(char.charCodeAt(0))) {
            if (!MARK_BASE.test(before + output)) return undefined;
            output += normalized.slice(1);
        } else {
            output += normalized;
        }
    }
    return output;
}

/**
 * Arabic presentation forms (positional glyphs such as `\uFEE3` for `\u0645`), usually left by
 * a tool that "reshaped" Arabic for a renderer without shaping support. They break search,
 * copy and paste, screen readers and fonts. Each run is replaced by its NFKC form, which
 * keeps the letters and drops only the glyph choice. Isolated diacritic forms keep their mark
 * on the letter before them; with no letter before them, the run is reported without a fix.
 */
export const presentationForms: Rule = {
    id: 'chars/presentation-forms',
    description: 'Use regular Arabic letters instead of presentation forms left by reshaping.',
    severity: 'error',
    fixable: true,
    check({ text, syntax }) {
        const reports: RuleReport[] = [];
        let mask: boolean[] | undefined;

        for (let i = 0; i < text.length; i++) {
            if (!isPresentationForm(text.charCodeAt(i))) continue;
            mask ??= protectedMask(text, syntax);
            if (mask[i]) continue;

            let end = i + 1;
            while (end < text.length && isPresentationForm(text.charCodeAt(end)) && !mask[end]) {
                end++;
            }
            const run = text.slice(i, end);
            const regular = regularText(run, text.slice(Math.max(0, i - 2), i));
            if (regular === undefined) {
                reports.push({
                    start: i,
                    end,
                    message: `Arabic presentation forms in "${run}" (usually left by reshaping): use the regular letters and attach each diacritic to its letter.`,
                });
            } else if (regular !== run) {
                reports.push({
                    start: i,
                    end,
                    message: `Arabic presentation forms in "${run}" (usually left by reshaping): use the regular letters "${regular}".`,
                    fix: { start: i, end, text: regular },
                });
            }
            i = end - 1;
        }

        return reports;
    },
};
