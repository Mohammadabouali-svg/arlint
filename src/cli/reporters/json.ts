import { VERSION } from '../../version.ts';
import type { FileResult } from '../lint-files.ts';
import { summarize } from '../summary.ts';

/**
 * A machine-readable report: the arlint version, the summary counts and every checked file
 * with its findings (the library's `Finding` objects), parse error and fix count.
 */
export function jsonReport(results: readonly FileResult[]): string {
    return `${JSON.stringify({ version: VERSION, summary: summarize(results), files: results }, null, 2)}\n`;
}
