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
        expect(markdownSegments(source)).toMatchObject([{ start: 1, end: source.length }]);
        expect(lint(source, { rules: allRules, segments: markdownSegments(source) })).toEqual([]);
        expect(fixText(source, { rules: allRules, segments: markdownSegments }).output).toBe(
            source
        );
    });

    it('skips front matter', () => {
        expect(texts(md('---', 'title: عنوان, فرعي', '---', 'نص'))).toEqual(['نص']);
        expect(texts(md('---', 'لا إغلاق'))).toEqual(['لا إغلاق']);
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

describe('markdownSegments in containers (issue #3)', () => {
    it('skips fenced code inside list items', () => {
        expect(
            texts(
                md('- عنصر', '    ```js', '    const x = a, b; // تعليق, هنا', '    ```', '- بعد')
            )
        ).toEqual(['- عنصر', '- بعد']);
        expect(texts(md('1. عنصر', '   ```', '   كود, هنا', '   ```', '   تكملة'))).toEqual([
            '1. عنصر',
            '   تكملة',
        ]);
        expect(texts(md('- ```', '  كود, هنا', '  ```', 'نص'))).toEqual(['نص']);
        expect(texts(md('- عنصر', '  - فرعي', '      ```', '      كود, هنا', '      ```'))).toEqual(
            ['- عنصر', '  - فرعي']
        );
    });

    it('ends a fence in a list item when the item ends', () => {
        expect(texts(md('- ```', '  كود', 'نص, بعد'))).toEqual(['نص, بعد']);
    });

    it('skips fenced code inside blockquotes', () => {
        expect(texts(md('> نص', '> ```', '> const s = "نص, نص";', '> ```', '> بعد'))).toEqual([
            '> نص',
            '> بعد',
        ]);
        expect(texts(md('> > ```', '> > كود', '> > ```', 'نص'))).toEqual(['نص']);
        // A fence in a blockquote ends with the blockquote.
        expect(texts(md('> ```', '> كود', 'نص, بعد'))).toEqual(['نص, بعد']);
    });

    it('skips indented code right after a heading', () => {
        expect(texts(md('# عنوان', '    كود, هنا', 'نص'))).toEqual(['# عنوان', 'نص']);
    });

    it('skips indented code in list items and blockquotes', () => {
        expect(texts(md('- عنصر', '', '      كود, هنا', '  تكملة'))).toEqual(['- عنصر', '  تكملة']);
        expect(texts(md('> نص', '>', '>     كود, هنا'))).toEqual(['> نص']);
        expect(texts(md('- عنصر', 'تكملة كسولة', '- عنصر'))).toEqual([
            '- عنصر',
            'تكملة كسولة',
            '- عنصر',
        ]);
    });

    it('ignores <!-- inside code spans', () => {
        expect(texts(md('التعليق يبدأ بـ `<!--` في HTML', '', 'نص, نص'))).toEqual([
            'التعليق يبدأ بـ `<!--` في HTML',
            'نص, نص',
        ]);
        expect(texts(md('نص ``a ` <!-- b`` و <!-- تعليق', 'هنا -->'))).toEqual([
            'نص ``a ` <!-- b`` و ',
        ]);
        expect(texts(md('<!--', 'تعليق', '--> نص `<!--` و <!-- آخر', 'تعليق'))).toEqual([
            ' نص `<!--` و ',
        ]);
    });

    it('detects front matter after a byte order mark', () => {
        expect(texts(md('\uFEFF---', 'title: عنوان, فرعي', '---', 'نص'))).toEqual(['نص']);
    });

    it('counts tabs as indentation to the next multiple of four', () => {
        expect(texts(md('نص', '', '\tكود, هنا', '-\tعنصر', ' \t```', ' \tكود', ' \t```'))).toEqual([
            'نص',
            '-\tعنصر',
        ]);
    });

    it('handles empty list items and wide gaps after the marker', () => {
        expect(texts(md('-', '  نص, هنا', '-      نص'))).toEqual(['-', '  نص, هنا', '-      نص']);
    });

    it('skips thematic breaks and keeps footnote definitions as prose', () => {
        expect(texts(md('نص', '', '***', '[^1]: حاشية, هنا'))).toEqual(['نص', '[^1]: حاشية, هنا']);
    });
});

describe('Markdown syntax in prose lines (issue #3)', () => {
    const fix = (source: string): string =>
        fixText(source, { rules: allRules, segments: markdownSegments }).output;
    const check = (source: string) =>
        lint(source, { rules: allRules, segments: markdownSegments(source) });

    it('keeps ordered list numbers out of digits/mixed', () => {
        expect(fix('1. اختر ٣ عناصر من ٥')).toBe('1. اختر ٣ عناصر من ٥');
        expect(fix('> 2) اختر ٣ عناصر من ٥')).toBe('> 2) اختر ٣ عناصر من ٥');
        expect(check('10. اختر ٣ عناصر من ٥')).toEqual([]);
    });

    it('keeps reference and footnote labels', () => {
        const source = md('انظر [المرجع][1] و٢ و٣ و٤.', '', '[1]: https://example.com');
        expect(fix(source)).toBe(source);
        expect(fix('انظر الحاشية[^1] و٢ و٣ و٤.')).toBe('انظر الحاشية[^1] و٢ و٣ و٤.');
        expect(fix(md('انظر [2] و٣ و٤.', '', '[2]: ./x.md'))).toBe(
            md('انظر [2] و٣ و٤.', '', '[2]: ./x.md')
        );
        // Without a definition, [2] is plain text.
        expect(fix('انظر [2] و٣ و٤.')).toBe('انظر [٢] و٣ و٤.');
    });

    it('keeps the padding of table cells', () => {
        const table = md(
            '| الاسم     | القيمة     |',
            '| --------- | ---------- |',
            '| نص     | نص  نص     |'
        );
        expect(fix(table)).toBe(
            md('| الاسم     | القيمة     |', '| --------- | ---------- |', '| نص     | نص نص     |')
        );
        // The table ends at a line without pipes.
        expect(fix(md('| أ | ب |', '|---|---|', 'نص  بعد'))).toBe(
            md('| أ | ب |', '|---|---|', 'نص بعد')
        );
        // A pipe without a delimiter row is not a table.
        expect(fix('نص  |  نص')).toBe('نص | نص');
    });

    it('keeps escapes, task boxes, heading markers and long code spans', () => {
        expect(fix('هل هذا \\? نعم')).toBe('هل هذا \\? نعم');
        expect(fix('- [ ] مهمة, أولى')).toBe('- [ ] مهمة، أولى');
        expect(fix('## عنوان, فرعي ##')).toBe('## عنوان، فرعي ##');
        expect(fix('شغّل ``a, ` b`` الآن, ثم')).toBe('شغّل ``a, ` b`` الآن، ثم');
        expect(fix('افتح ``a, ثم')).toBe('افتح ``a، ثم');
    });

    it('lints and fixes a document with nested lists, quotes, tables and fences', () => {
        const source = md(
            '\uFEFF---',
            'title: دليل, البدء',
            '---',
            '',
            '# البدء, السريع',
            '    npm install, arlint',
            '',
            '1. ثبّت الحزمة ,ثم شغّلها',
            '   ```sh',
            '   npx arlint, --fix',
            '   ```',
            '2. راجع النتائج [هنا][docs].',
            '   - بند فرعي ,هنا',
            '     ```',
            '     كود, فرعي',
            '     ```',
            '',
            '> اقتباس ,مهم',
            '> ```',
            '> كود, في اقتباس',
            '> ```',
            '',
            '| الأمر     | الوصف     |',
            '| --------- | --------- |',
            '| `a, b`    | وصف, قصير |',
            '',
            'استخدم `<!--` في HTML, ثم أغلقه.',
            '',
            '[docs]: https://example.com/docs'
        );
        const expected = source
            .replace('# البدء, السريع', '# البدء، السريع')
            .replace('ثبّت الحزمة ,ثم', 'ثبّت الحزمة، ثم')
            .replace('بند فرعي ,هنا', 'بند فرعي، هنا')
            .replace('اقتباس ,مهم', 'اقتباس، مهم')
            .replace('وصف, قصير', 'وصف، قصير')
            .replace('في HTML, ثم', 'في HTML، ثم');
        expect(fix(source)).toBe(expected);
        expect(check(expected)).toEqual([]);
    });
});

describe('Markdown emphasis (issue #6)', () => {
    const syntax = (source: string): string[] =>
        markdownSegments(source).flatMap((segment) =>
            (segment.syntax ?? []).map((range) =>
                source.slice(segment.start + range.start, segment.start + range.end)
            )
        );
    const check = (source: string) =>
        lint(source, { rules: allRules, segments: markdownSegments(source) });

    it('marks paired emphasis and strikethrough delimiters as syntax', () => {
        expect(syntax('استخدم **Docker** و *React* و _Vue_ و ~~Old~~ و ***كل***')).toEqual([
            '**',
            '**',
            '*',
            '*',
            '_',
            '_',
            '~~',
            '~~',
            '***',
            '***',
        ]);
    });

    it('leaves unpaired, escaped, intraword and code delimiters alone', () => {
        expect(syntax('نص * نص و 2 * 3')).toEqual([]);
        expect(syntax('نص *مفتوح فقط')).toEqual([]);
        expect(syntax('نص \\*ليس* تأكيدا')).toEqual(['\\*']);
        expect(syntax('اسم snake_case_name هنا')).toEqual([]);
        expect(syntax('شغّل `*a*` الآن')).toEqual(['`*a*`']);
    });

    it('does not report emphasized Latin words in right-to-left text', () => {
        expect(check('استخدم **Docker** للنشر.')).toEqual([]);
        expect(check('استخدم *React* أو _Vue_ أو ~~Angular~~.')).toEqual([]);
        expect(check('- **GitHub**: منصة لاستضافة الكود')).toEqual([]);
    });

    it('marks emphasis after an HTML comment closes', () => {
        expect(syntax(md('<!--', 'تعليق --> استخدم **Docker** هنا'))).toEqual(['**', '**']);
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
