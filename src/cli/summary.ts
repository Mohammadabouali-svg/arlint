import type { FileResult } from './lint-files.ts';

/** `1 file`, `2 files`. */
export function plural(count: number, word: string): string {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
}

export interface Summary {
    readonly files: number;
    readonly errors: number;
    readonly warnings: number;
    readonly fixableErrors: number;
    readonly fixableWarnings: number;
    /** Problems that config overrides or `arlint-disable` comments suppressed. */
    readonly suppressed: number;
}

/** Counts problems across files. A file that couldn't be parsed counts as one error. */
export function summarize(results: readonly FileResult[]): Summary {
    let errors = 0;
    let warnings = 0;
    let fixableErrors = 0;
    let fixableWarnings = 0;
    let suppressed = 0;
    for (const result of results) {
        suppressed += result.suppressed ?? 0;
        if (result.error) errors++;
        for (const finding of result.findings) {
            const fixable = finding.fix !== undefined;
            if (finding.severity === 'error') {
                errors++;
                if (fixable) fixableErrors++;
            } else {
                warnings++;
                if (fixable) fixableWarnings++;
            }
        }
    }
    return {
        files: results.length,
        errors,
        warnings,
        fixableErrors,
        fixableWarnings,
        suppressed,
    };
}
