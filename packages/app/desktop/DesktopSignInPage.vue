<!-- The desktop app's home signed out, which `home/HomePage.vue` picks in the desktop build only: the sign-in in the system browser through githq's own app (`BrowserSignIn`) on its screen, with the organization apps remembered on this computer (`OrganizationApps`), each leading to the organization-app page. Leaving the page abandons the attempt under way and closes its port. Signed in, the session plugin (`plugins/sessionPlugin.client.ts`) opens home again, which goes on to `next`. -->
<script lang="ts" setup>
import { useService } from '@nzyme/vue-ioc/useService.js';
import { onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';

import { OrganizationApps } from '@/auth/OrganizationApps.js';
import { pickSignInReturnQuery } from '@/auth/routeAccess.js';
import { TokenVault } from '@/auth/TokenVault.js';

import { BrowserSignIn } from './BrowserSignIn.js';
import DesktopSignIn from './DesktopSignIn.vue';

defineProps<{
  /** Signed out because GitHub stopped accepting the kept token. */
  signedOut: boolean;
}>();

const signIn = useService(BrowserSignIn);
const vault = useService(TokenVault);
const organizationApps = useService(OrganizationApps);
const route = useRoute();

onBeforeUnmount(() => signIn.cancel());
</script>

<template>
  <DesktopSignIn
    :state="signIn.state"
    :persistent="vault.persistent"
    :signed-out="signedOut"
    :apps="organizationApps.apps"
    :return-query="pickSignInReturnQuery(route.query)"
    @forget="organizationApps.forget($event)"
    @start="signIn.start()"
    @reopen="signIn.reopen()"
    @cancel="signIn.cancel()"
  />
</template>
