<!-- The sign-in's column (githq.pen "Sign in / Column"), on the web's Sign in page (G32–G35), the desktop app's sign-in (S5, S8, S9) and the phone app's (IP1): the headline and lead, "Sign in with GitHub" through githq's own app, "Prefer not to approve a third-party app?" leading to the organization-app page, and what GitHub's next screen will ask for. With organization apps remembered on this device, their rows come first — the highlighted one light, ↵ signs in with it, ↑↓ move between them, × forgets one — "Sign in with GitHub" turns secondary and "Use another app" replaces the "Prefer not…" block. In a native app the wordmark heads it; on the web the landing page's top bar carries it. On a phone (`PhoneLayout.active`, "Sign in / Column · phone", MB275–MB277) no key hints, the organization-app button and the other ways across the column at 40px, and a remembered app's × a finger's size. -->
<script lang="ts" setup>
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { provideContext } from '@nzyme/vue-utils/context.js';
import { BookLock, Building2, Github, HardDrive, Plus, SquareKanban, X } from 'lucide-vue-next';
import { computed, ref, useId, watch } from 'vue';
import type { LocationQueryRaw } from 'vue-router';
import { useRouter } from 'vue-router';

import { bindCommand } from '@/commands/bindCommand.js';
import { next, previous, signIn } from '@/commands/definitions/index.js';
import { keyOf } from '@/commands/keyOf.js';
import { useCommands } from '@/commands/useCommands.js';
import Button from '@/components/Button.vue';
import IconButton from '@/components/IconButton.vue';
import Kbd from '@/components/Kbd.vue';
import { KeyHintsContext } from '@/components/KeyHintsContext.js';
import Wordmark from '@/components/Wordmark.vue';
import { PhoneLayout } from '@/shell/PhoneLayout.js';

import type { OrganizationApp } from './OrganizationApps.js';
import { ORGANIZATION_APP_PATH } from './routeAccess.js';
import * as l from './SignInColumn.loc.js';

const props = defineProps<{
  /** The organization apps remembered on this device, most recent first (`OrganizationApps.apps`). */
  apps: readonly OrganizationApp[];
  /**
   * In a native app (the desktop's S5, S8, S9, the phone's IP1): its wordmark, and the data staying on this computer or
   * this iPhone. On the web when not given.
   */
  app?: 'desktop' | 'phone';
  /** Where the sign-in is heading (`next`, `return_to`), kept on the way to the organization-app page. */
  returnQuery?: LocationQueryRaw;
  /**
   * "Sign in with GitHub" is busy — the desktop app opening GitHub in the browser, the phone app trading GitHub's code
   * (IP4, where it says "Signing in…") — and the other ways in disabled meanwhile.
   */
  busy?: boolean;
}>();

const emit = defineEmits<{
  /** "Sign in with GitHub": through githq's own app. */
  signIn: [];
  /** × on a remembered app: forget it on this device. */
  forget: [clientId: string];
}>();

defineSlots<{
  /** Why the user is here again, under the wordmark (the desktop app's failures). */
  notice?(): unknown;
  /** A quiet line under the buttons (the desktop app's missing keychain). */
  note?(): unknown;
}>();

const t = useTranslate();
const router = useRouter();
const phone = useService(PhoneLayout);
const appsLabelId = useId();

// The remembered app ↵ signs in with: the most recent one, until ↑↓ move.
const highlighted = ref(0);
const highlightedApp = computed(() => props.apps[Math.min(highlighted.value, props.apps.length - 1)] ?? null);
const dataDetail = computed(() => {
  switch (props.app) {
    case 'desktop':
      return l.asksDataDetailDesktop;
    case 'phone':
      return l.asksDataDetailPhone;
    default:
      return l.asksDataDetail;
  }
});
// The phone's IP4 says what is under way; the desktop's and the web's busy button shows the spinner alone.
const busyLabel = computed(() => (props.app === 'phone' ? t(l.signingIn) : undefined));
const otherAppLink = computed(() => ({ path: ORGANIZATION_APP_PATH, query: props.returnQuery ?? {} }));

// A phone has no keyboard to press ↵ on.
provideContext(KeyHintsContext, {
  get hidden() {
    return phone.active;
  },
});

watch(
  () => props.apps.length,
  length => {
    highlighted.value = Math.min(highlighted.value, Math.max(length - 1, 0));
  },
);

