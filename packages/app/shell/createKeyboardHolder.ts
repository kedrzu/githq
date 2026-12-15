/** What {@link createKeyboardHolder} gives `PhoneLayout`. */
export interface KeyboardHolder {
    /** The field holding the keyboard (`AppShell`'s, unseen) as it comes into the page; `null` as it leaves. */
    readonly setKeyboardHolder: (element: HTMLElement | null) => void;
    /**
     * In a tap that opens a field only after a render (the command menu, mobile D54): focuses the holder at once, which
     * raises the on-screen keyboard — iOS raises it only for a focus the tap itself runs — and the keyboard stays up as
     * the focus moves on to the field. Nothing off the phone layout.
     */
    readonly holdKeyboard: () => void;
}

/**
 * The phone's keyboard holder, for `PhoneLayout` (and its fixed stand-in in stories). It takes the focus only from
 * `holdKeyboard`: a dialog it opened gives the focus back to it as it closes (reka's return to the trigger), which would
 * keep the keyboard up with nothing to type into, so it passes that focus on at once to what had it before the hold,
 * still in the page — which may bring the keyboard back for a field, as it was — or lets go of it when nothing did.
 *
 * @__NO_SIDE_EFFECTS__
 */
export function createKeyboardHolder(isActive: () => boolean): KeyboardHolder {
    let holder: HTMLElement | null = null;
    /** Between `holdKeyboard` and the holder losing the focus to the field it was held for. */
    let holding = false;
    /** What had the focus as `holdKeyboard` took it, for the focus coming back to the holder to return to. */
    let focusedBefore: HTMLElement | null = null;

    return { setKeyboardHolder, holdKeyboard };

    function setKeyboardHolder(element: HTMLElement | null) {
        holder?.removeEventListener('focus', returnFocusUnlessHolding);
        holder?.removeEventListener('blur', endHolding);
        holder = element;
        element?.addEventListener('focus', returnFocusUnlessHolding);
        element?.addEventListener('blur', endHolding);
    }

    function holdKeyboard() {
        if (!isActive() || !holder) {
            return;
        }

        const active = document.activeElement;
        focusedBefore = active instanceof HTMLElement && active !== holder && active !== document.body ? active : null;
        holding = true;
        holder.focus({ preventScroll: true });
    }

    function returnFocusUnlessHolding(event: FocusEvent) {
        if (holding || !(event.target instanceof HTMLElement)) {
            return;
        }

        const returnTo = focusedBefore;
        focusedBefore = null;
        if (returnTo?.isConnected) {
            returnTo.focus({ preventScroll: true });
        } else {
            event.target.blur();
        }
    }

    function endHolding() {
        holding = false;
    }
}
