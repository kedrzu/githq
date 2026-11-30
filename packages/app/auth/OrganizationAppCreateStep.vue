<!-- What step 1 of signing in through an organization's own OAuth App holds while open (githq.pen "Own app / Step 1 · open"), for whoever creates the app: the organization's login building the link to GitHub's page for a new OAuth App, to open or copy and send to an owner; "The app already exists? Enter its client ID"; the three values to paste there, each with a copy button; the two settings to change on the app afterwards. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { ArrowDown, ExternalLink, Link, SquareCheck, ToggleLeft } from 'lucide-vue-next';
import { computed } from 'vue';

import { OAUTH_CALLBACK_PATH } from '@githq/github/oauth.js';

import Button from '@/components/Button.vue';
import TextField from '@/components/TextField.vue';

import * as l from './OrganizationAppCreateStep.loc.js';
import OrganizationAppValueRow from './OrganizationAppValueRow.vue';
import { isGitHubLogin } from './utils/isGitHubLogin.js';

const props = defineProps<{
  /** The origin githq signs in on, which the app's Homepage and callback URLs name (`https://githq.dev`). */
  origin: string;
}>();

const emit = defineEmits<{
  /** A copy button or "Copy link": copy the text. */
  copy: [text: string];
  /** "Open on GitHub": open the page for a new OAuth App beside githq. */
  openUrl: [url: string];
  /** "Enter its client ID": the app exists, go to step 2. */
  enterClientId: [];
}>();

/** The organization's login, as typed. */
const organization = defineModel<string>('organization', { required: true });

const t = useTranslate();

const login = computed(() => organization.value.trim());
const loginError = computed(() => (login.value !== '' && !isGitHubLogin(login.value) ? t(l.notALogin) : undefined));
const newAppUrl = computed(() =>
  login.value !== '' && isGitHubLogin(login.value)
    ? `https://github.com/organizations/${login.value}/settings/applications/new`
    : null,
);
const values = computed(() => [
  { label: t(l.applicationName), value: 'githq' },
  { label: t(l.homepageUrl), value: props.origin },
  { label: t(l.callbackUrl), value: `${props.origin}${OAUTH_CALLBACK_PATH}`, note: t(l.callbackNote) },
]);
</script>

<template>
  <div :class="css.organizationAppCreateStep">
    <p :class="css.organizationAppCreateStep_lead">{{ t(l.lead) }}</p>

    <p :class="css.organizationAppCreateStep_exists">
      {{ t(l.alreadyExists) }}
      <Button
        variant="link"
        tone="accent"
        @click="emit('enterClientId')"
      >
        {{ t(l.enterClientId) }}
        <ArrowDown aria-hidden="true" />
      </Button>
    </p>

    <div :class="css.organizationAppCreateStep_group">
      <TextField
        v-model="organization"
        :label="t(l.organizationLabel)"
        prefix="github.com/"
        :info="t(l.organizationHint)"
        :errors="loginError"
        autocomplete="off"
        spellcheck="false"
      />

      <div
        v-if="newAppUrl"
        :class="css.organizationAppCreateStep_link"
      >
        <p :class="css.organizationAppCreateStep_url">{{ newAppUrl }}</p>
        <div :class="css.organizationAppCreateStep_linkButtons">
          <Button
            :icon="ExternalLink"
            @click="emit('openUrl', newAppUrl)"
          >
            {{ t(l.openOnGitHub) }}
          </Button>
          <Button
            :icon="Link"
            @click="emit('copy', newAppUrl)"
          >
            {{ t(l.copyLink) }}
          </Button>
        </div>
        <p :class="css.organizationAppCreateStep_small">{{ t(l.ownerRights) }}</p>
      </div>
    </div>

    <div :class="css.organizationAppCreateStep_group">
      <h3 :class="css.organizationAppCreateStep_heading">{{ t(l.fillIn) }}</h3>
      <dl :class="css.organizationAppCreateStep_card">
        <OrganizationAppValueRow
          v-for="row in values"
          :key="row.label"
          :label="row.label"
          :value="row.value"
          :note="row.note"
          @copy="emit('copy', $event)"
        />
      </dl>
      <p :class="css.organizationAppCreateStep_small">{{ t(l.leaveTheRest) }}</p>
    </div>

    <div :class="css.organizationAppCreateStep_group">
      <h3 :class="css.organizationAppCreateStep_heading">{{ t(l.settingsHeading) }}</h3>
      <ul :class="[css.organizationAppCreateStep_card, css.organizationAppCreateStep_settings]">
        <li :class="css.organizationAppCreateStep_setting">
          <SquareCheck
            :class="css.organizationAppCreateStep_settingIcon"
            aria-hidden="true"
          />
          <div>
            <p :class="css.organizationAppCreateStep_settingTitle">{{ t(l.deviceFlow) }}</p>
            <p :class="css.organizationAppCreateStep_settingWhy">{{ t(l.deviceFlowWhy) }}</p>
          </div>
        </li>
        <li :class="css.organizationAppCreateStep_setting">
          <ToggleLeft
            :class="css.organizationAppCreateStep_settingIcon"
            aria-hidden="true"
          />
          <div>
            <p :class="css.organizationAppCreateStep_settingTitle">{{ t(l.expiringTokens) }}</p>
            <p :class="css.organizationAppCreateStep_settingWhy">{{ t(l.expiringTokensWhy) }}</p>
          </div>
        </li>
      </ul>
    </div>

    <p :class="css.organizationAppCreateStep_lead">{{ t(l.copyClientId) }}</p>
  </div>
</template>

<style lang="scss" module="css">
.organizationAppCreateStep {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.organizationAppCreateStep_lead {
  font-size: $font-size-md;
  line-height: $line-height-normal;
  color: $color-fg-2;
}

.organizationAppCreateStep_exists {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-6;
  align-items: center;
  font-size: $font-size-md;
  color: $color-fg-2;
}

.organizationAppCreateStep_group {
  display: flex;
  flex-direction: column;
  gap: $spacing-10;
}

.organizationAppCreateStep_heading {
  font-size: $font-size-sm;
  font-weight: $font-weight-medium;
  color: $color-fg-2;
}

.organizationAppCreateStep_card {
  padding: $spacing-8 0;
  margin: 0;
  background: $color-bg-2;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
}

.organizationAppCreateStep_link {
  display: flex;
  flex-direction: column;
  gap: $spacing-12;
  padding: $spacing-14 $spacing-16;
  background: $color-bg-2;
  border: 1px solid $color-border;
  border-radius: $radius-lg;
}

.organizationAppCreateStep_url {
  font-family: $font-family-mono;
  font-size: $font-size-sm;
  color: $color-fg;
  overflow-wrap: anywhere;
}

.organizationAppCreateStep_linkButtons {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-8;
}

.organizationAppCreateStep_small {
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-dim;
}

.organizationAppCreateStep_settings {
  padding: $spacing-4 0;
  list-style: none;
}

.organizationAppCreateStep_setting {
  display: flex;
  gap: $spacing-12;
  padding: $spacing-12 $spacing-16;
}

.organizationAppCreateStep_settingIcon {
  flex: none;
  width: 15px;
  height: 15px;
  margin-top: 2px;
  color: $color-fg-2;
}

.organizationAppCreateStep_settingTitle {
  font-size: $font-size-md;
  font-weight: $font-weight-medium;
  color: $color-fg;
}

.organizationAppCreateStep_settingWhy {
  margin-top: $spacing-4;
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-dim;
}
</style>
