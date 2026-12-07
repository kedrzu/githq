<!-- The phone app's home signed out, which `home/HomePage.vue` picks in the mobile build only: its sign-in (IP1) with the organization apps remembered on this iPhone (`OrganizationApps`), each leading to the organization-app page, and the reason the last sign-in failed (`failed`) in the banner at the top. Signed in, the session plugin (`plugins/sessionPlugin.client.ts`) opens home again, which goes on to `next`. -->
<script lang="ts" setup>
import { omitProps } from '@nzyme/utils/omitProps.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { useRoute, useRouter } from 'vue-router';

import { AuthStore } from '@/auth/AuthStore.js';
import { OrganizationApps } from '@/auth/OrganizationApps.js';
import { pickSignInReturnQuery, readSignInFailure } from '@/auth/routeAccess.js';

import MobileSignIn from './MobileSignIn.vue';

const auth = useService(AuthStore);
const organizationApps = useService(OrganizationApps);
const route = useRoute();
const router = useRouter();

function signIn() {
  // TODO(#420): the sign-in through iOS's sign-in sheet (mobile D8, IP2–IP6) starts here.
}

async function dismissFailure() {
  auth.dismissFailure();
  await router.replace({ query: omitProps(route.query, ['failed']) });
}
</script>

<template>
  <MobileSignIn
    :apps="organizationApps.apps"
    :return-query="pickSignInReturnQuery(route.query)"
    :failure="readSignInFailure(route.query.failed)"
    @sign-in="signIn"
    @forget="organizationApps.forget($event)"
    @dismiss="dismissFailure"
  />
</template>
