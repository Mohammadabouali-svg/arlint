import { hasArabic } from './arabic.ts';
import { applyEdits } from './fix.ts';
import { createLocator } from './position.ts';
import type { Finding, Rule, RuleContext, Segment } from './types.ts';

export interface LintOptions {
    readonly rules: readonly Rule[];
    /** The parts of the source to check. Defaults to the whole source as one segment. */
    readonly segments?: readonly Segment[];
    /**
     * Source-language texts by key path, such as the strings of `en.json` next to `ar.json`.
     * Rules that compare a translation with its source use them.
     */
    readonly sources?: ReadonlyMap<string, string>;
}

export interface FixOptions {
    readonly rules: readonly Rule[];
    /**
     * Finds the segments of a source, such as the strings of a JSON file. It runs again after
     * every pass, because fixes move offsets. Defaults to the whole source as one segment.
     */
    readonly segments?: (source: string) => readonly Segment[];
    /** Upper bound on fix passes; each pass applies the edits that didn't overlap. */
    readonly maxPasses?: number;
    /** Source-language texts by key path; see `LintOptions.sources`. */
    readonly sources?: ReadonlyMap<string, string>;
}

export interface FixTextResult {
    readonly output: string;
    /** Findings left in the output after fixing. */
    readonly findings: readonly Finding[];
    readonly passes: number;
}

/**
 * Runs the rules over every segment that contains Arabic script (and, for translation rules,
 * every segment with a source text) and returns sorted findings.
 */
export function lint(source: string, options: LintOptions): Finding[] {
    const segments = options.segments ?? [{ start: 0, end: source.length }];
    const locate = createLocator(source);
    const findings: Finding[] = [];
    const keys: ReadonlySet<string> = new Set(
        segments.flatMap((segment) => (segment.path === undefined ? [] : [segment.path]))
    );
    const sourceKeys: ReadonlySet<string> = new Set(options.sources?.keys());

    for (const segment of segments) {
        const { decoded, path, syntax } = segment;
        const text = decoded ? decoded.text : source.slice(segment.start, segment.end);
        const arabic = hasArabic(text);
        const sourceText = path === undefined ? undefined : options.sources?.get(path);
        if (!arabic && sourceText === undefined) continue;
        const context: RuleContext = {
            text,
            keys,
            sourceKeys,
            ...(path === undefined ? {} : { path }),
            ...(syntax === undefined ? {} : { syntax }),
            ...(sourceText === undefined ? {} : { source: sourceText }),
        };
        const toSource = (index: number): number =>
            decoded ? (decoded.offsets[index] ?? segment.end) : segment.start + index;

        for (const rule of options.rules) {
            if (rule.scope === 'translation' ? sourceText === undefined : !arabic) continue;
            for (const report of rule.check(context)) {
                const start = toSource(report.start);
                const end = toSource(report.end);
                const { line, column } = locate(start);
                const { line: endLine, column: endColumn } = locate(end);
                const { fix } = report;
                const finding: Finding = {
                    ruleId: rule.id,
                    severity: rule.severity,
                    message: report.message,
                    start,
                    end,
                    line,
                    column,
                    endLine,
                    endColumn,
                    ...(path === undefined ? {} : { path }),
                    ...(fix
                        ? {
                              fix: {
                                  start: toSource(fix.start),
                                  end: toSource(fix.end),
                                  text: decoded ? decoded.encode(fix.text) : fix.text,
                              },
                          }
                        : {}),
                };
                findings.push(finding);
            }
        }
    }

    return findings.sort(
        (a, b) =>
            a.start - b.start ||
            a.end - b.end ||
            (a.ruleId < b.ruleId ? -1 : +(a.ruleId > b.ruleId))
    );
}

/**
 * Lints the source and applies fixes until nothing fixable is left or `maxPasses` is reached.
 * Pass `segments` for a file format: it finds the segments again after every pass.
 */
export function fixText(source: string, options: FixOptions): FixTextResult {
    const maxPasses = options.maxPasses ?? 10;
    let output = source;
    let passes = 0;

    const lintOutput = (): Finding[] =>
        lint(output, {
            rules: options.rules,
            ...(options.segments ? { segments: options.segments(output) } : {}),
            ...(options.sources ? { sources: options.sources } : {}),
        });

    while (passes < maxPasses) {
        const edits = lintOutput().flatMap((f) => (f.fix ? [f.fix] : []));
        if (edits.length === 0) break;
        output = applyEdits(output, edits).output;
        passes++;
    }

    return { output, findings: lintOutput(), passes };
}
