<!-- The landing page (`LandingScreen`) at `/` for a signed-out visitor: every "Sign in" opens the Sign in page (`/login`), keeping where the sign-in is heading (`next`, GitHub's `return_to`). The server renders it too (prerendered `/`, `_landing.html`), with the title, description, canonical address and share tags of githq.dev: nothing here touches the session, and the links carry the address's query only once mounted, so hydration matches the server's HTML. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useHead, useSeoMeta } from 'nuxt/app';
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';

import { SIGN_IN_PATH, pickSignInReturnQuery } from '@/auth/routeAccess.js';

import * as l from './LandingPage.loc.js';
import LandingScreen from './LandingScreen.vue';
import { useDesktopSystem } from './useDesktopSystem.js';

// What search engines and link previews read from the prerendered page; the address is the production one.
const SITE_URL = 'https://githq.dev/';
const SHARE_IMAGE_URL = 'https://githq.dev/og.png';

const route = useRoute();
const t = useTranslate();
const system = useDesktopSystem();

useSeoMeta({
  title: () => t(l.title),
  description: () => t(l.description),
  ogTitle: () => t(l.title),
  ogDescription: () => t(l.description),
  ogImage: SHARE_IMAGE_URL,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogUrl: SITE_URL,
  ogType: 'website',
  twitterCard: 'summary_large_image',
  twitterTitle: () => t(l.title),
  twitterDescription: () => t(l.description),
  twitterImage: SHARE_IMAGE_URL,
});
useHead({ link: [{ rel: 'canonical', href: SITE_URL }] });

const mounted = ref(false);
// The prerendered page has no query: the links take the visitor's once mounted.
const signInLink = computed(() =>
  mounted.value ? { path: SIGN_IN_PATH, query: pickSignInReturnQuery(route.query) } : SIGN_IN_PATH,
);

onMounted(() => {
  mounted.value = true;
});
</script>

<template>
  <LandingScreen
    :system="system"
    :sign-in-link="signInLink"
  />
</template>
