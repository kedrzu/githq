<!-- The landing page's hero (githq.pen "Landing — githq.dev"): on its gradient, "Star on GitHub" as a pill above the headline, what githq is, the call to action (`LandingActions`), over the app (`LandingHeroDemo`): a still — the one image the page loads first, which rises in once as the page opens — and then a recording of it in use. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { ArrowRight, Star } from 'lucide-vue-next';
import type { RouteLocationRaw } from 'vue-router';

import type { DesktopSystem } from './desktopBuilds.js';
import LandingActions from './LandingActions.vue';
import LandingHeroDemo from './LandingHeroDemo.vue';
import * as l from './LandingHero.loc.js';
import { REPOSITORY_URL } from './landingLinks.js';

defineProps<{
  /** The visitor's system, `null` while unknown or when there is nothing to install on it. */
  system: DesktopSystem | null;
  /** Where every "Sign in" leads: the Sign in page (`/login`), keeping where the sign-in is heading. */
  signInLink: RouteLocationRaw;
}>();

const t = useTranslate();
</script>

<template>
  <section :class="css.landingHero">
    <a
      :class="css.landingHero_star"
      :href="REPOSITORY_URL"
      target="_blank"
      rel="noopener noreferrer"
    >
      <Star
        :class="css.landingHero_starIcon"
        aria-hidden="true"
      />
      {{ t(l.star) }}
      <ArrowRight
        :class="css.landingHero_starArrow"
        aria-hidden="true"
      />
    </a>

    <h1 :class="css.landingHero_headline">{{ t(l.headline) }}</h1>
    <p :class="css.landingHero_subhead">{{ t(l.subhead) }}</p>

    <LandingActions
      :system="system"
      :sign-in-link="signInLink"
    />

    <div :class="css.landingHero_stage">
      <LandingHeroDemo />
    </div>
  </section>
</template>

<style lang="scss" module="css">
.landingHero {
  @include landing-gutter;

  display: flex;
  flex-direction: column;
  gap: 28px;
  align-items: center;
  padding-top: 88px;
  padding-bottom: 100px;
  text-align: center;
  background: radial-gradient(ellipse 55% 35% at 50% 18%, rgba($color-accent, 0.18), rgba($color-accent, 0));

  @include landing-mobile {
    gap: 20px;
    padding-top: 32px;
    padding-bottom: 56px;
  }
}

.landingHero_star {
  @include focus-ring;

  display: inline-flex;
  gap: $spacing-8;
  align-items: center;
  padding: 7px 14px;
  font-size: $font-size-md;
  color: $color-fg;
  text-decoration: none;
  background: $color-bg-2;
  border: 1px solid $color-border-2;
  border-radius: 999px;

  &:hover {
    background: $color-bg-3;
  }
}

.landingHero_starIcon {
  flex: none;
  width: 14px;
  height: 14px;
  color: $color-amber;
}

.landingHero_starArrow {
  flex: none;
  width: 14px;
  height: 14px;
  color: $color-fg-3;
}

.landingHero_headline {
  max-width: 1080px;
  font-family: $font-family-brand;
  font-size: clamp(38px, 5.56cqi, 80px);
  font-weight: $font-weight-semibold;
  line-height: 1.03;
  color: $color-landing-headline-bottom;
  letter-spacing: -0.04em;
  text-wrap: balance;
  white-space: pre-line;
  background: linear-gradient(0deg, $color-landing-headline-bottom 35%, $color-landing-headline-top 100%);
  background-clip: text;
  -webkit-text-fill-color: transparent;

  @include landing-mobile {
    line-height: 1.04;
    letter-spacing: -0.037em;
  }
}

.landingHero_subhead {
  max-width: 680px;
  font-size: 20px;
  line-height: 1.5;
  color: $color-fg-2;

  @include landing-mobile {
    font-size: 17px;
  }
}

.landingHero_stage {
  width: 100%;
  padding-top: 40px;

  @include landing-mobile {
    padding-top: 32px;
  }
}
</style>
