import { protectedMask } from '../core/protected.ts';
import type { Rule, RuleReport } from '../core/types.ts';

interface Control {
    readonly name: string;
    readonly kind: 'embedding' | 'override' | 'isolate';
}

/** Characters that open a bidi embedding, override or isolate. */
const OPENERS: ReadonlyMap<string, Control> = new Map([
    ['\u202A', { name: 'left-to-right embedding (U+202A)', kind: 'embedding' }],
    ['\u202B', { name: 'right-to-left embedding (U+202B)', kind: 'embedding' }],
    ['\u202D', { name: 'left-to-right override (U+202D)', kind: 'override' }],
    ['\u202E', { name: 'right-to-left override (U+202E)', kind: 'override' }],
    ['\u2066', { name: 'left-to-right isolate (U+2066)', kind: 'isolate' }],
    ['\u2067', { name: 'right-to-left isolate (U+2067)', kind: 'isolate' }],
    ['\u2068', { name: 'first strong isolate (U+2068)', kind: 'isolate' }],
]);

const PDF = '\u202C';
const PDI = '\u2069';

/** Bidi marks and the direction they set. */
const MARKS: ReadonlyMap<string, { name: string; rtl: boolean }> = new Map([
    ['\u200E', { name: 'left-to-right mark (U+200E)', rtl: false }],
    ['\u200F', { name: 'right-to-left mark (U+200F)', rtl: true }],
    ['\u061C', { name: 'Arabic letter mark (U+061C)', rtl: true }],
]);

/** Invisible characters that don't belong inside Arabic text. */
const ZERO_WIDTH: ReadonlyMap<string, string> = new Map([
    ['\u200B', 'zero-width space (U+200B)'],
    ['\uFEFF', 'byte order mark (U+FEFF)'],
]);

/** Characters that end a paragraph, which closes every open embedding and isolate. */
const PARAGRAPH_END: ReadonlySet<string> = new Set([
    '\n',
    '\r',
    '\u001C',
    '\u001D',
    '\u001E',
    '\u0085',
    '\u2029',
]);
const RTL_LETTER =
    /^[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;
const LETTER = /^\p{L}/u;

/** The direction a strong character sets: true for right-to-left, false for left-to-right. */
function strongDirection(text: string, index: number): boolean | undefined {
    const char = text.charAt(index);
    const mark = MARKS.get(char);
    if (mark) return mark.rtl;
    const rest = text.slice(index, index + 2);
    if (!LETTER.test(rest)) return undefined;
    return RTL_LETTER.test(rest);
}

/**
 * Bidi controls and zero-width characters that are broken or do nothing. Overrides and
 * embeddings or isolates that are never closed (or closers with no opener) are reported
 * without a fix, because the right repair needs a person. Marks that the next character
 * already makes redundant, zero-width spaces and byte order marks are removed; removing them
 * changes neither the text nor how it is displayed. Removals skip code spans and other
 * protected spans.
 */
export const strayControls: Rule = {
    id: 'bidi/stray-controls',
    description: 'Remove broken or redundant bidi controls and zero-width characters.',
    severity: 'error',
    fixable: true,
    check({ text }) {
        const reports: RuleReport[] = [];
        const open: { index: number; control: Control }[] = [];
        let mask: boolean[] | undefined;
        const isProtected = (index: number): boolean =>
            (mask ??= protectedMask(text))[index] === true;

        const unclosed = (index: number, control: Control): void => {
            reports.push({
                start: index,
                end: index + 1,
                message: `This ${control.name} is never closed.`,
            });
        };
        const closeParagraph = (): void => {
            for (const { index, control } of open) unclosed(index, control);
            open.length = 0;
        };
        const remove = (index: number, message: string): void => {
            if (isProtected(index)) return;
            reports.push({
                start: index,
                end: index + 1,
                message,
                fix: { start: index, end: index + 1, text: '' },
            });
        };

        for (let index = 0; index < text.length; index++) {
            const char = text.charAt(index);
            const opener = OPENERS.get(char);
            if (opener) {
                if (opener.kind === 'override') {
                    reports.push({
                        start: index,
                        end: index + 1,
                        message: `Avoid the ${opener.name}: readers see the text in a different order than it is stored.`,
                    });
                }
                open.push({ index, control: opener });
            } else if (char === PDF) {
                const top = open.at(-1);
                if (top && top.control.kind !== 'isolate') {
                    open.pop();
                } else {
                    reports.push({
                        start: index,
                        end: index + 1,
                        message:
                            'This pop directional formatting (U+202C) has no embedding or override to close.',
                    });
                }
            } else if (char === PDI) {
                const isolate = open.findLastIndex(({ control }) => control.kind === 'isolate');
                if (isolate === -1) {
                    reports.push({
                        start: index,
                        end: index + 1,
                        message: 'This pop directional isolate (U+2069) has no isolate to close.',
                    });
                } else {
                    for (const { index: inner, control } of open.splice(isolate).slice(1)) {
                        unclosed(inner, control);
                    }
                }
            } else if (PARAGRAPH_END.has(char)) {
                closeParagraph();
            } else {
                const mark = MARKS.get(char);
                if (mark) {
                    if (strongDirection(text, index + 1) === mark.rtl) {
                        remove(
                            index,
                            `Remove the ${mark.name}: the next character already sets the direction.`
                        );
                    }
                    continue;
                }
                const zeroWidth = ZERO_WIDTH.get(char);
                if (zeroWidth) remove(index, `Remove the ${zeroWidth}.`);
            }
        }
        closeParagraph();

        return reports.toSorted((a, b) => a.start - b.start);
    },
};
