<!-- The phone app's sign-in with a pasted token (IP7, IP8), Apple's reviewers' way in (mobile D6): back to Sign in in the phone's top bar, what to paste, the token field in the code font at a size iOS does not zoom into, and Sign in, busy while GitHub is asked. A token GitHub refuses turns the field red with "GitHub didn't accept this token." under it, until the token is edited. -->
<script lang="ts" setup>
import Form from '@nzyme/vue-forms/components/Form.vue';
import { useForm } from '@nzyme/vue-forms/useForm.js';
import { useFormFields } from '@nzyme/vue-forms/useFormFields.js';
import { requiredValidator } from '@nzyme/vue-forms/validators/requiredValidator.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useEmitAsync } from '@nzyme/vue-utils/useEmitAsync.js';
import { ref, watch } from 'vue';

import Button from '@/components/Button.vue';
import TextField from '@/components/TextField.vue';
import PhoneBackButton from '@/shell/PhoneBackButton.vue';
import PhoneTopBar from '@/shell/PhoneTopBar.vue';

import * as l from './TokenSignIn.loc.js';

const emit = defineEmits<{
  /** The token; the form stays busy while a returned promise runs, and says GitHub refused it when it rejects. */
  signIn: [token: string];
  /** Back to the sign-in. */
  back: [];
}>();

const emitAsync = useEmitAsync<{ signIn: [token: string] }>();
const t = useTranslate();

const form = useForm({ token: '' });
const fields = useFormFields(form, {
  token: [requiredValidator()],
});
const refused = ref(false);

// Editing the token clears the red.
watch(
  () => form.value.token,
  () => {
    refused.value = false;
  },
);

async function onSubmit() {
  if (!(await form.validate())) {
    return;
  }

  refused.value = false;
  try {
    await emitAsync('signIn', form.value.token.trim());
  } catch {
    refused.value = true;
  }
}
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
        @submit="onSubmit"
      >
        <TextField
          :class="css.tokenSignIn_field"
          :field="fields.token"
          :label="t(l.token)"
          :errors="refused ? [t(l.refused)] : []"
          mono
          autocomplete="off"
          spellcheck="false"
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
.tokenSignIn {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding-top: env(safe-area-inset-top, 0px);
  background: $color-bg;
}

.tokenSignIn_body {
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: $spacing-24 $spacing-20;
}

.tokenSignIn_head {
  display: flex;
  flex-direction: column;
  gap: $spacing-10;
}

.tokenSignIn_title {
  font-size: 26px;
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

// The phone's token field ("Phone app / Token field"): 48px tall, its text at the size iOS does not zoom into. Over
// `FormField`'s look, hence the doubled class; its red and focus borders stay its own.
.tokenSignIn_field.tokenSignIn_field {
  gap: $spacing-8;
  font-size: $font-size-md;

  input {
    height: 48px;
    padding: 0 $spacing-14;
    font-size: $font-size-phone-input;
    background: $color-bg-3;
    border-radius: $radius-xl;
  }

  input:not([aria-invalid], :focus-visible) {
    border-color: $color-border-2;
  }
}

.tokenSignIn_submit {
  width: 100%;
}
</style>
