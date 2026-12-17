import { protectedMask } from '../core/protected.ts';
import type { Rule, RuleReport } from '../core/types.ts';

const REPEATED_SPACES = / {2,}/g;
const WHITESPACE = /\s/;

/**
 * Two or more spaces between words, collapsed to one. Spaces at the start or end of the text
 * or of a line are left alone: in locale strings they often join with other text, and in
 * Markdown they are indentation or a hard line break. Code spans and other protected spans are
 * left alone too.
 */
export const repeatedSpaces: Rule = {
    id: 'chars/repeated-spaces',
    description: 'Use a single space between words.',
    severity: 'warning',
    fixable: true,
    check({ text, syntax }) {
        const reports: RuleReport[] = [];
        let mask: boolean[] | undefined;

        for (const match of text.matchAll(REPEATED_SPACES)) {
            const start = match.index;
            const end = start + match[0].length;
            const before = text.charAt(start - 1);
            const after = text.charAt(end);
            if (
                before === '' ||
                after === '' ||
                WHITESPACE.test(before) ||
                WHITESPACE.test(after)
            ) {
                continue;
            }
            mask ??= protectedMask(text, syntax);
            if (mask[start]) continue;
            reports.push({
                start,
                end,
                message: `Use a single space instead of ${match[0].length} spaces.`,
                fix: { start, end, text: ' ' },
            });
        }

        return reports;
    },
};
