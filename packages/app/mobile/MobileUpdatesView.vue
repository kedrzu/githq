<!-- Settings · Updates in the phone app (mobile IP10, IP11, D5, D7): the version running — `githq 0.3.0` from the App Store, `githq 0.3.0 (214)` from TestFlight — and where its updates come from. No stream to choose, no Check for updates and nothing to install: iOS updates the app. Below, the slot: the changelog (`ChangelogSection`, drawn for the phone), in the same scroll. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';

import { formatMobileVersion } from './formatMobileVersion.js';
import * as l from './MobileUpdatesView.loc.js';

defineProps<{
  build: MobileBuild;
}>();

defineSlots<{
  /** The changelog. */
  default(): unknown;
}>();

const t = useTranslate();
</script>

<template>
  <div :class="css.mobileUpdatesView">
    <section :class="css.mobileUpdatesView_version">
      <h2 :class="css.mobileUpdatesView_title">{{ t(l.version, { version: formatMobileVersion(build) }) }}</h2>
      <p :class="css.mobileUpdatesView_source">
        {{ t(build.stream === 'stable' ? l.fromAppStore : l.fromTestFlight) }}
      </p>
    </section>
    <slot />
  </div>
</template>

<style lang="scss" module="css">
.mobileUpdatesView {
  display: flex;
  flex-direction: column;
}

.mobileUpdatesView_version {
  display: flex;
  flex-direction: column;
  gap: $spacing-6;
  padding: $spacing-20 $spacing-16 $spacing-8;
}

.mobileUpdatesView_title {
  font-family: $font-family-mono;
  font-size: $font-size-phone-version;
  font-weight: $font-weight-medium;
  color: $color-fg;
  overflow-wrap: anywhere;
}

.mobileUpdatesView_source {
  font-size: $font-size-lg;
  line-height: 1.45;
  color: $color-fg-2;
}
</style>
