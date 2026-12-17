import { protectedMask } from '../core/protected.ts';
import type { Rule, RuleReport } from '../core/types.ts';

type Direction = 'ltr' | 'rtl' | 'unknown';

const LETTER = /^\p{L}/u;
const RTL_LETTER =
    /^[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;
/** Digits the bidi algorithm calls European numbers (Western and Persian). */
const EUROPEAN_DIGIT = /^[0-9\u06F0-\u06F9]/u;
/** Arabic-Indic digits, which the bidi algorithm calls Arabic numbers. */
const ARABIC_DIGIT = /^[\u0660-\u0669]/u;
const WHITESPACE = /^\s/u;
/** Embeddings, overrides and isolates: text near them is already handled by its author. */
const CONTROL = /^[\u202A-\u202E\u2066-\u2069]/u;
const PARAGRAPH_END = /^[\n\r\u2029]/u;
const MARKS: ReadonlyMap<string, Direction> = new Map([
    ['\u200E', 'ltr'],
    ['\u200F', 'rtl'],
    ['\u061C', 'rtl'],
]);

/** Punctuation and symbols directly next to a word. */
const SYMBOL_RUN = /[\p{P}\p{S}]+/gu;
/**
 * Symbols that belong to the left-to-right word they touch, such as `@` in `@user` or `++` in
 * `C++`. Brackets and quotes pair up or look the same either way, so they don't count.
 */
const LEADING_SYMBOL = /[^\p{Ps}\p{Pe}\p{Pi}\p{Pf}"'`]/u;
/** After a word, sentence punctuation belongs to the Arabic sentence, so it doesn't count. */
const TRAILING_SYMBOL = /[^\p{Ps}\p{Pe}\p{Pi}\p{Pf}"'`.,!?:;…،؛؟]/u;

/** Phone numbers and other digit groups separated by spaces, or a number with a leading +. */
const NUMBER_GROUPS: readonly RegExp[] = ['0-9', '\u0660-\u0669', '\u06F0-\u06F9'].map((digits) => {
    const group = `[${digits}]+(?:[-.][${digits}]+)*`;
    return new RegExp(
        `(?<![\\p{L}\\p{N}+])(?:\\+${group}(?: ${group})*|${group}(?: ${group})+)(?![\\p{L}\\p{N}])`,
        'gu'
    );
});

/**
 * Left-to-right text inside Arabic that right-to-left display reorders: symbols attached to a
 * Latin word (`@user`, `.NET`, `C++`, `iOS 17+`) jump to the other side of it, and digit
 * groups separated by spaces (`050 123 4567`) or a number with a leading `+` show in reverse
 * order. Wrapping the text in a left-to-right isolate fixes it, but that adds invisible
 * characters to the string, so it is left to a person. Text that is already isolated, code
 * spans, URLs, email addresses, placeholders and format syntax such as Markdown emphasis
 * (`**Docker**`) are skipped. Each span is reported once.
 */
export const unisolatedLtr: Rule = {
    id: 'bidi/unisolated-ltr',
    description: 'Isolate left-to-right text that right-to-left display would reorder.',
    severity: 'warning',
    fixable: false,
    check({ text, syntax }) {
        const mask = protectedMask(text, syntax);
        const isolated = isolatedMask(text);
        const reports: RuleReport[] = [];

        /** The direction that neutral characters before `index` take from the left. */
        const before = (index: number): Direction => {
            for (let i = index - 1; i >= 0; i--) {
                const direction = directionAt(text, i, mask, false);
                if (direction !== undefined) return direction;
            }
            return 'rtl';
        };
        /** The direction that neutral characters before `index` take from the right. */
        const after = (index: number): Direction => {
            for (let i = index; i < text.length; i++) {
                const direction = directionAt(text, i, mask, true);
                if (direction !== undefined) return direction;
            }
            return 'rtl';
        };
        const report = (start: number, end: number): void => {
            for (let i = start; i < end; i++) if (mask[i] || isolated[i]) return;
            // The symbols before and after a word can both find the same word: report it once.
            if (reports.some((other) => other.start === start && other.end === end)) return;
            const shown = text.slice(start, end);
            reports.push({
                start,
                end,
                message: `"${shown}" can display out of order in right-to-left text. Wrap it in a left-to-right isolate (U+2066 ... U+2069).`,
            });
        };

        for (const match of text.matchAll(SYMBOL_RUN)) {
            const start = match.index;
            const end = start + match[0].length;
            const previous = text.charAt(start - 1);
            const next = text.charAt(end);

            const leading =
                LEADING_SYMBOL.test(match[0]) &&
                (previous === '' || WHITESPACE.test(previous)) &&
                LETTER.test(text.slice(end, end + 2)) &&
                !RTL_LETTER.test(text.slice(end, end + 2)) &&
                before(start) === 'rtl';
            const trailing =
                TRAILING_SYMBOL.test(match[0]) &&
                (next === '' || WHITESPACE.test(next)) &&
                (LETTER.test(previous) || EUROPEAN_DIGIT.test(previous)) &&
                before(start) === 'ltr' &&
                after(end) === 'rtl';

            if (leading) report(start, wordEnd(text, end));
            else if (trailing) report(wordStart(text, start), end);
        }

        for (const pattern of NUMBER_GROUPS) {
            for (const match of text.matchAll(pattern)) {
                // Arabic-Indic digit groups are always reordered; European digits only when
                // they don't follow a left-to-right word.
                const start = match.index;
                const arabicDigits = ARABIC_DIGIT.test(match[0].replace(/^\+/u, ''));
                if (arabicDigits || before(start) === 'rtl') {
                    report(start, start + match[0].length);
                }
            }
        }

        return reports.toSorted((a, b) => a.start - b.start);
    },
};

/**
 * The direction the character at `index` gives to neutral characters next to it, or
 * `undefined` for a neutral character. `forward` is true when looking right of the neutrals:
 * European digits there follow the left-to-right word before them.
 */
function directionAt(
    text: string,
    index: number,
    mask: readonly boolean[],
    forward: boolean
): Direction | undefined {
    const char = text.charAt(index);
    if (mask[index] || CONTROL.test(char)) return 'unknown';
    if (PARAGRAPH_END.test(char)) return 'rtl';
    const mark = MARKS.get(char);
    if (mark) return mark;
    const rest = text.slice(index, index + 2);
    if (LETTER.test(rest)) return RTL_LETTER.test(rest) ? 'rtl' : 'ltr';
    if (ARABIC_DIGIT.test(char)) return 'rtl';
    if (forward && EUROPEAN_DIGIT.test(char)) return 'ltr';
    return undefined;
}

/** Marks the characters inside an embedding, override or isolate. */
function isolatedMask(text: string): boolean[] {
    const mask: boolean[] = [];
    let depth = 0;
    for (const char of text) {
        if (/^[\u202A\u202B\u202D\u202E\u2066-\u2068]/u.test(char)) depth++;
        else if (/^[\u202C\u2069]/u.test(char)) depth = Math.max(0, depth - 1);
        else if (PARAGRAPH_END.test(char)) depth = 0;
        for (let i = 0; i < char.length; i++) mask.push(depth > 0);
    }
    return mask;
}

function wordStart(text: string, index: number): number {
    let start = index;
    while (start > 0 && !WHITESPACE.test(text.charAt(start - 1))) start--;
    return start;
}

function wordEnd(text: string, index: number): number {
    let end = index;
    while (end < text.length && !WHITESPACE.test(text.charAt(end))) end++;
    return end;
}
