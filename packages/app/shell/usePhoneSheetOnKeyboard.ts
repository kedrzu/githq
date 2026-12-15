import { makeRef } from '@nzyme/vue-utils/reactivity/makeRef.js';
import { reactive } from '@nzyme/vue-utils/reactivity/reactive.js';
import { computed } from 'vue';
import type { MaybeRefOrGetter } from 'vue';

import { useVisualViewport } from './useVisualViewport.js';

export interface UsePhoneSheetOnKeyboardOptions {
    /** Whether it sits on the keyboard at all (a dialog only as a sheet from below); by default it does. */
    active?: MaybeRefOrGetter<boolean>;
}

/** How a phone's panel along the window's bottom sits on the on-screen keyboard. */
export interface PhoneSheetOnKeyboardViewModel {
    /**
     * Its inline style: its bottom on the keyboard's top, and `--phone-keyboard-room`, what the keyboard leaves of the
     * window's height, which the `phone-sheet-on-keyboard` mixin caps it by. `undefined` while inactive.
     */
    readonly style: Record<string, string> | undefined;
    /** The keyboard is up under it: it covers the home indicator, so the panel drops the room it keeps for it. */
    readonly keyboard: boolean;
}

/**
 * A phone's panel fixed along the window's bottom (a sheet from below, what is docked above the keyboard) sitting on
 * the on-screen keyboard while it is up: the keyboard shrinks only the visual viewport (`useVisualViewport`), and the
 * layout viewport, which `position: fixed` follows, stays the window's, so CSS alone can't follow it in Safari. Pairs
 * with the `phone-sheet-on-keyboard` mixin, which caps the height and keeps the home indicator's room.
 * @util
 */
export function usePhoneSheetOnKeyboard(options: UsePhoneSheetOnKeyboardOptions = {}): PhoneSheetOnKeyboardViewModel {
    const viewport = useVisualViewport();
    const active = makeRef(options.active ?? true);

    const style = computed(() =>
        active.value
            ? { bottom: `${viewport.bottomInset}px`, '--phone-keyboard-room': `${viewport.height}px` }
            : undefined,
    );
    const keyboard = computed(() => active.value && viewport.bottomInset > 0);

    return reactive<PhoneSheetOnKeyboardViewModel>({ style, keyboard });
}
