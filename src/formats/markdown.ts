import type { Segment, TextRange } from '../core/types.ts';

const QUOTE_MARKER = /^ {0,3}> ?/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const LIST_MARKER = /^ {0,3}(?:[-*+]|\d{1,9}[.)])(?=[ \t]|$)/;
const TASK_BOX = /^\[[ xX]\](?=[ \t]|$)/;
const HEADING = /^ {0,3}#{1,6}(?=[ \t]|$)/;
const HEADING_CLOSE = /[ \t]+#+[ \t]*$|^#+[ \t]*$/;
const THEMATIC_BREAK = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const LINK_DEFINITION = /^ {0,3}\[[^\]^][^\]]*\]:\s/;
const FOOTNOTE_DEFINITION = /^ {0,3}\[\^[^\]\s]+\]:/;
const DEFINITION_LABEL = /^ {0,3}\[([^\]^][^\]]*)\]:/;
const DELIMITER_ROW = /^[ \t]*\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
const BLANK = /^\s*$/;
/** Lines that start a block, so they can't continue a paragraph inside a list item lazily. */
const BLOCK_START: readonly RegExp[] = [FENCE, LIST_MARKER, HEADING, THEMATIC_BREAK, QUOTE_MARKER];

interface Line {
    readonly start: number;
    readonly end: number;
    readonly text: string;
}

/** Splits the source into lines, leaving a leading byte order mark out of the first one. */
function splitLines(source: string): Line[] {
    const lines: Line[] = [];
    let start = source.startsWith('﻿') ? 1 : 0;
    for (const match of source.matchAll(/\r\n|\r|\n/g)) {
        lines.push({ start, end: match.index, text: source.slice(start, match.index) });
        start = match.index + match[0].length;
    }
    lines.push({ start, end: source.length, text: source.slice(start) });
    return lines;
}

/** Reference labels compare case-insensitively, with runs of whitespace as one space. */
const normalizeLabel = (label: string): string => label.trim().replace(/\s+/g, ' ').toLowerCase();

/** Strips blockquote markers; returns how many there were and where the rest starts. */
function quoteMarkers(text: string): { depth: number; index: number } {
    let depth = 0;
    let index = 0;
    for (let m = QUOTE_MARKER.exec(text); m; m = QUOTE_MARKER.exec(text.slice(index))) {
        depth++;
        index += m[0].length;
    }
    return { depth, index };
}

/**
 * Width of the whitespace at `index`, which starts at `column`, with tabs to the next
 * multiple of 4, and its length.
 */
function indentAt(text: string, index: number, column = 0): { width: number; length: number } {
    let end = column;
    let i = index;
    for (; i < text.length; i++) {
        const char = text.charAt(i);
        if (char === ' ') end++;
        else if (char === '\t') end += 4 - (end % 4);
        else break;
    }
    return { width: end - column, length: i - index };
}

/** Skips up to `width` columns of indentation; returns the new index and the columns skipped. */
function skipIndent(text: string, index: number, width: number): { index: number; width: number } {
    let skipped = 0;
    let i = index;
    while (i < text.length && skipped < width) {
        const char = text.charAt(i);
        if (char === ' ') skipped++;
        else if (char === '\t') skipped += 4 - (skipped % 4);
        else break;
        i++;
    }
    return { index: i, width: skipped };
}

/** Code spans: a run of backticks up to the next run of the same length. */
function codeSpans(text: string, from: number): TextRange[] {
    const spans: TextRange[] = [];
    const runs = /`+/g;
    runs.lastIndex = from;
    for (let open = runs.exec(text); open; open = runs.exec(text)) {
        const close = new RegExp(`(?<!\`)\`{${open[0].length}}(?!\`)`, 'g');
        close.lastIndex = runs.lastIndex;
        const match = close.exec(text);
        if (match) {
            spans.push({ start: open.index, end: close.lastIndex });
            runs.lastIndex = close.lastIndex;
        }
    }
    return spans;
}

const inside = (spans: readonly TextRange[], index: number): boolean =>
    spans.some((span) => index >= span.start && index < span.end);

const WORD_CHAR = /[\p{L}\p{N}]/u;
const SPACE = /\s/u;

/**
 * Emphasis and strikethrough delimiters (`*`, `**`, `_`, `__`, `~~`) that pair up with a run
 * of the same kind and length, outside code spans. `_` inside a word is not a delimiter.
 */
