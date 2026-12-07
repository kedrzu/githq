<!-- The phone app's sign-in (IP1), its signed-out home: the sign-in's column (`auth/SignInColumn.vue`) headed by the wordmark, as there is no landing page in front — "Sign in with GitHub", the organization's own app and the apps remembered on this iPhone, what GitHub will ask for with the data staying on this iPhone — then, small and quiet, "Sign in with a token" (IP7, Apple's reviewers' way in, mobile D6). After a failure the web's notice banner (`auth/SignInBanner.vue`) sits at the top (IP5, IP6). -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { KeyRound } from 'lucide-vue-next';
import { computed } from 'vue';
import type { LocationQueryRaw } from 'vue-router';
import { RouterLink } from 'vue-router';

import type { OrganizationApp } from '@/auth/OrganizationApps.js';
import { TOKEN_SIGN_IN_PATH } from '@/auth/routeAccess.js';
import type { SignInBannerFailure } from '@/auth/SignInBannerFailure.js';
import SignInBanner from '@/auth/SignInBanner.vue';
import SignInColumn from '@/auth/SignInColumn.vue';

import * as l from './MobileSignIn.loc.js';

const props = defineProps<{
  /** The organization apps remembered on this iPhone, most recent first. */
  apps: readonly OrganizationApp[];
  /** Where the sign-in is heading (`next`, `return_to`), kept on the way to the other ways of signing in. */
  returnQuery?: LocationQueryRaw;
  /** Why the user is back here, which the banner at the top says. */
  failure?: SignInBannerFailure | null;
  /** "Sign in with GitHub" is busy, and the other ways in disabled: the sign-in under way (IP4). */
  busy?: boolean;
}>();

const emit = defineEmits<{
  /** "Sign in with GitHub", or the banner's "Try again": through githq's own app. */
  signIn: [];
  /** × on a remembered app: forget it on this iPhone. */
  forget: [clientId: string];
  /** × on the banner. */
  dismiss: [];
}>();

const t = useTranslate();
const tokenLink = computed(() => ({ path: TOKEN_SIGN_IN_PATH, query: props.returnQuery ?? {} }));
</script>

<template>
  <div :class="css.mobileSignIn">
    <SignInBanner
      v-if="failure"
      :failure="failure"
      @try-again="emit('signIn')"
      @dismiss="emit('dismiss')"
    />
    <main :class="css.mobileSignIn_main">
      <SignInColumn
        app="phone"
        :apps="apps"
        :return-query="returnQuery"
        :busy="busy"
        @sign-in="emit('signIn')"
        @forget="emit('forget', $event)"
      />
      <!-- Disabled while signing in (IP4): dimmed, and a tap goes nowhere. -->
      <RouterLink
        v-slot="{ href, navigate }"
        :to="tokenLink"
        custom
      >
        <a
          :class="[css.mobileSignIn_token, busy && css.mobileSignIn_token_disabled]"
          :href="href"
          :aria-disabled="busy || undefined"
          @click="event => (busy ? event.preventDefault() : navigate(event))"
        >
          <KeyRound
            :class="css.mobileSignIn_tokenIcon"
            aria-hidden="true"
          />
          {{ t(l.tokenSignIn) }}
        </a>
      </RouterLink>
    </main>
  </div>
</template>

<style lang="scss" module="css">
.mobileSignIn {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding-top: $phone-status-bar-room;
  background: $color-bg;
}

// The design's 44px above the wordmark, with the token link 14px under the column.
.mobileSignIn_main {
  display: flex;
  flex-direction: column;
  gap: $spacing-14;
  align-items: center;
  padding: $spacing-44 $spacing-20 calc(#{$spacing-24} + #{$phone-home-indicator-room});
}

.mobileSignIn_token {
  @include focus-ring;

  display: flex;
  gap: $spacing-6;
  align-items: center;
  justify-content: center;
  align-self: stretch;
  min-height: $touch-target-size;
  font-size: $font-size-md;
  color: $color-fg-dim;
  text-decoration: none;
  border-radius: $radius-md;
}

.mobileSignIn_token_disabled {
  cursor: default;
  opacity: 0.5;
}

.mobileSignIn_tokenIcon {
  flex: none;
  width: 13px;
  height: 13px;
}
</style>
