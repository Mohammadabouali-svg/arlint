export { VERSION } from './version.ts';
export { hasArabic } from './core/arabic.ts';
export { fixText, lint } from './core/engine.ts';
export type { FindingFilter, FixOptions, FixTextResult, LintOptions } from './core/engine.ts';
export { applyEdits } from './core/fix.ts';
export type { FixResult } from './core/fix.ts';
export { createLocator } from './core/position.ts';
export type { Position } from './core/position.ts';
export { findPlaceholders } from './core/placeholders.ts';
export type { Placeholder } from './core/placeholders.ts';
export { protectedMask } from './core/protected.ts';
export { JsonSyntaxError, encodeJsonString, jsonSegments, jsonValues } from './formats/json.ts';
export type { JsonSegment } from './formats/json.ts';
export { markdownSegments } from './formats/markdown.ts';
export {
    allRules,
    extraKeys,
    getRule,
    latinPunctuationInArabic,
    lookalikeLetters,
    missingKeys,
    mixedDigits,
    placeholderDrift,
    pluralForms,
    presentationForms,
    punctuationSpacing,
    repeatedSpaces,
    strayControls,
    strayTatweel,
    unisolatedLtr,
    untranslated,
} from './rules/index.ts';
export type {
    DecodedText,
    FileContext,
    FileReport,
    Finding,
    Rule,
    RuleContext,
    RuleReport,
    Segment,
    Severity,
    TextRange,
    TextEdit,
} from './core/types.ts';
