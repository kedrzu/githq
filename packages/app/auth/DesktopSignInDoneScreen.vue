<!-- Where the desktop app's sign-in leaves the system browser once GitHub came back to it (githq.pen "Sign in / Back from GitHub", G36–G38): the landing page's top bar with no "Sign in" — nothing here signs this browser in — and a centred column with githq's sygnet, a headline and one line saying how it went. It never says "signed in": only the app window, now in front, knows. -->
<script lang="ts">
/** How the desktop app's sign-in went, as far as the browser saw: GitHub came back with a code, the user cancelled, or anything else. */
export type DesktopSignInResult = 'received' | 'denied' | 'failed';
</script>

<script lang="ts" setup>
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { computed } from 'vue';

import Sygnet from '@/components/Sygnet.vue';
import LandingNav from '@/landing/LandingNav.vue';

import * as l from './DesktopSignInDoneScreen.loc.js';

const props = defineProps<{
  result: DesktopSignInResult;
}>();

const t = useTranslate();

const text = computed(() => {
  switch (props.result) {
    case 'received':
      return { headline: l.receivedHeadline, line: l.receivedLine };
    case 'denied':
      return { headline: l.deniedHeadline, line: l.deniedLine };
    case 'failed':
      return { headline: l.failedHeadline, line: l.failedLine };
    default:
      return assertNever(props.result);
  }
});
</script>

<template>
  <div :class="css.desktopSignInDoneScreen">
    <LandingNav elsewhere />

    <main :class="css.desktopSignInDoneScreen_main">
      <div :class="css.desktopSignInDoneScreen_column">
        <Sygnet :class="css.desktopSignInDoneScreen_sygnet" />
        <h1 :class="css.desktopSignInDoneScreen_headline">{{ t(text.headline) }}</h1>
        <p :class="css.desktopSignInDoneScreen_line">{{ t(text.line) }}</p>
      </div>
    </main>
  </div>
</template>

<style lang="scss" module="css">
.desktopSignInDoneScreen {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  // The top bar folds by the page's width (`landing-narrow`, `landing-mobile`).
  container: landing / inline-size;
  background: $color-bg;
}

// The column in the middle of what is under the top bar, lifted by the design's 88px at the bottom.
.desktopSignInDoneScreen_main {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 56px $spacing-24 88px;
}

.desktopSignInDoneScreen_column {
  display: flex;
  flex-direction: column;
  gap: 18px;
  align-items: center;
  width: 440px;
  max-width: 100%;
  text-align: center;
}

// "Brand / Sygnet · large", and the design's 6px more under it.
.desktopSignInDoneScreen_sygnet {
  --sygnet-size: 64px;

  margin-bottom: $spacing-6;
}

.desktopSignInDoneScreen_headline {
  font-size: $font-size-display;
  font-weight: $font-weight-semibold;
  line-height: $line-height-tight;
  letter-spacing: -0.6px;
  color: $color-fg;
}

.desktopSignInDoneScreen_line {
  font-size: $font-size-xl;
  line-height: 1.55;
  color: $color-fg-2;
}
</style>