// Enter anywhere on the page signs in with the highlighted choice — but on a button or a link, whose own it is
// (`CommandRegistry`); once per press, so a held Enter does not ask for code after code.
useCommands(() => [
  bindCommand(
    signIn,
    {
      title: highlightedApp.value ? t(l.organizationApp) : t(l.signIn),
      section: 'view',
      once: true,
      when: () => !props.busy,
      run: signInWithHighlighted,
    },
    t,
  ),
  bindCommand(
    next,
    { place: 'signIn', section: 'view', when: () => props.apps.length > 1, run: () => moveHighlight(1) },
    t,
  ),
  bindCommand(
    previous,
    { place: 'signIn', section: 'view', when: () => props.apps.length > 1, run: () => moveHighlight(-1) },
    t,
  ),
]);

function getAppLink(app: OrganizationApp) {
  return { path: ORGANIZATION_APP_PATH, query: { ...props.returnQuery, client_id: app.clientId } };
}

function signInWithHighlighted() {
  if (highlightedApp.value) {
    void router.push(getAppLink(highlightedApp.value));
  } else {
    emit('signIn');
  }
}

function moveHighlight(step: number) {
  highlighted.value = Math.min(Math.max(highlighted.value + step, 0), props.apps.length - 1);
}
</script>

<template>
  <div :class="[css.signInColumn, phone.active && css.signInColumn_phone]">
    <Wordmark
      v-if="app"
      :class="css.signInColumn_logo"
    />

    <slot name="notice" />

    <h1 :class="css.signInColumn_headline">{{ t(l.headline) }}</h1>
    <p :class="css.signInColumn_lead">{{ t(l.lead) }}</p>

    <div :class="css.signInColumn_actions">
      <template v-if="apps.length">
        <div :class="css.signInColumn_apps">
          <h2
            :id="appsLabelId"
            :class="css.signInColumn_appsLabel"
          >
            {{ t(l.organizationApp) }}
          </h2>
          <ul
            :class="css.signInColumn_appList"
            :aria-labelledby="appsLabelId"
          >
            <li
              v-for="app in apps"
              :key="app.clientId"
              :class="[css.signInColumn_app, app === highlightedApp && css.signInColumn_app__highlighted]"
              tid="sign-in-remembered-app"
            >
              <!-- Disabled while signing in, as the other ways in: dimmed, and a tap goes nowhere. -->
              <div :class="css.signInColumn_appCell">
                <Button
                  :class="css.signInColumn_appLink"
                  variant="link"
                  block
                  :link="getAppLink(app)"
                  :disabled="busy"
                  :keyshortcuts="app === highlightedApp ? keyOf(signIn) : undefined"
                >
                  <span :class="css.signInColumn_appRow">
                    <span :class="css.signInColumn_appTile">
                      <Building2
                        :class="css.signInColumn_appIcon"
                        aria-hidden="true"
                      />
                    </span>
                    <span :class="css.signInColumn_appText">
                      <span
                        v-if="app.organization"
                        :class="css.signInColumn_appOrganization"
                        >{{ app.organization }}</span
                      >
                      <span :class="css.signInColumn_appClientId">{{ app.clientId }}</span>
                    </span>
                    <Kbd
                      v-if="app === highlightedApp"
                      :keys="keyOf(signIn)"
                      tone="onLight"
                    />
                  </span>
                </Button>
              </div>
              <IconButton
                :class="css.signInColumn_forget"
                :icon="X"
                :label="t(l.forget)"
                :note="t(l.forgetNote)"
                @click="emit('forget', app.clientId)"
              />
            </li>
          </ul>
          <p :class="css.signInColumn_note">{{ t(l.rememberedNote) }}</p>
        </div>

        <div :class="css.signInColumn_otherWays">
          <Button
            size="lg"
            :icon="Github"
            :busy="busy"
            :busy-label="busyLabel"
            :block="phone.active"
            @click="emit('signIn')"
          >
            {{ t(l.signIn) }}
          </Button>
          <Button
            size="lg"
            :icon="Plus"
            :link="otherAppLink"
            :disabled="busy"
            :block="phone.active"
          >
            {{ t(l.useAnotherApp) }}
          </Button>
        </div>
      </template>

      <template v-else>
        <Button
          variant="light"
          size="lg"
          :icon="Github"
          :kbd="keyOf(signIn)"
          :keyshortcuts="keyOf(signIn)"
          :busy="busy"
          :busy-label="busyLabel"
          @click="emit('signIn')"
        >
          {{ t(l.signIn) }}
        </Button>
      </template>

      <slot name="note" />

      <section
        v-if="!apps.length"
        :class="css.signInColumn_ownApp"
      >
        <div :class="css.signInColumn_ownAppHead">
          <Building2
            :class="css.signInColumn_ownAppIcon"
            aria-hidden="true"
          />
          <div :class="css.signInColumn_ownAppText">
            <h2 :class="css.signInColumn_ownAppTitle">{{ t(l.ownAppTitle) }}</h2>
            <p :class="css.signInColumn_ownAppDetail">{{ t(l.ownAppDetail) }}</p>
          </div>
        </div>
        <Button
          :class="css.signInColumn_ownAppButton"
          :icon="Building2"
          :link="otherAppLink"
          :disabled="busy"
          :size="phone.active ? 'lg' : undefined"
          :block="phone.active"
        >
          {{ t(l.organizationApp) }}
        </Button>
      </section>
    </div>

    <section :class="css.signInColumn_explainer">
      <h2 :class="css.signInColumn_explainerTitle">{{ t(l.asksTitle) }}</h2>
      <ul :class="css.signInColumn_asks">
        <li :class="css.signInColumn_ask">
          <BookLock
            :class="css.signInColumn_askIcon"
            aria-hidden="true"
          />
          <div :class="css.signInColumn_askText">
            <h3 :class="css.signInColumn_askTitle">{{ t(l.asksRepositories) }}</h3>
            <p :class="css.signInColumn_askDetail">{{ t(l.asksRepositoriesDetail) }}</p>
          </div>
        </li>
        <li :class="css.signInColumn_ask">
          <SquareKanban
            :class="css.signInColumn_askIcon"
            aria-hidden="true"
          />
          <div :class="css.signInColumn_askText">
            <h3 :class="css.signInColumn_askTitle">{{ t(l.asksProjects) }}</h3>
            <p :class="css.signInColumn_askDetail">{{ t(l.asksProjectsDetail) }}</p>
          </div>
        </li>
        <li :class="css.signInColumn_ask">
          <HardDrive
            :class="css.signInColumn_askIcon"
            aria-hidden="true"
          />
          <div :class="css.signInColumn_askText">
            <h3 :class="css.signInColumn_askTitle">{{ t(l.asksData) }}</h3>
            <p :class="css.signInColumn_askDetail">
              {{ t(dataDetail) }}
            </p>
          </div>
        </li>
      </ul>
    </section>
  </div>
