import { omitProps } from '@nzyme/utils/omitProps.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { useRoute, useRouter } from 'vue-router';

import { AuthStore } from './AuthStore.js';

/**
 * The sign-in banner's dismiss (the web's Sign in page, the phone app's sign-in): forgets the store's failure and drops
 * `failed` from the address, so neither shows the banner again.
 */
export function useDismissSignInFailure(): () => Promise<void> {
    const auth = useService(AuthStore);
    const route = useRoute();
    const router = useRouter();

    return dismissFailure;

    async function dismissFailure() {
        auth.dismissFailure();
        await router.replace({ query: omitProps(route.query, ['failed']) });
    }
}
