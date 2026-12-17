import { describe, expect, it } from 'vitest';
import { allRules, fixText, lint, markdownSegments } from '../../../src/index.ts';

const md = (...lines: string[]): string => lines.join('\n');
const texts = (source: string): string[] =>
    markdownSegments(source).map((s) => source.slice(s.start, s.end));

describe('markdownSegments', () => {
    it('returns one segment per prose line and skips blank lines', () => {
        expect(texts(md('# عنوان', '', 'فقرة أولى', 'تكملة', '', '- عنصر', '> اقتباس'))).toEqual([
            '# عنوان',
            'فقرة أولى',
            'تكملة',
            '- عنصر',
            '> اقتباس',
        ]);
    });

    it('handles CRLF and CR line endings', () => {
        const source = 'أ\r\nب\rج';
        expect(markdownSegments(source)).toEqual([
            { start: 0, end: 1 },
            { start: 3, end: 4 },
            { start: 5, end: 6 },
        ]);
    });

    it('leaves a leading byte order mark out of the first segment', () => {
        const source = '\uFEFF# مرحبا بكم';
        expect(markdownSegments(source)).toEqual([{ start: 1, end: source.length }]);
        expect(lint(source, { rules: allRules, segments: markdownSegments(source) })).toEqual([]);
        expect(fixText(source, { rules: allRules, segments: markdownSegments }).output).toBe(
            source
        );
    });

    it('skips front matter', () => {
        expect(texts(md('---', 'title: عنوان, فرعي', '---', 'نص'))).toEqual(['نص']);
        expect(texts(md('---', 'لا إغلاق'))).toEqual(['---', 'لا إغلاق']);
    });

    it('skips fenced code blocks', () => {
        expect(
            texts(
                md(
                    'قبل',
                    '```js',
                    'const a = "ب, ج";',
                    '```',
                    'بين',
                    '~~~~',
                    '~~~',
                    'كود',
                    '~~~~',
                    'بعد'
                )
            )
        ).toEqual(['قبل', 'بين', 'بعد']);
        expect(texts(md('```', 'كود', '```js', 'ما زال كودا'))).toEqual([]);
    });

    it('skips indented code after a blank line but not list continuations', () => {
        expect(texts(md('نص', '', '    كود, هنا', '    والمزيد', 'نص'))).toEqual(['نص', 'نص']);
        expect(texts(md('- عنصر', '', '    تكملة العنصر'))).toEqual(['- عنصر', '    تكملة العنصر']);
        expect(texts(md('نص', '    ليس كودا'))).toEqual(['نص', '    ليس كودا']);
    });

    it('skips HTML comments and link reference definitions', () => {
        expect(
            texts(
                md('قبل <!-- بداية', 'تعليق, هنا', 'نهاية --> بعد', '[دليل]: ./guide.md?x=1', 'نص')
            )
        ).toEqual(['قبل ', ' بعد', 'نص']);
        expect(texts(md('<!--', 'تعليق', '-->'))).toEqual([]);
    });
});

describe('linting Markdown', () => {
    it('reports prose findings with lines and leaves code alone', () => {
        const source = md(
            '# مرحبا, بك',
            '',
            '```',
            'نعم, لا',
            '```',
            'انظر [الدليل](./guide.md?x=1) الآن.'
        );
        const findings = lint(source, { rules: allRules, segments: markdownSegments(source) });
        expect(findings).toMatchObject([{ ruleId: 'punct/latin-in-arabic', line: 1, column: 8 }]);
    });

    it('leaves inline comments alone', () => {
        const source = 'نص <!-- ملاحظة, داخلية --> نص';
        expect(lint(source, { rules: allRules, segments: markdownSegments(source) })).toEqual([]);
    });

    it('fixes prose and keeps code blocks as they are', () => {
        const source = md('مرحبا ,كيف  حالك ?', '', '```', 'مرحبا ,كيف', '```');
        expect(fixText(source, { rules: allRules, segments: markdownSegments }).output).toBe(
            md('مرحبا، كيف حالك؟', '', '```', 'مرحبا ,كيف', '```')
        );
    });
});
