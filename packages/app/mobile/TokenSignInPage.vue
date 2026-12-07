<!-- `/auth/token` in the phone app only (`__MOBILE__`), for signed-out users (`meta.auth: 'signedOut'`): the sign-in with a pasted token (IP7, IP8, mobile D6) through `AuthStore.signInWithToken`, as the development sign-in (`auth/DevTokenForm.vue`) does, the token then kept by the native token vault like any other. Signed in, the session plugin (`plugins/sessionPlugin.client.ts`) opens the page again, and the guard sends the user on home and to `next`. Back returns to the sign-in, keeping where to go. -->
<script lang="ts" setup>
import { useService } from '@nzyme/vue-ioc/useService.js';
import { useRoute, useRouter } from 'vue-router';

import { AuthStore } from '@/auth/AuthStore.js';
import { HOME_PATH, pickSignInReturnQuery } from '@/auth/routeAccess.js';

import TokenSignIn from './TokenSignIn.vue';

const auth = useService(AuthStore);
const route = useRoute();
const router = useRouter();

async function signIn(token: string) {
  const result = await auth.signInWithToken(token);
  if (!result.ok) {
    // This screen says so itself: the sign-in it goes back to brings no banner of it.
    auth.dismissFailure();
    throw new Error(`Sign-in with a token failed: ${result.failure}`);
  }
}

// Back through the history when the sign-in is right behind, so going forward again is possible; otherwise to it.
function back() {
  const behind = router.options.history.state.back;
  if (typeof behind === 'string' && router.resolve(behind).path === HOME_PATH) {
    router.back();
  } else {
    void router.replace({ path: HOME_PATH, query: pickSignInReturnQuery(route.query) });
  }
}
</script>

<template>
  <TokenSignIn
    @sign-in="signIn"
    @back="back"
  />
</template>
