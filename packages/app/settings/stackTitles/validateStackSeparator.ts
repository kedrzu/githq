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

const MAX_LENGTH = 10;
const MAX_SEPARATORS = 8;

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

    if (value.length > MAX_LENGTH) {
        return 'tooLong';
    }

    if (existing.includes(value)) {
        return 'duplicate';
    }

    return existing.length >= MAX_SEPARATORS ? 'tooMany' : null;
}
