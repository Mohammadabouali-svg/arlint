import type { FileResult } from '../lint-files.ts';
import type { Style } from '../style.ts';
import { jsonReport } from './json.ts';
import { prettyReport } from './pretty.ts';
import { sarifReport } from './sarif.ts';

export interface ReportContext {
    readonly style: Style;
    /** Whether `--fix` ran, so the report doesn't suggest it. */
    readonly fixing: boolean;
}

export type Reporter = (results: readonly FileResult[], context: ReportContext) => string;

/** Report formats for `--format`, by name. The first one is the default. */
export const REPORTERS: Readonly<Record<string, Reporter>> = {
    pretty: (results, { style, fixing }) => prettyReport(results, style, fixing),
    json: (results) => jsonReport(results),
    sarif: (results) => sarifReport(results),
};
