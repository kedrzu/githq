<!-- `/settings` (D15): the one Settings screen, its section in the address (`?tab=`, `settingsRoutes.ts`). `?q=` opens the Repositories or Projects section's picker with that search (`TrackedRepositoriesSection.vue`, `TrackedProjectsSection.vue`). On a phone (`PhoneLayout.active`, mobile D33) `/settings` alone is the list of the sections (`SettingsSectionsList`), its back returning where Settings was opened from (`useSettingsOrigin`) — the places button with nothing behind it — and each section a screen of its own at its `?tab=`, the first included, in one column (`PhoneSettingsScreen`), its back "‹ Settings" returning to the list: by the history's Back when the list is the entry behind, else in place of the section. Repositories and Projects have "+" in their top bar, adding more (mobile D35). -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { Plus } from 'lucide-vue-next';
import { computed, defineAsyncComponent, useTemplateRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import AccountSection from '@/account/AccountSection.vue';
import { AuthStore } from '@/auth/AuthStore.js';
import IconButton from '@/components/IconButton.vue';
import { formatMobileVersion } from '@/mobile/formatMobileVersion.js';
import { PhoneLayout } from '@/shell/PhoneLayout.js';
import TrackedProjectsSection from '@/tracking/TrackedProjectsSection.vue';
import TrackedRepositoriesSection from '@/tracking/TrackedRepositoriesSection.vue';
import { TrackingStore } from '@/tracking/TrackingStore.js';

import CodeReviewSection from './CodeReviewSection.vue';
import DisplaySection from './DisplaySection.vue';
import PhoneSettingsScreen from './PhoneSettingsScreen.vue';
import PrivacySection from './PrivacySection.vue';
import PullRequestsSection from './PullRequestsSection.vue';
import SavingSection from './SavingSection.vue';
import SettingsFrame from './SettingsFrame.vue';
import * as l from './SettingsPage.loc.js';
import * as sectionLabels from './SettingsSectionLabel.loc.js';
import SettingsSectionsList from './SettingsSectionsList.vue';
import { getSettingsPath, readPhoneSettingsSection, readSettingsSection, SETTINGS_PATH } from './settingsRoutes.js';
import { SettingsSync } from './sync/SettingsSync.js';
import { useSettingsOrigin } from './useSettingsOrigin.js';

// The native apps' Updates, each its own (`__DESKTOP__`, `__MOBILE__`); the web build drops both.
const UpdatesSection = __DESKTOP__
  ? defineAsyncComponent(() => import('./UpdatesSection.vue'))
  : __MOBILE__
    ? defineAsyncComponent(() => import('@/mobile/MobileUpdates.vue'))
    : null;
/** The phone app's version, which the list of the sections says on Updates (mobile IP9). */
const appVersion = __MOBILE_BUILD__ ? formatMobileVersion(__MOBILE_BUILD__) : undefined;

const tracking = useService(TrackingStore);
const sync = useService(SettingsSync);
const auth = useService(AuthStore);
const phone = useService(PhoneLayout);
const route = useRoute();
const router = useRouter();
const t = useTranslate();

const search = computed(() => (typeof route.query.q === 'string' ? route.query.q : ''));
const section = computed({
  get: () => readSettingsSection(route.query.tab),
  set: value => void router.replace(getSettingsPath(value)),
});
/** On a phone, the section shown; `null` for the list of the sections. */
const phoneSection = computed(() => readPhoneSettingsSection(route.query.tab));
const origin = useSettingsOrigin({ shown: () => phone.active && phoneSection.value === null });
const trackedRepositories = useTemplateRef('trackedRepositories');
const trackedProjects = useTemplateRef('trackedProjects');

function backToList() {
  if (router.options.history.state.back === SETTINGS_PATH) {
    router.back();
  } else {
    void router.replace(SETTINGS_PATH);
  }
}

function add() {
  trackedRepositories.value?.add();
  trackedProjects.value?.add();
}
</script>

<template>
  <PhoneSettingsScreen
    v-if="phone.active && phoneSection === null"
    :title="t(sectionLabels.settings)"
    :back="origin.exists"
    :back-place="origin.place"
    scroll-key="settings-sections"
    @back="router.back()"
  >
    <SettingsSectionsList
      :tracked-repositories="tracking.repositories.length"
      :tracked-projects="tracking.projects.length"
      :animations="tracking.animations"
      :review-comment-choice="tracking.reviewCommentChoice"
      :stack-titles="tracking.globalStackTitles"
      :usage-statistics="tracking.usageStatistics"
      :saving="sync.state.state"
      :login="auth.viewer?.login ?? null"
      :app-version="appVersion"
    />
  </PhoneSettingsScreen>
  <!-- On a phone, a section's own screen (`section` is the `?tab=` there too), remounted with each. -->
  <SettingsFrame
    v-else
    :key="phone.active ? section : undefined"
    v-model:section="section"
    :title="t(sectionLabels[section])"
    back
    :back-place="t(sectionLabels.settings)"
    :scroll-key="`settings-phone:${section}`"
    @back="backToList"
  >
    <template
      v-if="phone.active && (section === 'repositories' || section === 'projects')"
      #actions
    >
      <IconButton
        :icon="Plus"
        :label="t(section === 'projects' ? l.trackProjects : l.trackRepositories)"
        @click="add"
      />
    </template>
    <component
      :is="UpdatesSection"
      v-if="UpdatesSection && section === 'updates'"
    />
    <AccountSection
      v-else-if="section === 'account'"
      :phone="phone.active"
    />
    <SavingSection
      v-else-if="section === 'sync'"
      :phone="phone.active"
    />
    <PrivacySection
      v-else-if="section === 'privacy'"
      :phone="phone.active"
    />
    <PullRequestsSection
      v-else-if="section === 'pullRequests'"
      :phone="phone.active"
    />
    <CodeReviewSection
      v-else-if="section === 'review'"
      :phone="phone.active"
    />
    <DisplaySection
      v-else-if="section === 'display'"
      :phone="phone.active"
    />
    <TrackedProjectsSection
      v-else-if="section === 'projects'"
      ref="trackedProjects"
      :phone="phone.active"
      :initial-search="search"
    />
    <TrackedRepositoriesSection
      v-else
      ref="trackedRepositories"
      :phone="phone.active"
      :initial-search="search"
    />
  </SettingsFrame>
</template>
