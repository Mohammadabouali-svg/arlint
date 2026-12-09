import { hasArabic } from './arabic.ts';
import { applyEdits } from './fix.ts';
import { createLocator } from './position.ts';
import type { Finding, Rule, Segment } from './types.ts';

export interface LintOptions {
    readonly rules: readonly Rule[];
    /** The parts of the source to check. Defaults to the whole source as one segment. */
    readonly segments?: readonly Segment[];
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
}

export interface FixTextResult {
    readonly output: string;
    /** Findings left in the output after fixing. */
    readonly findings: readonly Finding[];
    readonly passes: number;
}

/** Runs the rules over every segment that contains Arabic script and returns sorted findings. */
export function lint(source: string, options: LintOptions): Finding[] {
    const segments = options.segments ?? [{ start: 0, end: source.length }];
    const locate = createLocator(source);
    const findings: Finding[] = [];

    for (const segment of segments) {
        const { decoded } = segment;
        const text = decoded ? decoded.text : source.slice(segment.start, segment.end);
        if (!hasArabic(text)) continue;
        const toSource = (index: number): number =>
            decoded ? (decoded.offsets[index] ?? segment.end) : segment.start + index;

        for (const rule of options.rules) {
            for (const report of rule.check({ text })) {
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
                    ...(segment.path === undefined ? {} : { path: segment.path }),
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
        });

    while (passes < maxPasses) {
        const edits = lintOutput().flatMap((f) => (f.fix ? [f.fix] : []));
        if (edits.length === 0) break;
        output = applyEdits(output, edits).output;
        passes++;
    }

    return { output, findings: lintOutput(), passes };
}
