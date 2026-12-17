import { createLocator } from '../core/position.ts';
import type { Finding, Severity } from '../core/types.ts';
import { markdownSegments } from '../formats/markdown.ts';
import type { FileFormat } from './files.ts';

/** What a rule is set to: a severity, or off. */
export type Setting = Severity | 'off';

/** An entry of `overrides` in the config: rule settings for some files and keys. */
export interface Override {
    /** Globs for the files it applies to; all files when unset. */
    readonly files?: readonly RegExp[];
    /** Key-path patterns for the strings it applies to; every string when unset. */
    readonly keys?: readonly RegExp[];
    readonly rules: Readonly<Record<string, Setting>>;
}

/** Reported for `arlint-disable` comments that suppress nothing or name unknown rules. */
export const UNUSED_DISABLE = 'unused-disable';

const BACKSLASH = String.fromCharCode(92);
const REGEX_SPECIALS = /[.+^${}()|[\]?]/g;

/** `items[2]` as `items.2`, so key patterns can match array items like other keys. */
const normalizeKeyPath = (path: string): string => path.replace(/\[(\d+)\]/g, '.$1');

/**
 * Converts a key-path pattern to an anchored RegExp: `*` matches within one segment
 * (`lang.*`, `btn_*`), and `**` matches any number of segments (`legal.**`, `**.title`).
 * Array items are segments too: `items.*` matches `items[0]`.
 */
export function keyPatternToRegExp(pattern: string): RegExp {
    const segments = normalizeKeyPath(pattern)
        .split('.')
        .map((segment) =>
            segment === '**'
                ? undefined
                : segment.replace(REGEX_SPECIALS, (ch) => BACKSLASH + ch).replaceAll('*', '[^.]*')
        );
    let source = '';
    for (const [index, segment] of segments.entries()) {
        const first = index === 0;
        const last = index === segments.length - 1;
        if (segment !== undefined) {
            source += (first || segments[index - 1] === undefined ? '' : '\\.') + segment;
        } else if (first) {
            source += last ? '.*' : '(?:.*\\.)?';
        } else {
            source += last ? '(?:\\..*)?' : '\\.(?:.*\\.)?';
        }
    }
    return new RegExp(`^${source}$`);
}

interface Directive {
    readonly kind: (typeof KINDS)[number];
    /** The rules it names; empty for every rule. */
    readonly ruleIds: readonly string[];
    readonly start: number;
    readonly end: number;
    readonly line: number;
    used: boolean;
}

/** Lines `from`..`to` (inclusive) where `ruleId` (or every rule) is disabled by `directive`. */
interface DisabledRange {
    readonly ruleId: string | undefined;
    readonly from: number;
    readonly to: number;
    readonly directive: Directive;
}

const KINDS = ['disable-next-line', 'disable', 'enable'] as const;
const DIRECTIVE = /<!--\s*arlint-(?:(enable)|disable(-next-line)?)\b(.*?)-->/g;

/** The `arlint-disable` comments of a Markdown file, outside code. */
function directivesOf(source: string): Directive[] {
    const locate = createLocator(source);
    const directives: Directive[] = [];
    for (const segment of markdownSegments(source)) {
        const text = source.slice(segment.start, segment.end);
        for (const m of text.matchAll(DIRECTIVE)) {
            const start = segment.start + m.index;
            const kind = m[1] ? 'enable' : m[2] ? 'disable-next-line' : 'disable';
            directives.push({
                kind,
                ruleIds: String(m[3])
                    .split(/[\s,]+/)
                    .filter((id) => id !== ''),
                start,
                end: start + m[0].length,
                line: locate(start).line,
                used: false,
            });
        }
    }
    return directives;
}

function disabledRanges(directives: readonly Directive[]): DisabledRange[] {
    const ranges: DisabledRange[] = [];
    const open = new Map<string | undefined, { from: number; directive: Directive }>();
    const close = (key: string | undefined, line: number): void => {
        const range = open.get(key);
        if (!range) return;
        ranges.push({ ruleId: key, from: range.from, to: line, directive: range.directive });
        open.delete(key);
    };
    for (const directive of directives) {
        const keys = directive.ruleIds.length === 0 ? [undefined] : directive.ruleIds;
        if (directive.kind === 'disable-next-line') {
            for (const key of keys) {
                ranges.push({
                    ruleId: key,
                    from: directive.line + 1,
                    to: directive.line + 1,
                    directive,
                });
            }
        } else if (directive.kind === 'disable') {
            for (const key of keys) {
                if (!open.has(key)) open.set(key, { from: directive.line, directive });
            }
        } else if (directive.ruleIds.length === 0) {
            // Deleting the current entry while iterating a Map is safe.
            for (const key of open.keys()) close(key, directive.line);
        } else {
            for (const key of keys) close(key, directive.line);
        }
    }
    for (const key of open.keys()) close(key, Number.POSITIVE_INFINITY);
    return ranges;
}

