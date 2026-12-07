/**
 * How pull request titles name their stack (stacked PRs D4): while `enabled`, a title splits at the earliest of the
 * `separators` into the stack's part and its own ("Offline queue — Store edits locally"). The user's setting, global
 * or a tracked repository's own.
 */
export interface StackTitleConvention {
    readonly enabled: boolean;
    /** Matched literally and case-sensitively, spaces included: `' - '` splits "Queue - Replay", not "Pre-commit". */
    readonly separators: readonly string[];
}

/** The convention while the user has not chosen one: an em dash `—` or an en dash `–`, a plain hyphen never. */
export const DEFAULT_STACK_TITLE_CONVENTION: StackTitleConvention = { enabled: true, separators: ['—', '–'] };
