/**
 * A stack title separator as Settings shows it, each space as a `·`: `' - '` reads `·-·`, so a space that counts can be
 * seen.
 *
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function formatStackSeparator(separator: string) {
    return separator.replaceAll(' ', '·');
}
