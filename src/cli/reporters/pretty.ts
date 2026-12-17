import type { Style } from '../style.ts';
import type { FileResult } from '../lint-files.ts';
import { plural, summarize } from '../summary.ts';

/**
 * A human-readable report: problems grouped by file, then a summary line. Without `fixing`, it
 * also says how many problems `--fix` can fix.
 */
export function prettyReport(results: readonly FileResult[], style: Style, fixing = false): string {
    const lines: string[] = [];

    for (const result of results) {
        if (result.findings.length === 0 && !result.error) continue;
        lines.push(style.underline(result.path));
        const rows: [string, string, string, string][] = [];
        if (result.error) {
            const { line, column, message } = result.error;
            rows.push([`${line}:${column}`, 'error', message, '']);
        }
        for (const finding of result.findings) {
            const where = finding.path === undefined ? '' : ` (${finding.path})`;
            rows.push([
                `${finding.line}:${finding.column}`,
                finding.severity,
                finding.message + where,
                finding.ruleId,
            ]);
        }
        const width = Math.max(...rows.map(([position]) => position.length));
        for (const [position, severity, message, ruleId] of rows) {
            const label = severity === 'error' ? style.red('error  ') : style.yellow('warning');
            const rule = ruleId === '' ? '' : `  ${style.dim(ruleId)}`;
            lines.push(`  ${style.dim(position.padEnd(width))}  ${label}  ${message}${rule}`);
        }
        lines.push('');
    }

    const summary = summarize(results);
    const problems = summary.errors + summary.warnings;
    const suppressed =
        summary.suppressed > 0 ? ` (${plural(summary.suppressed, 'problem')} suppressed)` : '';
    if (problems === 0) {
        lines.push(
            style.green(`No problems found in ${plural(summary.files, 'file')}.`) + suppressed
        );
        return `${lines.join('\n')}\n`;
    }

    const counts = `${plural(problems, 'problem')} (${plural(summary.errors, 'error')}, ${plural(summary.warnings, 'warning')})`;
    lines.push(
        style.bold((summary.errors > 0 ? style.red : style.yellow)(`✖ ${counts}`)) + suppressed
    );
    const fixable = summary.fixableErrors + summary.fixableWarnings;
    if (fixable > 0 && !fixing) {
        lines.push(`  ${plural(fixable, 'problem')} can be fixed with --fix.`);
    }
    return `${lines.join('\n')}\n`;
}
