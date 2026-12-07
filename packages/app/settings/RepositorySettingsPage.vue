<!-- `/owner/name/settings` (T16): a tracked repository's settings, at GitHub's own address of them, inside Settings with Repositories chosen — another section of the column, or its key, goes to that section. The arrow, "Repositories" and Esc go back where the user came from, else to Repositories. Untrack is the same as on its row in Repositories (`PendingUntracks`, the toast with Undo is the shell's), then back to Repositories; one not tracked, or on its way out, settles on Repositories too — decided only once the kept settings are read, nothing shown until then. The default commit email for its owner and for it (T24, T25) is saved as it is picked (`TrackingStore.setOwnerCommitEmail`, `setRepositoryCommitEmail`), offered from the addresses GitHub offers for it (`RepositoryStore.ensure`, read when the page opens; nothing to pick until then). Its stack title convention, Settings' or its own (T37, T38), is saved as it changes (`TrackingStore.setRepositoryStackTitles`). Workflow alerts are saved as they are changed, with the rest of the settings (`TrackingStore.setWorkflowSettings`, actions D14), and read the repository's runs on any ref while shown (`useAnyRefRead`): what a pattern would match is told from them. An address naming a place on the page (`#workflow-alerts`, `#workflow-alerts-add`, `REPOSITORY_SETTINGS_SECTIONS`) brings it into view and focuses it; Esc on the add field reached so, nothing typed, goes back too. On a phone (`PhoneLayout.active`, mobile D35, MB152) a screen of its own with no column of the sections: back "‹ Repositories" goes back where the user came from, else to Repositories at its own address (`?tab=repositories`), where Stop tracking and one not tracked settle too. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { computed, nextTick, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { RepositoryStore } from '@/repos/RepositoryStore.js';
import { useNow } from '@/services/useNow.js';
import { PhoneLayout } from '@/shell/PhoneLayout.js';
import { PendingUntracks } from '@/tracking/PendingUntracks.js';
import { TrackedItems } from '@/tracking/TrackedItems.js';
import { getCandidateRepositories } from '@/tracking/trackingCandidates.js';
import { getRouteNameWithOwner, REPOSITORY_SETTINGS_SECTIONS } from '@/tracking/trackingRoutes.js';
import { TrackingStore } from '@/tracking/TrackingStore.js';
import { getTrackedStatus } from '@/tracking/utils/getTrackedStatus.js';
import { goBack } from '@/utils/goBack.js';
import { useAnyRefRead } from '@/workflows/useAnyRefRead.js';
import { WorkflowStore } from '@/workflows/WorkflowStore.js';

import RepositorySettingsView from './RepositorySettingsView.vue';
import SettingsFrame from './SettingsFrame.vue';
import * as sectionLabels from './SettingsSectionLabel.loc.js';
import type { SettingsSection } from './settingsRoutes.js';
import { getLayoutSettingsPath, getSettingsPath } from './settingsRoutes.js';

/** How often "synced 14s ago" moves on. */
const TICK_MS = 15_000;

const tracking = useService(TrackingStore);
const pending = useService(PendingUntracks);
const trackedItems = useService(TrackedItems);
const workflows = useService(WorkflowStore);
const repositories = useService(RepositoryStore);
const phone = useService(PhoneLayout);
const route = useRoute();
const router = useRouter();
const now = useNow(TICK_MS);
const t = useTranslate();

const nameWithOwner = computed(() => getRouteNameWithOwner(route));
useAnyRefRead(nameWithOwner);
/** Tracked and not on its way out; `undefined` otherwise. */
const repository = computed(() =>
  pending.repositories.find(candidate => candidate.nameWithOwner === nameWithOwner.value),
);
const section = computed({
  get: (): SettingsSection => 'repositories',
  set: value => void router.push(getSettingsPath(value)),
});
/** Repositories, at its own address on a phone, where `/settings` alone is the list of the sections. */
const repositoriesPath = computed(() => getLayoutSettingsPath('repositories', phone.active));
const status = computed(() => {
  const target = { kind: 'repository', nameWithOwner: nameWithOwner.value } as const;
  return getTrackedStatus(tracking.getProgress(target), tracking.getSyncState(target));
});

// The commit emails GitHub offers for it: read once shown, the copy in memory while fresh.
watch(
  () => repository.value?.nameWithOwner,
  name => {
    if (name) {
      void repositories.ensure(name);
    }
  },
  { immediate: true },
);

// Untracked here or elsewhere, or never tracked: its section of Settings, in place of this page. On a cold load
// nothing is tracked until the kept settings are read. Leaving, the address already names another screen: not this
// page's to replace.
const ownRoute = route.name;
watch(
  () => route.name === ownRoute && tracking.loaded && !repository.value,
  leave => {
    if (leave) {
      void router.replace(repositoriesPath.value);
    }
  },
  { immediate: true },
);

// Shown, or pointed elsewhere on it: the place the address names comes into view, focused.
watch(
  () => (tracking.loaded && repository.value ? route.hash : ''),
  hash => {
    if (hash) {
      void nextTick(() => {
        const target = document.querySelector<HTMLElement>(`#${CSS.escape(decodeURIComponent(hash.slice(1)))}`);
        target?.scrollIntoView({ block: 'start' });
        target?.focus({ preventScroll: true });
      });
    }
  },
  { immediate: true },
);

/** Back to Repositories: by the watch above, once it is pending. */
function untrack() {
  pending.untrack({ kind: 'repository', nameWithOwner: nameWithOwner.value }, nameWithOwner.value);
}

// As its row in Repositories tells it: the kept items, else GitHub's lists when read this session.
const isPrivate = computed(() => {
  const listed = tracking.candidates ? getCandidateRepositories(tracking.candidates) : [];
  return (
    trackedItems.isPrivate(nameWithOwner.value) ??
    listed.find(candidate => candidate.nameWithOwner === nameWithOwner.value)?.isPrivate ??
    null
  );
});
</script>

<template>
  <SettingsFrame
    v-model:section="section"
    :title="nameWithOwner"
    back
    :back-place="t(sectionLabels.repositories)"
    :scroll-key="`repository-settings:${nameWithOwner}`"
    @back="goBack(router, repositoriesPath)"
  >
    <RepositorySettingsView
      v-if="tracking.loaded && repository"
      :name-with-owner="repository.nameWithOwner"
      :is-private="isPrivate"
      :status="status"
      :now="now"
      :open-count="trackedItems.getOpenCount({ kind: 'repository', nameWithOwner: repository.nameWithOwner })"
      :workflows="workflows.get(repository.nameWithOwner)"
      :workflow-settings="workflows.getRefSettings(repository.nameWithOwner)"
      :commit-email="tracking.commitEmailChoices(repository.nameWithOwner)"
      :commit-email-settings="repositories.get(repository.nameWithOwner) ?? null"
      :stack-titles="tracking.repositoryStackTitles(repository.nameWithOwner)"
      :global-stack-titles="tracking.globalStackTitles"
      :opened-on-add-field="route.hash === `#${REPOSITORY_SETTINGS_SECTIONS.workflowAlertsAdd}`"
      :phone="phone.active"
      @back="goBack(router, repositoriesPath)"
      @untrack="untrack"
      @workflow-settings="tracking.setWorkflowSettings(repository.nameWithOwner, $event)"
      @owner-commit-email="tracking.setOwnerCommitEmail"
      @repository-commit-email="tracking.setRepositoryCommitEmail(repository.nameWithOwner, $event)"
      @repository-stack-titles="tracking.setRepositoryStackTitles(repository.nameWithOwner, $event)"
    />
  </SettingsFrame>
</template>
