/** A run of a stack's places shown in the review's header, the rest behind a chevron at each edge. */
export interface StackWindow {
    /** The first place shown, from 0. */
    readonly start: number;
    /** Past the last place shown: the places shown are `start` to `end - 1`. */
    readonly end: number;
    /** Places before the window are hidden. */
    readonly before: boolean;
    /** Places after the window are hidden. */
    readonly after: boolean;
}

/**
 * The windows the review's header tries over a stack of `count` places, the whole stack first, one place fewer each
 * step, down to the `current` one alone (code review, `Review / Stack place`): an odd window is centred on the current
 * place, an even one leans to the nearer end of the stack (the start on a tie), each kept within the stack.
 *
 * @util
 * @__NO_SIDE_EFFECTS__
 */
export function getStackWindows(count: number, current: number): StackWindow[] {
    const windows: StackWindow[] = [];
    // The extra place of an even window goes to the side with fewer places beyond the current one.
    const leansToStart = current <= count - 1 - current;
    for (let size = count; size >= 1; size--) {
        const half = Math.floor(size / 2);
        const centred = size % 2 === 1 || leansToStart ? current - half : current - half + 1;
        const start = Math.min(Math.max(centred, 0), count - size);
        const end = start + size;
        windows.push({ start, end, before: start > 0, after: end < count });
    }

    return windows;
}
