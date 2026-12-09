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
 * Arabic presentation forms (positional glyphs such as `\uFEE3` for `\u0645`), usually left by
 * a tool that "reshaped" Arabic for a renderer without shaping support. They break search,
 * copy and paste, screen readers and fonts. Each run is replaced by its NFKC form, which
 * keeps the letters and drops only the glyph choice.
 */
export const presentationForms: Rule = {
    id: 'chars/presentation-forms',
    description: 'Use regular Arabic letters instead of presentation forms left by reshaping.',
    severity: 'error',
    fixable: true,
    check({ text }) {
        const reports: RuleReport[] = [];
        let mask: boolean[] | undefined;

        for (let i = 0; i < text.length; i++) {
            if (!isPresentationForm(text.charCodeAt(i))) continue;
            mask ??= protectedMask(text);
            if (mask[i]) continue;

            let end = i + 1;
            while (end < text.length && isPresentationForm(text.charCodeAt(end)) && !mask[end]) {
                end++;
            }
            const run = text.slice(i, end);
            const normalized = run.normalize('NFKC');
            if (normalized !== run) {
                reports.push({
                    start: i,
                    end,
                    message: `Arabic presentation forms in "${run}" (usually left by reshaping): use the regular letters "${normalized}".`,
                    fix: { start: i, end, text: normalized },
                });
            }
            i = end - 1;
        }

        return reports;
    },
};
