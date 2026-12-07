/** The two parts of a "Stack — Part" title (D4). */
export interface StackTitleParts {
    /** Before the separator: the stack's name. */
    readonly stack: string;
    /** After it: what the pull request shows inside its stack. */
    readonly own: string;
}

/**
 * Splits a pull request title at the earliest of `separators` into the stack's part and the pull request's own (D4),
 * both trimmed. Where two separators start at the same place the longer one is taken, whole. `null` when none occurs or
 * either part is empty.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function splitStackTitle(title: string, separators: readonly string[]): StackTitleParts | null {
    let index = -1;
    let length = 0;
    for (const separator of separators) {
        const found = title.indexOf(separator);
        if (found >= 0 && (index < 0 || found < index || (found === index && separator.length > length))) {
            index = found;
            length = separator.length;
        }
    }

    if (index < 0) {
        return null;
    }

    const stack = title.slice(0, index).trim();
    const own = title.slice(index + length).trim();
    return stack && own ? { stack, own } : null;
}
