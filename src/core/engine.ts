import { hasArabic } from './arabic.ts';
import { applyEdits } from './fix.ts';
import { createLocator } from './position.ts';
import type { Finding, Rule, Segment, TextEdit } from './types.ts';

export interface LintOptions {
    readonly rules: readonly Rule[];
    /** The parts of the source to check. Defaults to the whole source as one segment. */
    readonly segments?: readonly Segment[];
}

export interface FixOptions {
    readonly rules: readonly Rule[];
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
        const text = source.slice(segment.start, segment.end);
        if (!hasArabic(text)) continue;

        for (const rule of options.rules) {
            for (const report of rule.check({ text })) {
                const start = segment.start + report.start;
                const { line, column } = locate(start);
                const finding: Finding = {
                    ruleId: rule.id,
                    severity: rule.severity,
                    message: report.message,
                    start,
                    end: segment.start + report.end,
                    line,
                    column,
                    ...(report.fix ? { fix: shift(report.fix, segment.start) } : {}),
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
 * Lints the whole text and applies fixes until nothing fixable is left or `maxPasses` is
 * reached. Fixes move offsets, so this takes plain text; file formats fix each value in turn.
 */
export function fixText(source: string, options: FixOptions): FixTextResult {
    const maxPasses = options.maxPasses ?? 10;
    let output = source;
    let passes = 0;

    while (passes < maxPasses) {
        const edits = lint(output, { rules: options.rules }).flatMap((f) => (f.fix ? [f.fix] : []));
        if (edits.length === 0) break;
        output = applyEdits(output, edits).output;
        passes++;
    }

    return { output, findings: lint(output, { rules: options.rules }), passes };
}

function shift(edit: TextEdit, by: number): TextEdit {
    return { start: edit.start + by, end: edit.end + by, text: edit.text };
}
