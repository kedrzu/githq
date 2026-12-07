/**
 * Why a separator cannot join a stack title convention's list:
 *
 * - `empty`: nothing, or only spaces;
 * - `tooLong`: over 10 characters;
 * - `lineBreak`: a title has none, so it would never split;
 * - `duplicate`: the list holds it already;
 * - `tooMany`: the list holds 8 already.
 */
export type StackSeparatorError = 'empty' | 'tooLong' | 'lineBreak' | 'duplicate' | 'tooMany';

/** The most characters a separator holds. */
export const STACK_SEPARATOR_MAX_LENGTH = 10;

/** The most separators a convention holds. */
export const STACK_SEPARATORS_MAX = 8;

/**
 * Why `value` cannot join the separators `existing`, `null` when it can. Spaces around it are part of it and kept:
 * `' - '` is a separator of its own.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function validateStackSeparator(value: string, existing: readonly string[]): StackSeparatorError | null {
    if (value.trim() === '') {
        return 'empty';
    }

    if (/[\n\r\p{Zl}\p{Zp}]/u.test(value)) {
        return 'lineBreak';
    }

    if (value.length > STACK_SEPARATOR_MAX_LENGTH) {
        return 'tooLong';
    }

    if (existing.includes(value)) {
        return 'duplicate';
    }

    return existing.length >= STACK_SEPARATORS_MAX ? 'tooMany' : null;
}
