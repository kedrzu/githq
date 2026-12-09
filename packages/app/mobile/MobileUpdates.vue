<!-- Settings · Updates in the phone app (`SettingsPage.vue`, mobile build only): the build baked in at build time (`__MOBILE_BUILD__`, from `.github/workflows/ios-build.yml`) and its changelog, read from GitHub as the desktop's is (`ChangelogStore`). A TestFlight build reads its changelog as the desktop's Development build it is (`0.3.0 (214)` is `0.3.0-dev.214`); nothing is marked "New", as nothing here remembers the version before. -->
<script lang="ts" setup>
import { assert } from '@nzyme/utils/assert.js';

import type { ChangelogBuild } from '@/settings/ChangelogStore.js';
import ChangelogSection from '@/settings/ChangelogSection.vue';

import MobileUpdatesView from './MobileUpdatesView.vue';

const mobileBuild = __MOBILE_BUILD__;
assert(mobileBuild, 'The mobile build names its version');
const changelogBuild: ChangelogBuild = {
  version: mobileBuild.stream === 'stable' ? mobileBuild.version : `${mobileBuild.version}-dev.${mobileBuild.build}`,
  commit: mobileBuild.commit,
};
</script>

<template>
  <MobileUpdatesView :build="mobileBuild">
    <ChangelogSection
      :build="changelogBuild"
      :previous-version="null"
      phone
    />
  </MobileUpdatesView>
</template>