</template>

<style lang="scss" module="css">
.signInColumn {
  display: flex;
  flex-direction: column;
  gap: 22px;
  width: 440px;
  max-width: 100%;
}

// A phone (MB275–MB277): the other ways one under the other, the organization-app button under the icon too, and a
// remembered app's × a finger's size.
.signInColumn_phone {
  .signInColumn_otherWays {
    flex-direction: column;
    align-self: stretch;
  }

  .signInColumn_ownAppButton {
    margin-left: 0;
  }

  .signInColumn_forget {
    @include touch-icon-buttons(18px);
  }
}

// The design's 26px under the logo, on top of the column's gap.
.signInColumn_logo {
  --wordmark-size: 34px;

  align-self: flex-start;
  margin-bottom: 26px;
}

.signInColumn_headline {
  font-size: $font-size-display;
  font-weight: $font-weight-semibold;
  line-height: $line-height-tight;
  letter-spacing: -0.6px;
  color: $color-fg;
}

.signInColumn_lead {
  font-size: $font-size-xl;
  line-height: 1.55;
  color: $color-fg-2;
}

.signInColumn_actions {
  display: flex;
  flex-direction: column;
  gap: $spacing-12;
  align-items: flex-start;
  padding-top: $spacing-6;
}

.signInColumn_apps {
  display: flex;
  flex-direction: column;
  gap: $spacing-8;
  align-self: stretch;
}

.signInColumn_appsLabel {
  font-size: $font-size-md;
  font-weight: $font-weight-medium;
  color: $color-fg;
}

.signInColumn_appList {
  display: flex;
  flex-direction: column;
  gap: $spacing-8;
  padding: 0;
  margin: 0;
  list-style: none;
}

// A secondary row; the highlighted one is light, as the button ↵ presses.
.signInColumn_app {
  --sign-in-app-fg: #{$color-fg};
  --sign-in-app-fg-dim: #{$color-fg-dim};
  --sign-in-app-icon: #{$color-fg-2};
  --sign-in-app-tile: #{$color-bg-2};
  --icon-button-color: #{$color-fg-3};

  position: relative;
  display: flex;
  align-items: center;
  background: $color-bg-3;
  border: 1px solid $color-border-2;
  border-radius: 7px;
}

