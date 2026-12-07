<!-- The toast of a re-run of a run's jobs or of a commit's failing check (CH86), a cancel of a run, or a workflow turned off or on that did not happen, for a `Toaster` (actions W4l): the app's rejected-edit toast, saying why in GitHub's reason or that GitHub couldn't say, with the way to the run on GitHub — `O` on its page, where that key does it, shown on the newest toast — or, refused by an organisation that has not approved githq, to requesting its approval (G5). One that says the run is running already, or finished before the cancel, has nothing to see there: githq follows it; one of a workflow leads to the workflow on GitHub, and one of a check to the check, whatever GitHub said, as the check list shows it as last read. It shows wherever the user went meanwhile; dismissed, it leaves the status bar too, while one that only timed out stays there, and clicking that brings it back. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { ArrowUpRight } from 'lucide-vue-next';
import { computed } from 'vue';
import { useRoute } from 'vue-router';

import { openOnGitHub } from '@/commands/definitions/index.js';
import { keyOf } from '@/commands/keyOf.js';
import Button from '@/components/Button.vue';
import Toast from '@/components/Toast.vue';
import { AuthStore } from '@/auth/AuthStore.js';
import { Browser } from '@/services/Browser.js';
import { getGitHubUrl, getWorkflowRunPath, isWorkflowRunRoute } from '@/tracking/trackingRoutes.js';
import { getApprovalUrl } from '@/tracking/utils/getApprovalUrl.js';

import { useWorkflowRerunTexts } from './useWorkflowRerunTexts.js';
import * as l from './useWorkflowRerunTexts.loc.js';
import { WorkflowRunStore } from './WorkflowRunStore.js';
import type { WorkflowActionTarget } from './WorkflowRunStore.js';

const store = useService(WorkflowRunStore);
const browser = useService(Browser);
const auth = useService(AuthStore);
const route = useRoute();
const texts = useWorkflowRerunTexts();
const t = useTranslate();

const link = computed(() => {
  const failure = store.rerunFailure;
  if (!failure) {
    return null;
  }

  switch (failure.reason.kind) {
    case 'alreadyRunning':
    case 'alreadyFinished':
      // githq follows a run; a check stays as it was read until it is read again, so GitHub shows it sooner.
      return failure.target.kind === 'check' ? getGitHubLink(failure.nameWithOwner, failure.target) : null;
    case 'organizationRestricted':
      return { url: getApprovalUrl(browser.origin, auth.clientId), text: t(l.requestAccess), kbd: undefined };
    default:
      return getGitHubLink(failure.nameWithOwner, failure.target);
  }
});

function getGitHubLink(nameWithOwner: string, target: WorkflowActionTarget) {
  // `O` on a commit opens the commit: the check's link shows no key.
  if (target.kind === 'workflow' || target.kind === 'check') {
    return { url: target.url, text: t(openOnGitHub.title), kbd: undefined };
  }

  return {
    url: getGitHubUrl(getWorkflowRunPath({ nameWithOwner, runId: target.runId })),
    text: t(openOnGitHub.title),
    kbd: isWorkflowRunRoute(route) && Number(route.params.run) === target.runId ? keyOf(openOnGitHub) : undefined,
  };
}
</script>

<template>
  <Toast
    v-if="store.rerunFailure?.toast"
    :key="store.rerunFailure.at"
    :title="texts.title(store.rerunFailure)"
    lasts="long"
    @update:open="store.setRerunToast($event)"
    @dismiss="store.dismissRerunFailure()"
  >
    {{ texts.detail(store.rerunFailure) }}
    <template
      v-if="link"
      #actions="{ active, size }"
    >
      <Button
        variant="secondary"
        :size="size"
        :icon="ArrowUpRight"
        :link="link.url"
        :kbd="active ? link.kbd : undefined"
        :keyshortcuts="active ? link.kbd : undefined"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ link.text }}
      </Button>
    </template>
  </Toast>
</template>
