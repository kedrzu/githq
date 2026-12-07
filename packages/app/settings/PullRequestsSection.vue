<!-- The Pull requests section of Settings (T32–T36): how pull request titles name their stack (`StackTitlesBlock`), wired to `TrackingStore`, which keeps the convention with the rest of the settings; a tracked repository with its own keeps it. On a phone in its one column (MB278). -->
<script lang="ts" setup>
import { useService } from '@nzyme/vue-ioc/useService.js';
import { computed } from 'vue';

import { TrackingStore } from '@/tracking/TrackingStore.js';

import StackTitlesBlock from './stackTitles/StackTitlesBlock.vue';

defineProps<{
  /** In a phone's Settings (mobile D30, D33): one column of rows. */
  phone?: boolean;
}>();

const tracking = useService(TrackingStore);

const convention = computed({
  get: () => tracking.globalStackTitles,
  set: value => tracking.setStackTitles(value),
});
</script>

<template>
  <StackTitlesBlock
    v-if="phone"
    v-model="convention"
    phone
  />
  <div
    v-else
    :class="css.pullRequestsSection"
    data-route-scroll="settings-pull-requests"
  >
    <StackTitlesBlock
      v-model="convention"
      :class="css.pullRequestsSection_column"
    />
  </div>
</template>

<style lang="scss" module="css">
.pullRequestsSection {
  @include settings-screen;

  padding-block: 28px;
}

.pullRequestsSection_column {
  @include settings-screen-column;
}
</style>
