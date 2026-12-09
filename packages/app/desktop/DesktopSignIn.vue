<!-- The desktop app's sign-in (S4–S12), a screen of its own: the sign-in's column (`auth/SignInColumn.vue`) — what githq is, "Sign in with GitHub", the organization's own app and the apps remembered on this computer, and what GitHub will ask for (S5, S8, S9); while githq waits for the browser to come back from GitHub, "Finish signing in in your browser" with "Open GitHub again" and "Cancel" (S10); after a failed attempt the column again, with one line on why above the headline (S11, S12). A quiet line says when there is no system keychain to keep the token in (S4). Enter runs the main action shown, Esc cancels a sign-in under way. -->
<script lang="ts" setup>
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { CircleAlert, Github, KeyRound, LoaderCircle } from 'lucide-vue-next';
import { computed } from 'vue';
import type { LocationQueryRaw } from 'vue-router';

import type { OrganizationApp } from '@/auth/OrganizationApps.js';
import SignInColumn from '@/auth/SignInColumn.vue';
import { bindCommand } from '@/commands/bindCommand.js';
import { cancelSignIn, signIn } from '@/commands/definitions/index.js';
import { keyOf } from '@/commands/keyOf.js';
import { useCommands } from '@/commands/useCommands.js';
import Button from '@/components/Button.vue';
import Wordmark from '@/components/Wordmark.vue';
import { WINDOW_CONTROLS_OVERLAID } from '@/shell/windowControls.js';

import type { BrowserSignInState } from './BrowserSignIn.js';
import * as l from './DesktopSignIn.loc.js';

const props = defineProps<{
  state: BrowserSignInState;
  /** Whether the token outlives this run of the app (`TokenVault.persistent`); `false` says so up front (S4). */
  persistent: boolean;
  /** Signed out because GitHub stopped accepting the kept token. */
  signedOut?: boolean;
  /** The organization apps remembered on this computer, most recent first (S8, S9). */
  apps?: readonly OrganizationApp[];
  /** Where the sign-in is heading (`next`), kept on the way to the organization-app page. */
  returnQuery?: LocationQueryRaw;
}>();

const emit = defineEmits<{
  /** "Sign in with GitHub": open GitHub's consent screen in the browser. */
  start: [];
  /** "Open GitHub again". */
  reopen: [];
  /** "Cancel" or Esc: stop waiting for GitHub. */
  cancel: [];
  /** × on a remembered app: forget it on this computer. */
  forget: [clientId: string];
}>();

const t = useTranslate();

const notice = computed(() => {
  if (props.state.kind !== 'failed') {
    return props.signedOut && props.state.kind === 'idle' ? t(l.signedOut) : null;
  }

  const failure = props.state.failure;
  switch (failure) {
    case 'denied':
      return t(l.denied);
    case 'timedOut':
      return t(l.timedOut);
    case 'offline':
      return t(l.offline);
    case 'missingScopes':
      return t(l.missingScopes);
    case 'noBrowser':
      return t(l.noBrowser);
    case 'failed':
      return t(l.failed);
    default:
      return assertNever(failure, 'Unknown browser sign-in failure');
  }
});

// While githq waits for GitHub, Enter opens GitHub again (otherwise the column's own Enter signs in); Esc stops
// waiting, also while GitHub is being opened. Each once per press.
useCommands(() => [
  // Only while the column, which binds it otherwise, is not shown.
  ...(props.state.kind === 'waiting'
    ? [bindCommand(signIn, { title: t(l.openAgain), section: 'view', once: true, run: () => emit('reopen') }, t)]
    : []),
  bindCommand(
    cancelSignIn,
    {
      section: 'view',
      once: true,
      when: () => props.state.kind === 'waiting' || props.state.kind === 'requesting',
      run: () => emit('cancel'),
    },
    t,
  ),
]);
</script>

