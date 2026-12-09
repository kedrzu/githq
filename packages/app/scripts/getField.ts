/**
 * A field of a parsed JSON value, `undefined` where there is none.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function getField(value: unknown, key: string): unknown {
    return typeof value === 'object' && value !== null && key in value
        ? Object.entries(value).find(([name]) => name === key)?.[1]
        : undefined;
}
