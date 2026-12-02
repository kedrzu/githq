<!-- `/login` on the web, for signed-out visitors only (`meta.auth: 'signedOut'`): the Sign in page (G32–G35) in the landing page's top bar — the sign-in's column (`SignInColumn`) with the organization apps remembered in this browser (`OrganizationApps`). "Sign in with GitHub" leaves for GitHub's consent screen and comes back to `/auth/callback`, then to `next` (or GitHub's `return_to`, see `readSignInReturnPath`); a remembered app's row and "Sign in with your organization's app" open the organization-app page, keeping where to go. After a failure (`failed`, see `readSignInFailure`) the notice under the top bar says what went wrong (G33). Under `nuxt dev` and in the local build also the sign-in with a pasted token. Once signed in — here, or in another tab — the session plugin (`plugins/sessionPlugin.client.ts`) opens the page again, and the guard sends the user on home. -->
<script lang="ts" setup>
import { omitProps } from '@nzyme/utils/omitProps.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { useSeoMeta } from 'nuxt/app';
import { computed, defineAsyncComponent } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import LandingNav from '@/landing/LandingNav.vue';

import { AuthStore } from './AuthStore.js';
import { OrganizationApps } from './OrganizationApps.js';
import {
  HOME_PATH,
  SIGN_IN_PATH,
  pickSignInReturnQuery,
  readSignInFailure,
  readSignInReturnPath,
} from './routeAccess.js';
import SignInBanner from './SignInBanner.vue';
import SignInColumn from './SignInColumn.vue';
import * as l from './SignInPage.loc.js';

// The development sign-in exists under `nuxt dev` and in the local build (`__LOCAL_BUILD__`) only. The
// production build replaces both with `false`, which drops this import and the form's whole chunk —
// `scripts/checkProductionBuild.ts` checks the built files for it after every production build.
const DevTokenForm =
  import.meta.dev || __LOCAL_BUILD__ ? defineAsyncComponent(() => import('./DevTokenForm.vue')) : null;

const auth = useService(AuthStore);
const organizationApps = useService(OrganizationApps);
const route = useRoute();
const router = useRouter();
const t = useTranslate();

const returnQuery = computed(() => pickSignInReturnQuery(route.query));
const failure = computed(() => readSignInFailure(route.query.failed));

useSeoMeta({ title: () => t(l.title) });

function signIn() {
  // Leaves for GitHub and comes back to `/auth/callback`, then to `next`.
  auth.startSignIn(readSignInReturnPath(route.query) ?? HOME_PATH);
}

// Signed in, the session plugin opens the page again, which the guard leaves for home and `next`.
async function signInWithToken(token: string) {
  const result = await auth.signInWithToken(token);
  if (!result.ok) {
    throw new Error(`Sign-in with a token failed: ${result.failure}`);
  }
}

async function dismissFailure() {
  auth.dismissFailure();
  await router.replace({ query: omitProps(route.query, ['failed']) });
}
</script>

<template>
  <div :class="css.signInPage">
    <LandingNav
      elsewhere
      :sign-in-link="{ path: SIGN_IN_PATH, query: returnQuery }"
    />
    <SignInBanner
      v-if="failure"
      :failure="failure"
      @try-again="signIn"
      @dismiss="dismissFailure"
    />

    <main :class="css.signInPage_main">
      <SignInColumn
        :apps="organizationApps.apps"
        :return-query="returnQuery"
        @sign-in="signIn"
        @forget="organizationApps.forget($event)"
      />
      <component
        :is="DevTokenForm"
        v-if="DevTokenForm"
        :class="css.signInPage_dev"
        @sign-in="signInWithToken"
      />
    </main>
  </div>
</template>

<style lang="scss" module="css">
.signInPage {
  // The landing top bar folds into its menu by this container's width, as on the landing page.
  container: landing / inline-size;
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background: $color-bg;
}

.signInPage_main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: $spacing-24;
  align-items: center;
  padding: 56px $spacing-24 88px;
}

.signInPage_dev {
  width: 440px;
  max-width: 100%;
}
</style>
