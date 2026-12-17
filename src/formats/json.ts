import { createLocator } from '../core/position.ts';
import type { DecodedText, Segment, TextRange } from '../core/types.ts';

/** A JSON string value; its `path` is always set (`''` for a top-level string). */
export interface JsonSegment extends Segment {
    readonly path: string;
}

/** A JSON file that can't be parsed. `offset`, `line` and `column` point at the problem. */
export class JsonSyntaxError extends Error {
    readonly offset: number;
    readonly line: number;
    readonly column: number;

    constructor(source: string, offset: number, problem: string) {
        const { line, column } = createLocator(source)(offset);
        super(`Invalid JSON at line ${line}, column ${column}: ${problem}`);
        this.name = 'JsonSyntaxError';
        this.offset = offset;
        this.line = line;
        this.column = column;
    }
}

const ESCAPES: Readonly<Record<string, string>> = {
    '"': '"',
    '\\': '\\',
    '/': '/',
    b: '\b',
    f: '\f',
    n: '\n',
    r: '\r',
    t: '\t',
};
const NUMBER = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
const HEX4 = /^[\da-fA-F]{4}$/;

/** Escapes text for use inside a JSON string. */
export function encodeJsonString(text: string): string {
    let out = '';
    for (const ch of text) {
        const code = ch.charCodeAt(0);
        if (ch === '"' || ch === '\\') {
            out += `\\${ch}`;
        } else if (code < 0x20) {
            out += `\\u${code.toString(16).padStart(4, '0')}`;
        } else {
            out += ch;
        }
    }
    return out;
}

/**
 * Parses a JSON file, such as a locale file, and returns one segment per string value (keys
 * are skipped) with its key path, like `home.title` or `items[2]`. Offsets point into the
 * source, so findings and fixes land on the right characters; strings with escapes carry
 * their decoded text. Throws `JsonSyntaxError` for invalid JSON.
 */
export function jsonSegments(source: string): JsonSegment[] {
    return parseJson(source).segments;
}

/**
 * Where the value of each key path starts and ends in a JSON file, objects and arrays
 * included; `''` is the top-level value. Strings span their quotes. Throws
 * `JsonSyntaxError` for invalid JSON.
 */
export function jsonValues(source: string): Map<string, TextRange> {
    return parseJson(source).values;
}

function parseJson(source: string): { segments: JsonSegment[]; values: Map<string, TextRange> } {
    const segments: JsonSegment[] = [];
    const values = new Map<string, TextRange>();
    let pos = source.charCodeAt(0) === 0xfeff ? 1 : 0;

    const fail = (problem: string): never => {
        throw new JsonSyntaxError(source, pos, problem);
    };
    const skipWhitespace = (): void => {
        while (pos < source.length && ' \t\n\r'.includes(source.charAt(pos))) pos++;
    };
    const expect = (ch: string): void => {
        if (source.charAt(pos) !== ch) fail(`expected "${ch}"`);
        pos++;
    };

    const parseString = (): { start: number; end: number; decoded?: DecodedText } => {
        expect('"');
        const start = pos;
        let text = '';
        const offsets: number[] = [];
        let escaped = false;

        for (;;) {
            if (pos >= source.length) fail('unterminated string');
            const ch = source.charAt(pos);
            if (ch === '"') break;
            if (source.charCodeAt(pos) < 0x20) fail('control character in string');
            offsets.push(pos);
            if (ch !== '\\') {
                text += ch;
                pos++;
                continue;
            }
            escaped = true;
            const kind = source.charAt(pos + 1);
            if (kind === 'u') {
                const hex = source.slice(pos + 2, pos + 6);
                if (!HEX4.test(hex)) fail('invalid unicode escape');
                text += String.fromCharCode(Number.parseInt(hex, 16));
                pos += 6;
            } else {
                const value = ESCAPES[kind];
                if (value === undefined) fail('invalid escape');
                text += value;
                pos += 2;
            }
        }

        const end = pos;
        pos++;
        if (!escaped) return { start, end };
        offsets.push(end);
        return { start, end, decoded: { text, offsets, encode: encodeJsonString } };
    };

    const parseValue = (path: string): void => {
        skipWhitespace();
        const start = pos;
        parseInner(path);
        values.set(path, { start, end: pos });
    };

    const parseInner = (path: string): void => {
        const ch = source.charAt(pos);
        if (ch === '{') {
            pos++;
            skipWhitespace();
            if (source.charAt(pos) === '}') {
                pos++;
                return;
            }
            for (;;) {
                skipWhitespace();
                const key = parseString();
                const name = key.decoded ? key.decoded.text : source.slice(key.start, key.end);
                skipWhitespace();
                expect(':');
                parseValue(path === '' ? name : `${path}.${name}`);
                skipWhitespace();
                if (source.charAt(pos) === '}') {
                    pos++;
                    return;
                }
                expect(',');
            }
        }
        if (ch === '[') {
            pos++;
            skipWhitespace();
            if (source.charAt(pos) === ']') {
                pos++;
                return;
            }
            for (let index = 0; ; index++) {
                parseValue(`${path}[${index}]`);
                skipWhitespace();
                if (source.charAt(pos) === ']') {
                    pos++;
                    return;
                }
                expect(',');
            }
        }
        if (ch === '"') {
            segments.push({ ...parseString(), path });
            return;
        }
        for (const literal of ['true', 'false', 'null']) {
            if (source.startsWith(literal, pos)) {
                pos += literal.length;
                return;
            }
        }
        NUMBER.lastIndex = pos;
        const number = NUMBER.exec(source);
        if (!number) {
            fail(pos >= source.length ? 'unexpected end of input' : 'unexpected character');
        }
        pos = NUMBER.lastIndex;
    };

    parseValue('');
    skipWhitespace();
    if (pos < source.length) fail('unexpected content after the value');
    return { segments, values };
}
