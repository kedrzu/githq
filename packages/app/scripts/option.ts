/**
 * The value after a CLI flag (`--notes <file>`), `undefined` where the flag is missing.
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function option(args: string[], name: string): string | undefined {
    const index = args.indexOf(name);
    return index === -1 ? undefined : args[index + 1];
}
