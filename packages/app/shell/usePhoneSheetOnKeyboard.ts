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
     * Its inline style for the `phone-sheet-on-keyboard` mixin: `--phone-keyboard-inset`, how much of the window's bottom
     * the keyboard covers, and `--phone-keyboard-room`, what it leaves of the window's height. `undefined` while inactive.
     */
    readonly style: Record<string, string> | undefined;
}

/**
 * A phone's panel fixed along the window's bottom (a sheet from below, what is docked above the keyboard) sitting on
 * the on-screen keyboard while it is up: the keyboard shrinks only the visual viewport (`useVisualViewport`), and the
 * layout viewport, which `position: fixed` follows, stays the window's, so CSS alone can't follow it in Safari. Pairs
 * with the `phone-sheet-on-keyboard` mixin: the panel stays on the window's bottom and pads its content up by the
 * keyboard, so its own background runs on under the keyboard's rounded corners.
 * @util
 */
export function usePhoneSheetOnKeyboard(options: UsePhoneSheetOnKeyboardOptions = {}): PhoneSheetOnKeyboardViewModel {
    const viewport = useVisualViewport();
    const active = makeRef(options.active ?? true);

    const style = computed(() =>
        active.value
            ? {
                  '--phone-keyboard-inset': `${viewport.bottomInset}px`,
                  '--phone-keyboard-room': `${viewport.height}px`,
              }
            : undefined,
    );

    return reactive<PhoneSheetOnKeyboardViewModel>({ style });
}
