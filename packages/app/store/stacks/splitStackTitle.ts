/** The two parts of a "Stack — Part" title (D4). */
export interface StackTitleParts {
    /** Before the dash: the stack's name. */
    readonly stack: string;
    /** After it: what the pull request shows inside its stack. */
    readonly own: string;
}

/**
 * Splits a pull request title at its first em dash `—` or en dash `–` into the stack's part and the pull request's
 * own (D4), spaces around the dash optional, both trimmed. `null` when there is no such dash or either part is empty;
 * a plain hyphen never splits.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function splitStackTitle(title: string): StackTitleParts | null {
    const index = title.search(/[—–]/);
    if (index < 0) {
        return null;
    }

    const stack = title.slice(0, index).trim();
    const own = title.slice(index + 1).trim();
    return stack && own ? { stack, own } : null;
}
