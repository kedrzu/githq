<!-- `/auth/token` in the phone app only (`__MOBILE__`), for signed-out users (`meta.auth: 'signedOut'`): the sign-in with a pasted token (IP7, IP8, mobile D6) through `AuthStore.signInWithToken` — a token GitHub refuses, or that is no token at all (not printable ASCII), told apart from GitHub out of reach (IP8, IP12) — as the development sign-in (`auth/DevTokenForm.vue`) does, the token then kept by the native token vault like any other. Signed in, the session plugin (`plugins/sessionPlugin.client.ts`) opens the page again, and the guard sends the user on home and to `next`. Back returns to the sign-in, keeping where to go. -->
<script lang="ts" setup>
import { useService } from '@nzyme/vue-ioc/useService.js';
import { useRoute, useRouter } from 'vue-router';

import { AuthStore } from '@/auth/AuthStore.js';
import { HOME_PATH, pickSignInReturnQuery } from '@/auth/routeAccess.js';
import { TokenUncheckedError } from '@/auth/useTokenForm.js';
import { goBack } from '@/utils/goBack.js';

import TokenSignIn from './TokenSignIn.vue';

// Space to tilde: the printable characters of ASCII.
const PRINTABLE_ASCII = /^[ -~]+$/;

const auth = useService(AuthStore);
const route = useRoute();
const router = useRouter();

async function signIn(token: string) {
  // A line break or a zero-width character pasted inside, or any letter beyond ASCII, makes no token GitHub could
  // accept, and the browser refuses to send most of them, which would read as GitHub out of reach (IP12): refused here
  // (IP8).
  if (!PRINTABLE_ASCII.test(token)) {
    throw new Error('Sign-in with a token failed: not printable ASCII');
  }

  const result = await auth.signInWithToken(token);
  if (!result.ok) {
    // This screen says so itself: the sign-in it goes back to brings no banner of it.
    auth.dismissFailure();
    // `failed`: GitHub never judged the token (no network, a timeout, its 5xx), which may well be fine (IP12).
    const message = `Sign-in with a token failed: ${result.failure}`;
    throw result.failure === 'failed' ? new TokenUncheckedError(message) : new Error(message);
  }
}

function back() {
  goBack(router, { path: HOME_PATH, query: pickSignInReturnQuery(route.query) });
}
</script>

<template>
  <TokenSignIn
    @sign-in="signIn"
    @back="back"
  />
</template>
