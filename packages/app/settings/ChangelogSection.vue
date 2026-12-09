<!-- The changelog of Settings' Updates section, wired to GitHub through `ChangelogStore`, in the native apps only: under the desktop's version and stream (`UpdatesSection.vue`) and the phone's version (`mobile/MobileUpdates.vue`, mobile IP10, IP11), drawn for the phone there (`phone`). Opening Updates is what reads, and every further opening reads again. What it shows is worked out here, from what was read and which build runs (`buildChangelog.ts`, desktop releases D17). -->
<script lang="ts" setup>
import { useService } from '@nzyme/vue-ioc/useService.js';
import { computed, onMounted } from 'vue';

import { Browser } from '@/services/Browser.js';

import { buildChangelog, getCommitsUrl } from './buildChangelog.js';
import { ChangelogStore } from './ChangelogStore.js';
import type { ChangelogBuild } from './ChangelogStore.js';
import ChangelogView from './ChangelogView.vue';
import type { ChangelogContent } from './ChangelogView.vue';

const props = defineProps<{
  /** The build running, whose changelog is read. */
  build: ChangelogBuild;
  /** The version the user had before this update, if known: what is newer than it is marked "New". */
  previousVersion: string | null;
  /** Drawn for a phone (mobile IP10, IP11). */
  phone?: boolean;
}>();

const changelog = useService(ChangelogStore);
const browser = useService(Browser);

const content = computed((): ChangelogContent => {
  const { read } = changelog;
  if (read.kind !== 'loaded') {
    return { kind: read.kind === 'idle' ? 'loading' : read.kind };
  }

  const { version } = props.build;
  const versions = buildChangelog({ ...read.answer, version, previousVersion: props.previousVersion });
  return versions.length > 0
    ? { kind: 'versions', versions }
    : // Before the first Stable the builds are numbered after it (D4).
      { kind: 'none', firstVersion: version.split('-', 1).join('') };
});

const commitsUrl = computed(() => getCommitsUrl(props.build.version, props.build.commit));

onMounted(() => changelog.open(props.build));
</script>

<template>
  <ChangelogView
    :content="content"
    :commits-url="commitsUrl"
    :phone="phone"
    @open-on-git-hub="browser.openInNewTab($event)"
  />
</template>
