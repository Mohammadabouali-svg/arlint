import { hasArabic } from './arabic.ts';
import { applyEdits } from './fix.ts';
import { createLocator } from './position.ts';
import type { FileContext, Finding, Rule, RuleContext, Segment, TextRange } from './types.ts';

export interface LintOptions {
    readonly rules: readonly Rule[];
    /** The parts of the source to check. Defaults to the whole source as one segment. */
    readonly segments?: readonly Segment[];
    /**
     * Source-language texts by key path, such as the strings of `en.json` next to `ar.json`.
     * Rules that compare a translation with its source use them.
     */
    readonly sources?: ReadonlyMap<string, string>;
    /**
     * Where the value of each key path starts and ends, objects and arrays included, for
     * file rules such as `i18n/missing-keys`. JSON files get them from `jsonValues`.
     */
    readonly values?: ReadonlyMap<string, TextRange>;
    /**
     * Runs on every finding before it is returned: return it, a changed copy (such as another
     * severity), or undefined to drop it. Use it to suppress findings without changing rules.
     */
    readonly filter?: FindingFilter;
}

/** Keeps, changes or drops a finding of `source`; see `LintOptions.filter`. */
export type FindingFilter = (finding: Finding, source: string) => Finding | undefined;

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
    /** Finds the value ranges of a source; see `LintOptions.values`. Runs after every pass. */
    readonly values?: (source: string) => ReadonlyMap<string, TextRange>;
    /** See `LintOptions.filter`. Fixes of dropped findings are never applied. */
    readonly filter?: FindingFilter;
}

export interface FixTextResult {
    readonly output: string;
    /** Findings left in the output after fixing. */
    readonly findings: readonly Finding[];
    readonly passes: number;
}

const compare = (a: string, b: string): number => (a < b ? -1 : +(a > b));

/**
 * Runs the rules over every segment that contains Arabic script (and, for translation rules,
 * every segment with a source text) and returns sorted findings.
 */
export function lint(source: string, options: LintOptions): Finding[] {
    const segments = options.segments ?? [{ start: 0, end: source.length }];
    const locate = createLocator(source);
    const findings: Finding[] = [];
    const place = (
        start: number,
        end: number
    ): Pick<Finding, 'start' | 'end' | 'line' | 'column' | 'endLine' | 'endColumn'> => {
        const { line, column } = locate(start);
        const { line: endLine, column: endColumn } = locate(end);
        return { start, end, line, column, endLine, endColumn };
    };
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
                const { fix } = report;
                const finding: Finding = {
                    ruleId: rule.id,
                    severity: rule.severity,
                    message: report.message,
                    ...place(toSource(report.start), toSource(report.end)),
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

    if (options.sources) {
        const context: FileContext = { keys, sourceKeys, values: options.values ?? new Map() };
        for (const rule of options.rules) {
            for (const report of rule.checkFile?.(context) ?? []) {
                findings.push({
                    ruleId: rule.id,
                    severity: rule.severity,
                    message: report.message,
                    ...place(report.start, report.end),
                    ...(report.path === undefined ? {} : { path: report.path }),
                });
            }
        }
    }

    const { filter } = options;
    const kept = filter ? findings.flatMap((finding) => filter(finding, source) ?? []) : findings;
    return kept.sort(
        (a, b) =>
            a.start - b.start ||
            a.end - b.end ||
            compare(a.ruleId, b.ruleId) ||
            compare(a.path ?? '', b.path ?? '')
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
            ...(options.values ? { values: options.values(output) } : {}),
            ...(options.filter ? { filter: options.filter } : {}),
        });

    while (passes < maxPasses) {
        const edits = lintOutput().flatMap((f) => (f.fix ? [f.fix] : []));
        if (edits.length === 0) break;
        output = applyEdits(output, edits).output;
        passes++;
    }

    return { output, findings: lintOutput(), passes };
}
