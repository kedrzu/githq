<!-- `/auth/organization-app`, open to everyone, on the web and the desktop: signing in through the user's organization's own OAuth App (`OrganizationAppScreen`) with the device sign-in (`DeviceSignIn`). `?client_id=` (a remembered app's link on the Sign in page) asks for a code at once, steps 1 and 2 folded (G22); `?failed=organizationAppRejected` (a session GitHub stopped accepting) says so with the last app's client ID filled in (G30). Once signed in here it goes on as the githq-app sign-in does — through home, to the first-sign-in choice (G2) or `next`; opened signed in, it says through which app (G31). Leaving the page abandons the attempt under way. -->
<script lang="ts" setup>
import { isOAuthAppClientId } from '@githq/github/oauth.js';
import { useLogger } from '@nzyme/vue-ioc/useLogger.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { LocationQueryRaw } from 'vue-router';
import { useRoute, useRouter } from 'vue-router';

import { Browser } from '@/services/Browser.js';

import { AuthStore } from './AuthStore.js';
import { DeviceSignIn } from './DeviceSignIn.js';
import { OrganizationApps } from './OrganizationApps.js';
import OrganizationAppScreen from './OrganizationAppScreen.vue';
import type { OrganizationAppSession } from './OrganizationAppScreen.vue';
import { HOME_PATH, SIGN_IN_PATH, readSignInFailure, readSignInReturnPath } from './routeAccess.js';

/**
 * The origin the desktop app's organization apps name as their Homepage and callback URLs: githq.dev's, since its
 * window's own origin is not a web address.
 */
const DESKTOP_APP_ORIGIN = 'https://githq.dev';

const auth = useService(AuthStore);
const signIn = useService(DeviceSignIn);
const organizationApps = useService(OrganizationApps);
const browser = useService(Browser);
const logger = useLogger();
const route = useRoute();
const router = useRouter();

// Where to go once signed in (`next`, GitHub's `return_to`), kept on every way out of the page.
const returnQuery = readReturnQuery();
const rejected = readSignInFailure(route.query.failed) === 'organizationAppRejected';
const requestedClientId = readQueryValue(route.query.client_id);
// A remembered app's link starts with its client ID; after a rejection, the app signed in through last.
const initialApp = getInitialApp();
// Signed in through this page, rather than opened signed in: it moves on instead of showing G31.
const signedInHere = ref(false);

const desktop = __DESKTOP__;
const origin = desktop ? DESKTOP_APP_ORIGIN : browser.origin;
const otherWaysLink = { path: desktop ? HOME_PATH : SIGN_IN_PATH, query: returnQuery };
const appLink = readSignInReturnPath(route.query) ?? HOME_PATH;

const session = computed((): OrganizationAppSession | null =>
  auth.signedIn && auth.viewer && !signedInHere.value
    ? { login: auth.viewer.login, avatarUrl: auth.viewer.avatarUrl, clientId: auth.clientId }
    : null,
);

watch(
  () => auth.signedIn,
  async signedIn => {
    if (signedIn && signedInHere.value) {
      // Home goes on as after any sign-in: to choosing what to track (G2), or to `next`.
      await router.replace({ path: HOME_PATH, query: returnQuery });
    }
  },
);

onMounted(() => {
  // The page explains the rejection itself, and the guard must not keep sending the user back here.
  if (rejected && auth.failure === 'organizationAppRejected') {
    auth.dismissFailure();
  }

  if (signIn.state.kind !== 'idle') {
    signIn.cancel();
  }

  if (!auth.signedIn && requestedClientId !== null && isOAuthAppClientId(requestedClientId)) {
    void start(requestedClientId, initialApp.organization);
  }
});
onBeforeUnmount(() => signIn.cancel());

function start(clientId: string, organization: string | null) {
  signedInHere.value = true;
  return signIn.start(clientId, { organization });
}

async function openGitHub() {
  if (signIn.state.kind !== 'waiting') {
    return;
  }

  const { userCode, verificationUri } = signIn.state.code;
  // Copied before the browser takes the focus away from the page, which the clipboard needs.
  await copy(userCode);
  browser.openInNewTab(verificationUri);
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    logger.warn('Could not copy to the clipboard', { error });
  }
}

function getInitialApp() {
  if (requestedClientId !== null) {
    const remembered = organizationApps.apps.find(app => app.clientId === requestedClientId);
    return { clientId: requestedClientId, organization: remembered?.organization ?? null };
  }

  const last = rejected ? organizationApps.apps[0] : undefined;
  return { clientId: last?.clientId ?? null, organization: last?.organization ?? null };
}

function readReturnQuery() {
  const query: LocationQueryRaw = {};
  for (const key of ['next', 'return_to']) {
    const value = route.query[key];
    if (value !== undefined) {
      query[key] = value;
    }
  }

  return query;
}

function readQueryValue(value: (typeof route.query)[string] | undefined) {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === 'string' && first !== '' ? first : null;
}
</script>

<template>
  <OrganizationAppScreen
    :state="signIn.state"
    :desktop="desktop"
    :origin="origin"
    :client-id="initialApp.clientId"
    :organization="initialApp.organization"
    :rejected="rejected"
    :session="session"
    :other-ways-link="otherWaysLink"
    :app-link="appLink"
    @start="start"
    @open="openGitHub()"
    @cancel="signIn.cancel()"
    @copy="copy"
    @open-url="browser.openInNewTab($event)"
  />
</template>
