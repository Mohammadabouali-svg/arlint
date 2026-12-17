import type { Segment } from '../core/types.ts';

const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const LIST_ITEM = /^ {0,3}(?:[-*+]|\d{1,9}[.)])(?:\s|$)/;
const INDENTED = /^(?: {4}|\t)/;
const LINK_DEFINITION = /^ {0,3}\[[^\]]+\]:\s/;
const BLANK = /^\s*$/;

interface Line {
    readonly start: number;
    readonly end: number;
    readonly text: string;
}

/** Splits the source into lines, leaving a leading byte order mark out of the first one. */
function splitLines(source: string): Line[] {
    const lines: Line[] = [];
    let start = source.startsWith('\uFEFF') ? 1 : 0;
    for (const match of source.matchAll(/\r\n|\r|\n/g)) {
        lines.push({ start, end: match.index, text: source.slice(start, match.index) });
        start = match.index + match[0].length;
    }
    lines.push({ start, end: source.length, text: source.slice(start) });
    return lines;
}

/**
 * Splits a Markdown file into one segment per line of prose. A leading byte order mark is the
 * file's encoding marker, not text, so it is never part of a segment. Skipped: front matter, fenced
 * and indented code blocks, HTML comments and link reference definitions. Inline code, URLs
 * and link destinations inside a line are protected by the rules themselves.
 */
export function markdownSegments(source: string): Segment[] {
    const segments: Segment[] = [];
    const lines = splitLines(source);
    let fence: { readonly char: string; readonly length: number } | undefined;
    let inComment = false;
    let inIndentedCode = false;
    let previousBlank = true;
    // Whether the last block was a list, whose continuation lines are indented like code.
    let inList = false;
    let first = 0;

    if (lines[0]?.text === '---') {
        const close = lines.findIndex((line, i) => i > 0 && /^(?:---|\.\.\.)$/.test(line.text));
        if (close > 0) first = close + 1;
    }

    for (const line of lines.slice(first)) {
        const blank = BLANK.test(line.text);

        if (fence) {
            const closing = FENCE.exec(line.text);
            const marker = closing?.[1];
            if (marker?.startsWith(fence.char) && marker.length >= fence.length) {
                if (line.text.trim() === marker) fence = undefined;
            }
            continue;
        }

        let start = line.start;
        let text = line.text;
        if (inComment) {
            const close = text.indexOf('-->');
            if (close < 0) continue;
            inComment = false;
            start += close + 3;
            text = text.slice(close + 3);
        }

        const opening = FENCE.exec(text);
        if (opening?.[1] && start === line.start) {
            fence = { char: opening[1].charAt(0), length: opening[1].length };
            previousBlank = false;
            continue;
        }

        if (start === line.start && INDENTED.test(text) && !blank) {
            if (inIndentedCode || (previousBlank && !inList)) {
                inIndentedCode = true;
                continue;
            }
        } else if (!blank) {
            inIndentedCode = false;
            inList = LIST_ITEM.test(text) || (inList && !previousBlank);
        }
        previousBlank = blank;
        if (blank || LINK_DEFINITION.test(text)) continue;

        const open = text.lastIndexOf('<!--');
        if (open >= 0 && text.indexOf('-->', open + 4) < 0) {
            inComment = true;
            text = text.slice(0, open);
        }
        if (text !== '') segments.push({ start, end: start + text.length });
    }

    return segments;
}
