/** How serious a finding is. Errors fail the CLI; warnings don't. */
export type Severity = 'error' | 'warning';

/** A replacement of `source.slice(start, end)` with `text`. Offsets are UTF-16 indexes. */
export interface TextEdit {
    readonly start: number;
    readonly end: number;
    readonly text: string;
}

/**
 * Text that differs from its source because the source escapes it, such as the JSON string
 * `"م
"`. Rules see `text`; findings and fixes are mapped back through `offsets`.
 */
export interface DecodedText {
    readonly text: string;
    /** The source offset of each UTF-16 index of `text`, plus one entry for its end. */
    readonly offsets: readonly number[];
    /** Escapes fix text for the source, such as quotes and backslashes in a JSON string. */
    readonly encode: (text: string) => string;
}

/** A range of a segment's text, from `start` up to but not including `end`. */
export interface TextRange {
    readonly start: number;
    readonly end: number;
}

/** A part of the source that rules look at, such as one JSON string value or one Markdown line. */
export interface Segment {
    readonly start: number;
    readonly end: number;
    /** Where the text lives, such as the key path `home.title` of a JSON string. */
    readonly path?: string;
    /** Set when the source escapes the text; otherwise rules see `source.slice(start, end)`. */
    readonly decoded?: DecodedText;
    /**
     * Ranges of the segment text that are syntax of the file format, such as Markdown list
     * markers, reference labels or table pipes. Rules leave them alone, as they do code.
     */
    readonly syntax?: readonly TextRange[];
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
    /** The segment's key path, such as `home.title`. */
    readonly path?: string;
    /** Format syntax in `text` that rules must not change; pass it to `protectedMask`. */
    readonly syntax?: readonly TextRange[];
    /** The source-language text for the same key path, such as its English text. */
    readonly source?: string;
    /** Every key path in the file being linted. */
    readonly keys: ReadonlySet<string>;
    /** Every key path in the source-language file; empty without one. */
    readonly sourceKeys: ReadonlySet<string>;
}

/** What a file rule sees: the keys of a whole file and of its source-language file. */
export interface FileContext {
    /** Every key path with a string in the file being linted. */
    readonly keys: ReadonlySet<string>;
    /** Every key path with a string in the source-language file. */
    readonly sourceKeys: ReadonlySet<string>;
    /**
     * Where the value of each key path starts and ends in the file, objects and arrays
     * included, such as `settings` for `{"settings": {}}`. `''` is the top-level value.
     */
    readonly values: ReadonlyMap<string, TextRange>;
}

/** What a file rule reports. Offsets are in the whole file. */
export interface FileReport {
    readonly start: number;
    readonly end: number;
    readonly message: string;
    /** The key path the report is about, such as a missing key. */
    readonly path?: string;
}

export interface Rule {
    /** Stable id, such as `punct/latin-in-arabic`. */
    readonly id: string;
    readonly description: string;
    readonly severity: Severity;
    /** Whether the rule can attach fixes to its reports. */
    readonly fixable: boolean;
    /**
     * Which segments the rule sees. `arabic` (the default): segments that contain Arabic
     * script. `translation`: every segment that has a source-language text, Arabic or not.
     */
    readonly scope?: 'arabic' | 'translation';
    check(context: RuleContext): readonly RuleReport[];
    /**
     * Checks a whole file at once, such as which keys it lacks. Runs once per file, after
     * `check`, and only for files with a source-language file. File reports have no fixes.
     */
    checkFile?(context: FileContext): readonly FileReport[];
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
    /** 1-based line and column just after the last character of the finding. */
    readonly endLine: number;
    readonly endColumn: number;
    /** The segment's path, such as the JSON key path `home.title`. */
    readonly path?: string;
    readonly fix?: TextEdit;
}
