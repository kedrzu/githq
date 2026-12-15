<!-- The phone app's sign-in with a pasted token (IP7, IP8), Apple's reviewers' way in (mobile D6): back to Sign in in the phone's top bar, what to paste, the token field in the code font at a size iOS does not zoom into, and Sign in, busy while GitHub is asked. A token GitHub refuses turns the field red with "GitHub didn't accept this token." under it (IP8); GitHub out of reach — no network, a timeout, its 5xx — keeps the field as it is and puts "githq can't reach GitHub." above Sign in (IP12), the notice the organization app's page shows for it (G27). Either lasts until the token is edited or sent again. -->
<script lang="ts" setup>
import Form from '@nzyme/vue-forms/components/Form.vue';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { WifiOff } from 'lucide-vue-next';
import { watch } from 'vue';

import OrganizationAppNotice from '@/auth/OrganizationAppNotice.vue';
import { useTokenForm } from '@/auth/useTokenForm.js';
import Button from '@/components/Button.vue';
import TextField from '@/components/TextField.vue';
import PhoneBackButton from '@/shell/PhoneBackButton.vue';
import PhoneTopBar from '@/shell/PhoneTopBar.vue';

import * as l from './TokenSignIn.loc.js';

const emit = defineEmits<{
  /**
   * The token; the form stays busy while a returned promise runs. It says GitHub refused the token when the promise
   * rejects, and that GitHub can't be reached when it rejects with a `TokenUncheckedError`.
   */
  signIn: [token: string];
  /** Back to the sign-in. */
  back: [];
}>();

const tokenForm = useTokenForm();
const t = useTranslate();

// Editing the token clears the red, or the notice.
watch(
  () => tokenForm.form.value.token,
  () => {
    tokenForm.failure = null;
  },
);
</script>

<template>
  <div :class="css.tokenSignIn">
    <PhoneTopBar>
      <template #start>
        <PhoneBackButton
          :place="t(l.back)"
          @click="emit('back')"
        />
      </template>
    </PhoneTopBar>

    <main :class="css.tokenSignIn_body">
      <div :class="css.tokenSignIn_head">
        <h1 :class="css.tokenSignIn_title">{{ t(l.title) }}</h1>
        <p :class="css.tokenSignIn_lead">{{ t(l.lead) }}</p>
      </div>

      <!-- iOS takes `autocapitalize` and `autocorrect` for the form's fields from the form. -->
      <Form
        :class="css.tokenSignIn_form"
        autocapitalize="off"
        autocorrect="off"
        @submit="tokenForm.submit"
      >
        <TextField
          :class="css.tokenSignIn_field"
          :field="tokenForm.token"
          :label="t(l.token)"
          :errors="tokenForm.failure === 'refused' ? [t(l.refused)] : []"
          mono
          autocomplete="off"
          spellcheck="false"
        />
        <OrganizationAppNotice
          v-if="tokenForm.failure === 'unchecked'"
          :icon="WifiOff"
          :title="t(l.uncheckedTitle)"
          :detail="t(l.uncheckedDetail)"
        />
        <Button
          :class="css.tokenSignIn_submit"
          type="submit"
          variant="primary"
          size="xl"
        >
          {{ t(l.signIn) }}
        </Button>
      </Form>
    </main>
  </div>
</template>

<style lang="scss" module="css">
// The window's height, scrolling within itself: the iOS app's web view doesn't scroll the page (mobile D54).
.tokenSignIn {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow-y: auto;
  background: $color-bg;
}

.tokenSignIn_body {
  display: flex;
  flex-direction: column;
  gap: $spacing-28;
  padding: $spacing-24 $spacing-20;
}

.tokenSignIn_head {
  display: flex;
  flex-direction: column;
  gap: $spacing-10;
}

.tokenSignIn_title {
  font-size: $font-size-phone-heading;
  font-weight: $font-weight-semibold;
  line-height: $line-height-tight;
  letter-spacing: -0.4px;
  color: $color-fg;
}

.tokenSignIn_lead {
  font-size: $font-size-xl;
  line-height: $line-height-normal;
  color: $color-fg-2;
}

.tokenSignIn_form {
  display: flex;
  flex-direction: column;
  gap: $spacing-20;
}

// The phone's token field ("Phone app / Token field").
.tokenSignIn_field.tokenSignIn_field {
  @include phone-text-field;
}

.tokenSignIn_submit {
  width: 100%;
}
</style>