export interface SuppressionOptions {
    /** The file's path relative to the working directory, with `/` separators. */
    readonly path: string;
    readonly format: FileFormat;
    /** Top-level rule settings from the config. */
    readonly settings: ReadonlyMap<string, Setting>;
    readonly overrides: readonly Override[];
    /** Every rule id arlint knows, to report unknown ones in comments. */
    readonly ruleIds: ReadonlySet<string>;
}

export interface Suppressor {
    /** For the engine: the finding with its configured severity, or undefined when suppressed. */
    readonly filter: (finding: Finding, source: string) => Finding | undefined;
    /**
     * Applies the suppressions to every finding of `source`, counts the ones suppressed, and
     * adds a warning for each `arlint-disable` comment that suppressed nothing or names an
     * unknown rule.
     */
    readonly apply: (
        findings: readonly Finding[],
        source: string
    ) => { findings: Finding[]; suppressed: number };
}

/**
 * Suppressions for one file: `overrides` from the config, matched by file and key path, and
 * in Markdown the comments `<!-- arlint-disable-next-line [rules] -->`,
 * `<!-- arlint-disable [rules] -->` and `<!-- arlint-enable [rules] -->`. They run after the
 * rules, so rules never need to know about them.
 */
export function createSuppressor(options: SuppressionOptions): Suppressor {
    const overrides = options.overrides.filter(
        (override) => !override.files || override.files.some((glob) => glob.test(options.path))
    );
    let cache: { source: string; directives: Directive[]; ranges: DisabledRange[] } | undefined;
    const parse = (source: string): { directives: Directive[]; ranges: DisabledRange[] } => {
        if (cache?.source !== source) {
            const directives = options.format === 'markdown' ? directivesOf(source) : [];
            cache = { source, directives, ranges: disabledRanges(directives) };
        }
        return cache;
    };

    /** The finding to keep, or why it is dropped: `suppressed`, or off in the config. */
    const decide = (
        finding: Finding,
        source: string
    ): { finding: Finding } | { suppressed: boolean; range?: DisabledRange } => {
        let setting = options.settings.get(finding.ruleId);
        let overridden = false;
        const key = finding.path === undefined ? undefined : normalizeKeyPath(finding.path);
        for (const override of overrides) {
            const value = override.rules[finding.ruleId];
            if (value === undefined) continue;
            if (override.keys && (key === undefined || !override.keys.some((k) => k.test(key)))) {
                continue;
            }
            setting = value;
            overridden = true;
        }
        if (setting === 'off') return { suppressed: overridden };
        const range = parse(source).ranges.find(
            (candidate) =>
                (candidate.ruleId === undefined || candidate.ruleId === finding.ruleId) &&
                finding.line >= candidate.from &&
                finding.line <= candidate.to
        );
        if (range) return { suppressed: true, range };
        return {
            finding:
                setting === undefined || setting === finding.severity
                    ? finding
                    : { ...finding, severity: setting },
        };
    };

    return {
        filter: (finding, source) => {
            const decision = decide(finding, source);
            return 'finding' in decision ? decision.finding : undefined;
        },
        apply: (findings, source) => {
            const { directives } = parse(source);
            for (const directive of directives) directive.used = false;
            const kept: Finding[] = [];
            let suppressed = 0;
            for (const finding of findings) {
                const decision = decide(finding, source);
                if ('finding' in decision) {
                    kept.push(decision.finding);
                } else if (decision.suppressed) {
                    suppressed++;
                    if (decision.range) decision.range.directive.used = true;
                }
            }
            const locate = createLocator(source);
            for (const directive of directives) {
                if (directive.kind === 'enable') continue;
                const unknown = directive.ruleIds.filter((id) => !options.ruleIds.has(id));
                const message =
                    unknown.length > 0
                        ? `Unknown rule ${unknown.map((id) => `"${id}"`).join(', ')} in this arlint-${directive.kind} comment.`
                        : directive.used
                          ? undefined
                          : `This arlint-${directive.kind} comment suppresses nothing; remove it.`;
                if (message === undefined) continue;
                const { line, column } = locate(directive.start);
                const { line: endLine, column: endColumn } = locate(directive.end);
                kept.push({
                    ruleId: UNUSED_DISABLE,
                    severity: 'warning',
                    message,
                    start: directive.start,
                    end: directive.end,
                    line,
                    column,
                    endLine,
                    endColumn,
                });
            }
            kept.sort((a, b) => a.start - b.start || a.end - b.end);
            return { findings: kept, suppressed };
        },
    };
}
