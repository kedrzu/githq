<!-- `/auth/desktop` on the web (`DesktopSignInDoneScreen`), where the desktop app's sign-in sends the system browser once GitHub came back to it, with how it went in `result` (`received`, `denied`; anything else reads as `failed`). Open to everyone, signed in or not, and it changes nothing of this browser's session. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useSeoMeta } from 'nuxt/app';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import * as l from './DesktopSignInDonePage.loc.js';
import DesktopSignInDoneScreen from './DesktopSignInDoneScreen.vue';
import type { DesktopSignInResult } from './DesktopSignInDoneScreen.vue';

const route = useRoute();
const t = useTranslate();

const result = computed((): DesktopSignInResult => {
  const value = route.query.result;
  switch (value) {
    case 'received':
    case 'denied':
      return value;
    default:
      return 'failed';
  }
});

useSeoMeta({ title: () => t(l.title) });
</script>

<template>
  <DesktopSignInDoneScreen :result="result" />
</template>
