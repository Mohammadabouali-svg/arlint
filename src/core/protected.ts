import type { TextRange } from './types.ts';

// Spans of a string that rules must not rewrite: they are code or syntax, not prose.
const PATTERNS: readonly RegExp[] = [
    // Inline code spans.
    /`[^`\n]*`/g,
    // i18next and Handlebars placeholders, which may hold a format such as {{price, currency}}.
    /\{\{[^{}]*\}\}/g,
    // printf-style placeholders: %s, %1$d, %,d, %(name)s, %@.
    /%(?:\(\w+\)|\d+\$)?[-+ #0,]*\d*(?:\.\d+)?[sdifuxXeEgGcpo@]/g,
    // HTML tags and character references.
    /<\/?[A-Za-z][^<>]*>/g,
    /&(?:[A-Za-z][A-Za-z\d]*|#\d+|#[xX][\da-fA-F]+);/g,
    // HTML comments and Markdown link destinations, as in [text](./path?x=1 "title").
    /<!--[\s\S]*?-->/g,
    /\]\([^()\s]*(?:\s+"[^"]*")?\)/g,
    // Email addresses.
    /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
];

// URLs, matched up to whitespace; trailing sentence punctuation is left out below.
const URL_PATTERN = /\b(?:(?:https?|ftp):\/\/|www\.)\S+/gi;
const URL_TRAILING_PUNCTUATION = /[.,;:!?)\]'"،؛؟]+$/;

/**
 * Marks the characters of `text` that belong to code or syntax: code spans, URLs, email
 * addresses, HTML tags, entities and comments, Markdown link destinations, and placeholders
 * (`{name}`, `{{name}}`, `%s`). Inside single braces, only the ICU argument syntax is marked;
 * the message text of a nested ICU branch, such as `{count, plural, one {ملف واحد}}`, stays
 * prose. `syntax` adds ranges a file format marks as its own syntax, such as Markdown list
 * markers (`RuleContext.syntax`).
 */
export function protectedMask(text: string, syntax: readonly TextRange[] = []): boolean[] {
    const mask = Array.from<boolean>({ length: text.length }).fill(false);
    const mark = (start: number, end: number): void => {
        for (let i = start; i < end; i++) mask[i] = true;
    };

    for (const range of syntax) mark(range.start, range.end);
    for (const pattern of PATTERNS) {
        for (const m of text.matchAll(pattern)) mark(m.index, m.index + m[0].length);
    }
    for (const m of text.matchAll(URL_PATTERN)) {
        const url = m[0].replace(URL_TRAILING_PUNCTUATION, '');
        mark(m.index, m.index + url.length);
    }

    // ICU: odd brace depths are argument syntax, even depths are message text.
    let depth = 0;
    for (let i = 0; i < text.length; i++) {
        if (mask[i]) continue;
        const ch = text[i];
        if (ch === '{') {
            depth++;
            mask[i] = true;
        } else if (ch === '}' && depth > 0) {
            depth--;
            mask[i] = true;
        } else if (depth % 2 === 1) {
            mask[i] = true;
        }
    }

    return mask;
}
