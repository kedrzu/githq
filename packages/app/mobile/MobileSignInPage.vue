<!-- The phone app's home signed out, which `home/HomePage.vue` picks in the mobile build only: its sign-in (IP1) with the organization apps remembered on this iPhone (`OrganizationApps`), each leading to the organization-app page, Sign in with GitHub through iOS's sign-in sheet (`PhoneSignIn`, IP2–IP4), and in the banner at the top why the last sign-in failed (`failed`, or the sheet's attempt: IP5, IP6) or that the Keychain does not work. Signed in, the session plugin (`plugins/sessionPlugin.client.ts`) opens home again, which goes on to `next`. -->
<script lang="ts" setup>
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { computed, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';

import { OrganizationApps } from '@/auth/OrganizationApps.js';
import { pickSignInReturnQuery, readSignInFailure } from '@/auth/routeAccess.js';
import type { SignInBannerFailure } from '@/auth/SignInBannerFailure.js';
import { TokenVault } from '@/auth/TokenVault.js';
import { useDismissSignInFailure } from '@/auth/useDismissSignInFailure.js';

import MobileSignIn from './MobileSignIn.vue';
import type { PhoneSignInFailure } from './PhoneSignIn.js';
import { PhoneSignIn } from './PhoneSignIn.js';

const organizationApps = useService(OrganizationApps);
const phoneSignIn = useService(PhoneSignIn);
const vault = useService(TokenVault);
const route = useRoute();
const dismissFailure = useDismissSignInFailure();
// The Keychain's banner, once dismissed, stays away for the rest of the run: nothing would change it.
const keychainDismissed = ref(false);

const busy = computed(() => phoneSignIn.state.kind === 'exchanging');
const failure = computed<SignInBannerFailure | null>(() => {
  const state = phoneSignIn.state;
  if (state.kind === 'failed') {
    return readPhoneFailure(state.failure);
  }

  return readSignInFailure(route.query.failed) ?? (vault.persistent || keychainDismissed.value ? null : 'noKeychain');
});

// The sheet's failure is the app's, but it explains only the attempt made here: a sign-in another way, and the sign-in
// page shown again after a sign-out, must not bring it back.
onUnmounted(() => {
  phoneSignIn.dismiss();
});

function signIn() {
  // Whatever the banner said is over: a Cancel in iOS's alert or the sheet comes back to no banner.
  void dismissFailure();
  void phoneSignIn.start();
}

function dismiss() {
  phoneSignIn.dismiss();
  keychainDismissed.value = true;
  void dismissFailure();
}

function readPhoneFailure(phoneFailure: PhoneSignInFailure): SignInBannerFailure {
  switch (phoneFailure) {
    case 'denied':
      return 'cancelled';
    case 'offline':
    case 'missingScopes':
    case 'failed':
      return phoneFailure;
    default:
      return assertNever(phoneFailure, 'Unknown phone sign-in failure');
  }
}
</script>

<template>
  <MobileSignIn
    :apps="organizationApps.apps"
    :return-query="pickSignInReturnQuery(route.query)"
    :failure="failure"
    :busy="busy"
    @sign-in="signIn"
    @forget="organizationApps.forget($event)"
    @dismiss="dismiss"
  />
</template>