<template>
  <div :class="css.desktopSignIn">
    <!-- macOS's window controls sit over the window's corner, with no title bar to move the window by. -->
    <div
      v-if="WINDOW_CONTROLS_OVERLAID"
      :class="css.desktopSignIn_windowBar"
      data-tauri-drag-region
    />
    <main :class="css.desktopSignIn_body">
      <div
        v-if="state.kind === 'waiting'"
        :class="css.desktopSignIn_column"
      >
        <Wordmark :class="css.desktopSignIn_logo" />
        <h1 :class="css.desktopSignIn_headline">{{ t(l.waitingHeadline) }}</h1>
        <p :class="css.desktopSignIn_lead">{{ t(l.waitingLead) }}</p>

        <div :class="css.desktopSignIn_actions">
          <div :class="css.desktopSignIn_buttons">
            <Button
              variant="light"
              size="lg"
              :icon="Github"
              :kbd="keyOf(signIn)"
              :keyshortcuts="keyOf(signIn)"
              @click="emit('reopen')"
            >
              {{ t(l.openAgain) }}
            </Button>
            <Button
              size="lg"
              :kbd="keyOf(cancelSignIn)"
              :keyshortcuts="keyOf(cancelSignIn)"
              @click="emit('cancel')"
            >
              {{ t(l.cancel) }}
            </Button>
          </div>

          <p
            :class="css.desktopSignIn_waiting"
            role="status"
          >
            <LoaderCircle
              :class="css.desktopSignIn_waitingIcon"
              aria-hidden="true"
            />
            <span :class="css.desktopSignIn_waitingText">{{ t(l.waiting) }}</span>
            <span aria-hidden="true">·</span>
            <span>{{ t(l.stopsWaiting) }}</span>
          </p>
        </div>
      </div>

      <SignInColumn
        v-else
        :class="css.desktopSignIn_column"
        app="desktop"
        :apps="apps ?? []"
        :return-query="returnQuery"
        :busy="state.kind === 'requesting'"
        @sign-in="emit('start')"
        @forget="emit('forget', $event)"
      >
        <template
          v-if="notice"
          #notice
        >
          <div
            :class="css.desktopSignIn_notice"
            role="status"
          >
            <CircleAlert
              :class="css.desktopSignIn_noticeIcon"
              aria-hidden="true"
            />
            <p :class="css.desktopSignIn_noticeText">{{ notice }}</p>
          </div>
        </template>
        <template
          v-if="!persistent"
          #note
        >
          <p :class="css.desktopSignIn_note">
            <KeyRound
              :class="css.desktopSignIn_noteIcon"
              aria-hidden="true"
            />
            <span>{{ t(l.noKeychain) }}</span>
          </p>
        </template>
      </SignInColumn>
    </main>

    <footer :class="css.desktopSignIn_footer">
      <span>{{ t(l.footerOpenSource) }}</span>
      <span>{{ t(l.footerStaysOnGitHub) }}</span>
    </footer>
  </div>
</template>

<style lang="scss" module="css">
.desktopSignIn {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  background: $color-bg;
}

.desktopSignIn_windowBar {
  position: fixed;
  top: 0;
  right: 0;
  left: 0;
  height: $window-controls-height;
}

// Centred in a tall window, but never closer to the top than the padding: in a shorter one the logo keeps its air
// and the rest (the permission explainer) goes below the fold, where the page scrolls.
.desktopSignIn_body {
  display: flex;
  flex: 1;
  justify-content: center;
  padding: clamp(80px, 14vh, 128px) $spacing-24 56px;
}

.desktopSignIn_column {
  display: flex;
  flex-direction: column;
  gap: 22px;
  width: 440px;
  max-width: 100%;
  margin-block: auto;
}

// The design's 26px under the logo, on top of the column's gap.
.desktopSignIn_logo {
  --wordmark-size: 34px;

  align-self: flex-start;
  margin-bottom: 26px;
}

.desktopSignIn_notice {
  display: flex;
  gap: $spacing-10;
  padding: $spacing-10 $spacing-12;
  background: $color-bg-2;
  border: 1px solid $color-border-2;
  border-radius: $radius-lg;
}

.desktopSignIn_noticeIcon {
  flex: none;
  width: 15px;
  height: 15px;
  margin-top: 1px;
  color: $color-amber;
}

.desktopSignIn_noticeText {
  font-size: $font-size-md;
  font-weight: $font-weight-medium;
}

.desktopSignIn_headline {
  font-size: $font-size-display;
  font-weight: $font-weight-semibold;
  line-height: $line-height-tight;
  letter-spacing: -0.6px;
  color: $color-fg;
}

.desktopSignIn_lead {
  font-size: $font-size-xl;
  line-height: 1.55;
  color: $color-fg-2;
}

.desktopSignIn_actions {
  display: flex;
  flex-direction: column;
  gap: $spacing-12;
  align-items: flex-start;
  padding-top: $spacing-6;
}

.desktopSignIn_buttons {
  display: flex;
  flex-wrap: wrap;
  gap: $spacing-8;
  align-items: center;
}

.desktopSignIn_waiting {
  display: flex;
  gap: 7px;
  align-items: center;
  padding-top: $spacing-4;
  font-size: $font-size-sm;
  color: $color-fg-dim;
}

.desktopSignIn_waitingIcon {
  flex: none;
  width: 13px;
  height: 13px;
  color: $color-fg-3;
  animation: desktop-sign-in-spin 1.6s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
}

.desktopSignIn_waitingText {
  color: $color-fg-2;
}

@keyframes desktop-sign-in-spin {
  to {
    transform: rotate(360deg);
  }
}

.desktopSignIn_note {
  display: flex;
  gap: 7px;
  padding-top: $spacing-2;
  font-size: $font-size-sm;
  line-height: $line-height-normal;
  color: $color-fg-dim;
}

.desktopSignIn_noteIcon {
  flex: none;
  width: 13px;
  height: 13px;
  margin-top: 3px;
  color: $color-fg-3;
}

.desktopSignIn_footer {
  display: flex;
  justify-content: space-between;
  padding: $spacing-16 $spacing-24;
  font-size: $font-size-xs;
  color: $color-fg-dim;
}
</style>