function emphasisDelimiters(text: string, from: number, code: readonly TextRange[]): TextRange[] {
    const ranges: TextRange[] = [];
    const open: TextRange[] = [];
    for (const m of text.slice(from).matchAll(/\*+|_+|~~+/g)) {
        const start = from + m.index;
        const end = start + m[0].length;
        const before = text.charAt(start - 1);
        const after = text.charAt(end);
        if (inside(code, start) || before === '\\') continue;
        if (m[0].startsWith('_') && WORD_CHAR.test(before) && WORD_CHAR.test(after)) continue;
        if (before !== '' && !SPACE.test(before)) {
            const partner = open.findLastIndex((run) => text.slice(run.start, run.end) === m[0]);
            const opener = open[partner];
            if (opener) {
                ranges.push(opener, { start, end });
                open.splice(partner);
                continue;
            }
        }
        if (after !== '' && !SPACE.test(after)) open.push({ start, end });
    }
    return ranges;
}

/**
 * Inline Markdown syntax from `from` on: backslash escapes, footnote references, reference
 * link labels and, in a table row, the pipes and the padding around them. Marking a little
 * too much only costs a fix, so escaped brackets and pipes count too.
 */
function inlineSyntax(
    text: string,
    from: number,
    definitions: ReadonlySet<string>,
    tableRow: boolean
): TextRange[] {
    const ranges: TextRange[] = [];
    const rest = text.slice(from);
    const add = (index: number, length: number): void => {
        ranges.push({ start: from + index, end: from + index + length });
    };

    for (const m of rest.matchAll(/\\[!-/:-@[-`{-~]/g)) add(m.index, 2);
    // Footnote references [^1] and the label of a full reference link [text][label].
    for (const m of rest.matchAll(/\[\^[^\]\s]+\]|(?<=\])\[[^\][]*\]/g)) add(m.index, m[0].length);
    // Shortcut and collapsed references, [label] or [label][], when the label is defined.
    for (const m of rest.matchAll(/(?<!\])\[[^\][]+\](?:\[\])?(?![[(:])/g)) {
        const label = m[0].slice(1, m[0].indexOf(']'));
        if (definitions.has(normalizeLabel(label))) add(m.index, m[0].length);
    }
    if (tableRow) {
        for (const m of rest.matchAll(/[ \t]*\|[ \t]*/g)) add(m.index, m[0].length);
    }
    return ranges;
}

/** The labels of every link reference definition in the file. */
function definitionLabels(lines: readonly Line[]): Set<string> {
    const labels = new Set<string>();
    for (const line of lines) {
        const text = line.text.slice(quoteMarkers(line.text).index).trimStart();
        const label = DEFINITION_LABEL.exec(text)?.[1];
        if (label !== undefined) labels.add(normalizeLabel(label));
    }
    return labels;
}

interface Fence {
    readonly char: string;
    readonly length: number;
    /** The blockquote depth and the list indentation the fence was opened in. */
    readonly depth: number;
    readonly indent: number;
}

/**
 * Splits a Markdown file into one segment per line of prose. A leading byte order mark is the
 * file's encoding marker, not text, so it is never part of a segment. Skipped: front matter,
 * fenced and indented code blocks (also inside blockquotes and list items), HTML comments,
 * link reference definitions and thematic breaks. Markdown syntax inside a prose line, such
 * as blockquote and list markers, heading markers, code spans, escapes, emphasis delimiters,
 * reference labels and table pipes with their padding, is returned as the segment's `syntax`, so rules leave it
 * alone. URLs and link destinations are protected by the rules themselves.
 */
export function markdownSegments(source: string): Segment[] {
    const segments: Segment[] = [];
    const lines = splitLines(source);
    const definitions = definitionLabels(lines);
    let fence: Fence | undefined;
    let inComment = false;
    let inParagraph = false;
    let inTable = false;
    let quoteDepth = 0;
    // Content columns of the open list items, innermost last.
    let lists: number[] = [];
    let first = 0;

    if (lines[0]?.text === '---') {
        const close = lines.findIndex((line, i) => i > 0 && /^(?:---|\.\.\.)$/.test(line.text));
        if (close > 0) first = close + 1;
    }

    const push = (line: Line, from: number, to: number, syntax: readonly TextRange[]): void => {
        if (BLANK.test(line.text.slice(from, to))) return;
        const relative = syntax
            .map((range) => ({
                start: Math.max(range.start, from) - from,
                end: Math.min(range.end, to) - from,
            }))
            .filter((range) => range.end > range.start);
        segments.push({
            start: line.start + from,
            end: line.start + to,
            ...(relative.length > 0 ? { syntax: relative } : {}),
        });
    };

    for (const [n, line] of lines.entries()) {
        if (n < first) continue;
        const { text } = line;

        if (inComment) {
            const close = text.indexOf('-->');
            if (close < 0) continue;
            inComment = false;
            const from = close + 3;
            const code = codeSpans(text, from);
            const to = commentStart(text, from, code);
            if (to < text.length) inComment = true;
            push(line, from, to, [
                ...code,
                ...emphasisDelimiters(text, from, code),
                ...inlineSyntax(text, from, definitions, false),
            ]);
            continue;
        }

        const quote = quoteMarkers(text);
        let index = quote.index;

        if (fence) {
            const open: Fence = fence;
            const skipped = skipIndent(text, index, open.indent);
            const rest = text.slice(skipped.index);
            const containerEnded =
                quote.depth < open.depth || (!BLANK.test(rest) && skipped.width < open.indent);
            if (!containerEnded) {
                const marker = FENCE.exec(rest)?.[1];
                if (
                    marker?.startsWith(open.char) &&
                    marker.length >= open.length &&
                    BLANK.test(rest.slice(rest.indexOf(marker) + marker.length))
                ) {
                    fence = undefined;
                }
                continue;
            }
            fence = undefined;
        }

        if (quote.depth !== quoteDepth) {
            quoteDepth = quote.depth;
            lists = [];
            inParagraph = false;
            inTable = false;
        }

        if (BLANK.test(text.slice(index))) {
            inParagraph = false;
            inTable = false;
            continue;
        }

        // List items this line still belongs to; a lazy paragraph line keeps them all.
        const indent = indentAt(text, index).width;
        const startsBlock = BLOCK_START.some((pattern) => pattern.test(text.slice(index)));
        let lazy = false;
        while (indent < (lists.at(-1) ?? 0)) {
            if (inParagraph && !startsBlock) {
                lazy = true;
                break;
            }
            lists.pop();
        }
        if (!lazy) index = skipIndent(text, index, lists.at(-1) ?? 0).index;

        if (!inParagraph && indentAt(text, index).width >= 4) continue; // indented code

        let rest = text.slice(index);
        if (THEMATIC_BREAK.test(rest)) {
            inParagraph = false;
            continue;
        }

        const listMarker = LIST_MARKER.exec(rest);
        if (listMarker) {
            const markerEnd = index + listMarker[0].length;
            const markerWidth = indent + listMarker[0].trimStart().length;
            const after = indentAt(text, markerEnd, markerWidth);
            lists.push(markerWidth + (after.width >= 1 && after.width <= 4 ? after.width : 1));
            index = after.width <= 4 ? markerEnd + after.length : markerEnd + 1;
            const box = TASK_BOX.exec(text.slice(index));
            if (box) index += box[0].length + indentAt(text, index + box[0].length).length;
            rest = text.slice(index);
            inParagraph = false;
            inTable = false;
        }

        const opening = FENCE.exec(rest)?.[1];
        if (opening) {
            fence = {
                char: opening.charAt(0),
                length: opening.length,
                depth: quote.depth,
                indent: lists.at(-1) ?? 0,
            };
            inParagraph = false;
            continue;
        }

        if (LINK_DEFINITION.test(rest)) continue;

        let contentStart = index;
        let headingEnd = text.length;
        const heading = HEADING.exec(rest);
        if (heading) {
            contentStart = index + heading[0].length;
            contentStart += indentAt(text, contentStart).length;
            const close = HEADING_CLOSE.exec(text.slice(contentStart));
            if (close) headingEnd = contentStart + close.index;
        }
        const footnote = FOOTNOTE_DEFINITION.exec(rest);
        if (footnote) contentStart = index + footnote[0].length;

        const nextLine = lines[n + 1]?.text ?? '';
        if (
            !inTable &&
            !heading &&
            rest.includes('|') &&
            DELIMITER_ROW.test(nextLine.slice(quoteMarkers(nextLine).index)) &&
            nextLine.includes('|')
        ) {
            inTable = true;
        }
        if (inTable && !rest.includes('|')) inTable = false;

        const code = codeSpans(text, contentStart);
        const end = commentStart(text, contentStart, code);
        if (end < text.length) inComment = true;
        const syntax: TextRange[] = [
            { start: 0, end: contentStart },
            { start: headingEnd, end: text.length },
            ...code,
            ...emphasisDelimiters(text, contentStart, code),
            ...inlineSyntax(text, contentStart, definitions, inTable),
        ];
        push(line, 0, end, syntax);
        inParagraph = !heading;
    }

    return segments;
}

/**
 * Where an HTML comment that this line doesn't close starts, outside code spans; the end of
 * the line when there is none.
 */
function commentStart(text: string, from: number, code: readonly TextRange[]): number {
    let open = -1;
    for (let i = text.indexOf('<!--', from); i >= 0; i = text.indexOf('<!--', i + 1)) {
        if (inside(code, i)) continue;
        const close = text.indexOf('-->', i + 4);
        if (close < 0) {
            open = i;
            break;
        }
        i = close;
    }
    return open < 0 ? text.length : open;
}
