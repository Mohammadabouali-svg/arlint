/** How serious a finding is. Errors fail the CLI; warnings don't. */
export type Severity = 'error' | 'warning';

/** A replacement of `source.slice(start, end)` with `text`. Offsets are UTF-16 indexes. */
export interface TextEdit {
    readonly start: number;
    readonly end: number;
    readonly text: string;
}

/** A part of the source that rules look at, such as one JSON string value or one Markdown line. */
export interface Segment {
    readonly start: number;
    readonly end: number;
}

/** What a rule reports. Offsets are relative to the segment text the rule was given. */
export interface RuleReport {
    readonly start: number;
    readonly end: number;
    readonly message: string;
    /** A safe, meaning-preserving fix. Omit it when the change needs judgment. */
    readonly fix?: TextEdit;
}

/** What a rule sees: the text of one segment that contains Arabic script. */
export interface RuleContext {
    readonly text: string;
}

export interface Rule {
    /** Stable id, such as `punct/latin-in-arabic`. */
    readonly id: string;
    readonly description: string;
    readonly severity: Severity;
    /** Whether the rule can attach fixes to its reports. */
    readonly fixable: boolean;
    check(context: RuleContext): readonly RuleReport[];
}

/** A rule report placed in the whole source, with 1-based line and column. */
export interface Finding {
    readonly ruleId: string;
    readonly severity: Severity;
    readonly message: string;
    readonly start: number;
    readonly end: number;
    readonly line: number;
    readonly column: number;
    readonly fix?: TextEdit;
}
