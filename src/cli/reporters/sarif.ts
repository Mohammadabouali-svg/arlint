import type { Rule } from '../../core/types.ts';
import { allRules } from '../../rules/index.ts';
import { VERSION } from '../../version.ts';
import type { FileResult } from '../lint-files.ts';
import { UNUSED_DISABLE } from '../suppress.ts';

const REPOSITORY = 'https://github.com/Mohammadabouali-svg/arlint';

/** Reported for files that couldn't be parsed, so they show up next to rule findings. */
const PARSE_ERROR = {
    id: 'parse-error',
    description: 'The file could not be parsed.',
    severity: 'error',
} as const;

/** Reported for `arlint-disable` comments that suppress nothing or name unknown rules. */
const UNUSED_DISABLE_RULE = {
    id: UNUSED_DISABLE,
    description: 'An arlint-disable comment suppresses nothing or names an unknown rule.',
    severity: 'warning',
} as const;

interface Region {
    readonly startLine: number;
    readonly startColumn: number;
    readonly endLine?: number;
    readonly endColumn?: number;
}

function result(
    ruleIndex: number | undefined,
    ruleId: string,
    level: string,
    message: string,
    uri: string,
    region: Region,
    keyPath?: string
): Record<string, unknown> {
    return {
        ruleId,
        ...(ruleIndex === undefined ? {} : { ruleIndex }),
        level,
        message: { text: message },
        locations: [
            {
                physicalLocation: { artifactLocation: { uri }, region },
                ...(keyPath === undefined
                    ? {}
                    : { logicalLocations: [{ fullyQualifiedName: keyPath }] }),
            },
        ],
    };
}

/**
 * A SARIF 2.1.0 log, for GitHub code scanning and other tools that read SARIF. Columns are
 * UTF-16 code units; JSON key paths become logical locations.
 */
export function sarifReport(
    results: readonly FileResult[],
    rules: readonly Pick<Rule, 'id' | 'description' | 'severity'>[] = allRules
): string {
    const descriptors = [...rules, UNUSED_DISABLE_RULE, PARSE_ERROR];
    const indexOf = new Map(descriptors.map((rule, index) => [rule.id, index]));
    const parseErrorIndex = descriptors.length - 1;

    const sarifResults = results.flatMap((file) => [
        ...(file.error
            ? [
                  result(parseErrorIndex, PARSE_ERROR.id, 'error', file.error.message, file.path, {
                      startLine: file.error.line,
                      startColumn: file.error.column,
                  }),
              ]
            : []),
        ...file.findings.map((finding) =>
            result(
                indexOf.get(finding.ruleId),
                finding.ruleId,
                finding.severity,
                finding.message,
                file.path,
                {
                    startLine: finding.line,
                    startColumn: finding.column,
                    endLine: finding.endLine,
                    endColumn: finding.endColumn,
                },
                finding.path
            )
        ),
    ]);

    const log = {
        $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
        version: '2.1.0',
        runs: [
            {
                tool: {
                    driver: {
                        name: 'arlint',
                        version: VERSION,
                        informationUri: REPOSITORY,
                        rules: descriptors.map((rule) => ({
                            id: rule.id,
                            shortDescription: { text: rule.description },
                            helpUri: `${REPOSITORY}#rules`,
                            defaultConfiguration: { level: rule.severity },
                        })),
                    },
                },
                columnKind: 'utf16CodeUnits',
                results: sarifResults,
            },
        ],
    };
    return `${JSON.stringify(log, null, 2)}\n`;
}
