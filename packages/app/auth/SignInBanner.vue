<!-- G33 (githq.pen "Sign in / Notice banner"): the Sign in page's one line under the top bar on why the user is back from a sign-in — cancelled or failed on the way back from GitHub, granted too little, GitHub out of reach or the Keychain not working (the phone app's, IP6), or signed out because GitHub stopped accepting the token (through githq's app or the organization's own) — with "Try again" and a way to dismiss it. On a phone (`PhoneLayout.active`, MB276) the detail doesn't fit the line: the title alone says what happened. -->
<script lang="ts" setup>
import { assertNever } from '@nzyme/utils/assertNever.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useService } from '@nzyme/vue-ioc/useService.js';
import { CircleAlert, X } from 'lucide-vue-next';
import { computed } from 'vue';

import type { SignInBannerFailure } from '@/auth/SignInBannerFailure.js';
import Button from '@/components/Button.vue';
import IconButton from '@/components/IconButton.vue';
import { PhoneLayout } from '@/shell/PhoneLayout.js';

import * as l from './SignInBanner.loc.js';

const props = defineProps<{
  failure: SignInBannerFailure;
}>();

const emit = defineEmits<{
  /** "Try again": signing in once more. */
  tryAgain: [];
  dismiss: [];
}>();

const t = useTranslate();
const phone = useService(PhoneLayout);
const text = computed(() => {
  const failure = props.failure;
  switch (failure) {
    case 'cancelled':
      return { title: t(phone.active ? l.cancelledShort : l.didntFinish), detail: t(l.cancelled) };
    case 'failed':
      return { title: t(phone.active ? l.failedShort : l.didntFinish), detail: t(l.failed) };
    case 'missingScopes':
      return { title: t(phone.active ? l.missingScopesShort : l.missingScopesTitle), detail: t(l.missingScopes) };
    case 'offline':
      return { title: t(phone.active ? l.offline : l.didntFinish), detail: t(l.offline) };
    case 'noKeychain':
      return { title: t(phone.active ? l.noKeychain : l.didntFinish), detail: t(l.noKeychain) };
    case 'tokenRejected':
      return { title: t(l.tokenRejectedTitle), detail: t(l.tokenRejected) };
    case 'organizationAppRejected':
      return { title: t(l.organizationAppRejectedTitle), detail: t(l.organizationAppRejected) };
    default:
      return assertNever(failure, 'Unknown sign-in failure');
  }
});
</script>

<template>
  <div
    :class="css.signInBanner"
    role="status"
  >
    <CircleAlert
      :class="css.signInBanner_icon"
      aria-hidden="true"
    />
    <p :class="css.signInBanner_text">
      <strong :class="css.signInBanner_title">{{ text.title }}</strong>
      {{ phone.active ? '' : text.detail }}
    </p>
    <Button
      :class="css.signInBanner_tryAgain"
      variant="link"
      @click="emit('tryAgain')"
    >
      {{ t(l.tryAgain) }}
    </Button>
    <IconButton
      :icon="X"
      :label="t(l.dismiss)"
      @click="emit('dismiss')"
    />
  </div>
</template>

<style lang="scss" module="css">
.signInBanner {
  display: flex;
  gap: $spacing-10;
  align-items: center;
  justify-content: center;
  padding: $spacing-10 $spacing-24;
  background: $color-bg-2;
  border-bottom: 1px solid $color-border;
}

.signInBanner_icon {
  flex: none;
  width: 15px;
  height: 15px;
  color: $color-amber;
}

.signInBanner_text {
  font-size: $font-size-md;
  color: $color-fg-2;
}

// The design's 16px before the dismiss button, on top of the gap; one class deeper than the button's own look.
.signInBanner .signInBanner_tryAgain {
  margin-right: $spacing-16;
  font-weight: $font-weight-medium;
  color: $color-fg;
}

.signInBanner_title {
  font-weight: $font-weight-medium;
  color: $color-fg;
}
</style>