.signInColumn_app__highlighted {
  --sign-in-app-fg: #{$color-on-light};
  --sign-in-app-fg-dim: #{rgba($color-on-light, 0.7)};
  --sign-in-app-icon: #{$color-on-light};
  --sign-in-app-tile: #{rgba($color-on-light, 0.08)};
  --icon-button-color: #{rgba($color-on-light, 0.7)};
  --icon-button-hover-color: #{$color-on-light};
  --icon-button-hover-background: #{rgba($color-on-light, 0.08)};

  background: $color-fg;
  border-color: transparent;
}

// The row's link takes the rest of the row beside its ×.
.signInColumn_appCell {
  flex: 1;
  min-width: 0;
}

// A `link` button drawing nothing of its own: the row inside draws it. Dimmed while signing in.
.signInColumn_appLink {
  --button-radius: 7px;

  &[aria-disabled='true'] {
    opacity: 0.4;
  }
}

.signInColumn_appRow {
  display: flex;
  flex: 1;
  gap: $spacing-12;
  align-items: center;
  min-width: 0;
  min-height: 52px;
  padding: $spacing-8 $spacing-8 $spacing-8 $spacing-12;
  color: var(--sign-in-app-fg);
  white-space: normal;
}

.signInColumn_appTile {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  background: var(--sign-in-app-tile);
  border-radius: $radius-md;
}

.signInColumn_appIcon {
  width: 16px;
  height: 16px;
  color: var(--sign-in-app-icon);
}

.signInColumn_appText {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: $spacing-2;
  min-width: 0;
}

.signInColumn_appOrganization {
  font-size: $font-size-lg;
  font-weight: $font-weight-medium;
  line-height: 1.2857;
}

.signInColumn_appClientId {
  overflow: hidden;
  text-overflow: ellipsis;
  font-family: $font-family-mono;
  font-size: $font-size-xs;
  color: var(--sign-in-app-fg-dim);
  white-space: nowrap;
}

// With no organization known, the client ID alone is the row's text.
.signInColumn_appClientId:only-child {
  font-size: $font-size-md;
  color: var(--sign-in-app-fg);
}

.signInColumn_forget {
  margin-right: $spacing-8;
}

.signInColumn_note {
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-dim;
}

.signInColumn_otherWays {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-8;
  padding-top: $spacing-8;
}

.signInColumn_ownApp {
  display: flex;
  flex-direction: column;
  gap: $spacing-12;
  align-self: stretch;
  padding: $spacing-16;
  background: $color-bg-2;
  border: 1px solid $color-border;
  border-radius: $radius-xl;
}

.signInColumn_ownAppHead {
  display: flex;
  gap: $spacing-10;
}

.signInColumn_ownAppIcon {
  flex: none;
  width: 15px;
  height: 15px;
  margin-top: 1px;
  color: $color-fg-2;
}

.signInColumn_ownAppText {
  display: flex;
  flex-direction: column;
  gap: $spacing-4;
}

.signInColumn_ownAppTitle {
  font-size: $font-size-md;
  font-weight: $font-weight-medium;
  color: $color-fg;
}

.signInColumn_ownAppDetail {
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-dim;
}

// Under the text, past the icon.
.signInColumn_ownAppButton {
  align-self: flex-start;
  margin-left: 25px;
}

.signInColumn_explainer {
  background: $color-bg-2;
  border: 1px solid $color-border;
  border-radius: $radius-xl;
}

.signInColumn_explainerTitle {
  padding: $spacing-12 $spacing-16;
  font-size: $font-size-sm;
  font-weight: $font-weight-medium;
  color: $color-fg-2;
  border-bottom: 1px solid $color-border;
}

.signInColumn_asks {
  padding: 0;
  margin: 0;
  list-style: none;
}

.signInColumn_ask {
  display: flex;
  gap: $spacing-12;
  padding: $spacing-12 $spacing-16;
}

.signInColumn_askIcon {
  flex: none;
  width: 15px;
  height: 15px;
  margin-top: $spacing-2;
  color: $color-fg-2;
}

.signInColumn_askText {
  display: flex;
  flex-direction: column;
  gap: $spacing-4;
}

.signInColumn_askTitle {
  margin: 0;
  font-size: $font-size-md;
  font-weight: $font-weight-medium;
  color: $color-fg;
}

.signInColumn_askDetail {
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-dim;
}
</style>
