import { describe, expect, it } from 'vitest';
import {
    JsonSyntaxError,
    allRules,
    encodeJsonString,
    fixText,
    jsonSegments,
    jsonValues,
    lint,
} from '../../../src/index.ts';

// Built at runtime so JSON escapes in these tests stay readable.
const BS = String.fromCharCode(92);

describe('jsonSegments', () => {
    it('returns string values with key paths and skips keys and other values', () => {
        const source = JSON.stringify(
            {
                home: { title: 'مرحبا', count: 3, on: true, off: false, none: null },
                items: ['أ', { label: 'ب' }],
                مفتاح: 'قيمة',
            },
            null,
            2
        );
        const segments = jsonSegments(source);
        expect(segments.map((s) => [s.path, source.slice(s.start, s.end)])).toEqual([
            ['home.title', 'مرحبا'],
            ['items[0]', 'أ'],
            ['items[1].label', 'ب'],
            ['مفتاح', 'قيمة'],
        ]);
        expect(segments.every((s) => s.decoded === undefined)).toBe(true);
    });

    it('handles empty containers, numbers, a top-level string and a byte order mark', () => {
        expect(jsonSegments('{"a": {}, "b": [], "c": [-1.5e3, 0, 2E-2]}')).toEqual([]);
        expect(jsonSegments('"مرحبا"')).toEqual([{ start: 1, end: 6, path: '' }]);
        expect(jsonSegments('\uFEFF{"a": "ب"}')).toEqual([{ start: 8, end: 9, path: 'a' }]);
    });

    it('decodes escapes and maps each character back to the source', () => {
        const source = `{"a": "${BS}u0646${BS}"x${BS}n"}`;
        const [segment] = jsonSegments(source);
        expect(segment?.decoded?.text).toBe('ن"x\n');
        expect(segment?.decoded?.offsets).toEqual([7, 13, 15, 16, 18]);
        const all = `"${BS}"${BS}${BS}${BS}/${BS}b${BS}f${BS}n${BS}r${BS}t"`;
        expect(jsonSegments(all)[0]?.decoded?.text).toBe('"\\/\b\f\n\r\t');
    });

    it('uses decoded keys in paths', () => {
        expect(jsonSegments(`{"a${BS}u002eb": "ب"}`)[0]?.path).toBe('a.b');
    });
});

describe('jsonValues', () => {
    it('gives the range of every value, objects and arrays included', () => {
        const source = '\uFEFF{"a": {"b": "س"}, "c": [1, "ص"], "d": {}}';
        const values = jsonValues(source);
        const slice = (path: string): string | undefined => {
            const range = values.get(path);
            return range && source.slice(range.start, range.end);
        };
        expect([...values.keys()]).toEqual(['a.b', 'a', 'c[0]', 'c[1]', 'c', 'd', '']);
        expect(slice('')).toBe(source.slice(1));
        expect(slice('a')).toBe('{"b": "س"}');
        expect(slice('a.b')).toBe('"س"');
        expect(slice('c[0]')).toBe('1');
        expect(slice('d')).toBe('{}');
    });
});

describe('encodeJsonString', () => {
    it('escapes quotes, backslashes and control characters', () => {
        expect(encodeJsonString('a"b\\c\nd،')).toBe(`a${BS}"b${BS}${BS}c${BS}u000ad،`);
    });
});

describe('linting JSON locale files', () => {
    it('reports findings with key paths and source positions', () => {
        const source = '{\n  "home": {\n    "title": "مرحبا, بك"\n  },\n  "en": "Hello, you"\n}';
        const findings = lint(source, { rules: allRules, segments: jsonSegments(source) });
        expect(findings).toMatchObject([
            { ruleId: 'punct/latin-in-arabic', path: 'home.title', line: 3, column: 20 },
        ]);
    });

    it('fixes values in place and keeps the file valid JSON', () => {
        const source = JSON.stringify({ a: 'مرحبا ,كيف  حالك ?', b: 'قال "نعم"?', c: 'Hi, you?' });
        const result = fixText(source, { rules: allRules, segments: jsonSegments });
        expect(JSON.parse(result.output)).toEqual({
            a: 'مرحبا، كيف حالك؟',
            b: 'قال "نعم"؟',
            c: 'Hi, you?',
        });
        expect(result.findings).toEqual([]);
    });

    it('fixes text next to escapes', () => {
        const source = `{"a": "${BS}u0645${BS}u0631${BS}u062d${BS}u0628${BS}u0627, ${BS}"x${BS}""}`;
        const { output } = fixText(source, { rules: allRules, segments: jsonSegments });
        expect(JSON.parse(output)).toEqual({ a: 'مرحبا، "x"' });
    });
});

describe('invalid JSON', () => {
    const cases: [string, string][] = [
        ['', 'line 1, column 1: unexpected end of input'],
        ['{"a": 1,}', 'line 1, column 9: expected """'],
        ['{"a" 1}', 'line 1, column 6: expected ":"'],
        ['[1 2]', 'line 1, column 4: expected ","'],
        ['{"a": "b', 'line 1, column 9: unterminated string'],
        [`"${BS}x"`, 'line 1, column 2: invalid escape'],
        [`"${BS}u12"`, 'line 1, column 2: invalid unicode escape'],
        ['"a\nb"', 'line 1, column 3: control character in string'],
        ['{\n  "a": @\n}', 'line 2, column 8: unexpected character'],
        ['{} {}', 'line 1, column 4: unexpected content after the value'],
    ];

    it.each(cases)('rejects %j', (source, message) => {
        expect(() => jsonSegments(source)).toThrow(`Invalid JSON at ${message}`);
    });

    it('exposes the position of the problem', () => {
        let caught: unknown;
        try {
            jsonSegments('{\n  "a": @\n}');
        } catch (error) {
            caught = error;
        }
        expect(caught).toBeInstanceOf(JsonSyntaxError);
        expect(caught).toMatchObject({ name: 'JsonSyntaxError', offset: 9, line: 2, column: 8 });
    });
});
