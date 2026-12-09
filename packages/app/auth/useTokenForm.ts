import { useForm } from '@nzyme/vue-forms/useForm.js';
import { useFormFields } from '@nzyme/vue-forms/useFormFields.js';
import type { FormField, FormModel } from '@nzyme/vue-forms/types.js';
import { requiredValidator } from '@nzyme/vue-forms/validators/requiredValidator.js';
import { reactive } from '@nzyme/vue-utils/reactivity/reactive.js';
import { useEmitAsync } from '@nzyme/vue-utils/useEmitAsync.js';
import { ref } from 'vue';

/** The value of {@link useTokenForm}'s form. */
export interface TokenFormValue {
    token: string;
}

/**
 * Why the last token submitted did not sign in: `refused`, GitHub refused it; `unchecked`, GitHub could not be asked
 * about it (no network, a timeout, its 5xx), so the token may be fine.
 */
export type TokenFormFailure = 'refused' | 'unchecked';

/**
 * What a `signIn` listener of {@link useTokenForm} rejects with when GitHub could not be asked about the token; any
 * other rejection means GitHub refused it.
 */
export class TokenUncheckedError extends Error {}

/** A form signing in with a pasted GitHub token. */
export interface TokenFormViewModel {
    readonly form: FormModel<TokenFormValue>;
    /** The token's field, required. */
    readonly token: FormField<string>;
    /** Why the last submit did not sign in. Writable: a form may clear it before the next submit (on an edit). */
    failure: TokenFormFailure | null;
    /** `Form`'s `@submit`: validates, then emits `signIn` with the trimmed token and waits for it. */
    readonly submit: () => Promise<void>;
}

/**
 * The core of a form signing in with a pasted token (the dev-only form, the phone app's token sign-in): its required
 * field, and a submit emitting `signIn` — which the calling component declares — with the trimmed token. The form stays
 * busy while the listener's promise runs; a rejection marks the token refused, or unchecked when it is a
 * {@link TokenUncheckedError}.
 */
export function useTokenForm(): TokenFormViewModel {
    const emitAsync = useEmitAsync<{ signIn: [token: string] }>();

    const form = useForm<TokenFormValue>({ token: '' });
    const fields = useFormFields(form, {
        token: [requiredValidator()],
    });
    const failure = ref<TokenFormFailure | null>(null);

    return reactive<TokenFormViewModel>({
        form,
        token: fields.token,
        failure,
        submit,
    });

    async function submit() {
        if (!(await form.validate())) {
            return;
        }

        failure.value = null;
        try {
            await emitAsync('signIn', form.value.token.trim());
        } catch (error) {
            failure.value = error instanceof TokenUncheckedError ? 'unchecked' : 'refused';
        }
    }
}
