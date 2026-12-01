<!-- The landing page at `/` for a signed-out visitor (githq.pen "Landing — githq.dev"), its sections top to bottom: the navigation, the hero — downloading the app or signing in — on its gradient, its two promises and why they matter now — every repository in one place, no separate tracker with the comparison, leading a team of agents —, the GitHub concepts githq is built on, four features, the details, open source, the last call to action, and the footer. Every "Sign in" opens the Sign in page (G32). -->
<script lang="ts" setup>
import type { RouteLocationRaw } from 'vue-router';

import type { DesktopSystem } from './desktopBuilds.js';
import LandingComparison from './LandingComparison.vue';
import LandingDetails from './LandingDetails.vue';
import LandingFeatures from './LandingFeatures.vue';
import LandingFinalCta from './LandingFinalCta.vue';
import LandingFooter from './LandingFooter.vue';
import LandingHero from './LandingHero.vue';
import LandingNav from './LandingNav.vue';
import LandingOnePlace from './LandingOnePlace.vue';
import LandingOpenSource from './LandingOpenSource.vue';
import LandingStrip from './LandingStrip.vue';
import LandingWhyNow from './LandingWhyNow.vue';

defineProps<{
  /** The visitor's system, `null` while unknown or when there is nothing to install on it. */
  system: DesktopSystem | null;
  /**
   * Where "Sign in" in the navigation and the footer, and "Sign in with GitHub" in the hero and the last call to
   * action lead: the Sign in page (`/login`), keeping where the sign-in is heading.
   */
  signInLink: RouteLocationRaw;
}>();
</script>

<template>
  <div :class="css.landingScreen">
    <LandingNav :sign-in-link="signInLink" />

    <main>
      <LandingHero
        :system="system"
        :sign-in-link="signInLink"
      />
      <LandingOnePlace />
      <LandingComparison />
      <LandingWhyNow />
      <LandingStrip />
      <LandingFeatures />
      <LandingDetails />
      <LandingOpenSource />
      <LandingFinalCta
        :system="system"
        :sign-in-link="signInLink"
      />
    </main>

    <LandingFooter :sign-in-link="signInLink" />
  </div>
</template>

<style lang="scss" module="css">
// The container the sections' layouts follow (`landing-narrow`, `landing-mobile`, `landing-gutter`).
.landingScreen {
  min-height: 100%;
  container: landing / inline-size;
  background: $color-bg;
}

// A section a link lands on starts under the pinned navigation, its top border behind the navigation's.
.landingScreen [id] {
  scroll-margin-top: $landing-nav-height;

  @include landing-mobile {
    scroll-margin-top: $landing-nav-height-mobile;
  }
}
</style>
