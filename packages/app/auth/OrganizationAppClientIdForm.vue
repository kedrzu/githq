<!-- What step 2 of signing in through an organization's own OAuth App holds while open (githq.pen "Own app / Step 2 · open"): the client ID field, checked as it is typed before GitHub is asked — a GitHub App's client ID, a pasted client secret or anything else that isn't an OAuth App's turns it red with its own hint (G24) and Continue does nothing — a notice of why GitHub refused it under it, and Continue. On the phone ("Phone app / Org app / Step 2 · open") the field is the phone's and Continue the screen's main button, across it. -->
<script lang="ts" setup>
import { isOAuthAppClientId } from '@githq/github/oauth.js';
import { translateToString } from '@nzyme/i18n/translateToString.js';
import Form from '@nzyme/vue-forms/components/Form.vue';
import { defineValidator } from '@nzyme/vue-forms/defineValidator.js';
import { useForm } from '@nzyme/vue-forms/useForm.js';
import { useFormFields } from '@nzyme/vue-forms/useFormFields.js';
import { useTranslate } from '@nzyme/vue-i18n/useTranslate.js';
import { useEmitAsync } from '@nzyme/vue-utils/useEmitAsync.js';
import { ref, watch } from 'vue';

import { signIn } from '@/commands/definitions/index.js';
import { keyOf } from '@/commands/keyOf.js';
import Button from '@/components/Button.vue';
import TextField from '@/components/TextField.vue';

import * as l from './OrganizationAppClientIdForm.loc.js';

const props = defineProps<{
  /** Asking GitHub for a code with it, started elsewhere (a remembered app's link): Continue is busy. */
  busy?: boolean;
  /** The hint under the field, in place of what a client ID looks like (G30: the one signed in with last time). */
  hint?: string;
  /** In the phone app (IP13, IP15). */
  phone?: boolean;
}>();

defineEmits<{
  /** Continue with a client ID of an OAuth App's shape; the form stays busy while a returned promise runs. */
  submit: [clientId: string];
}>();

defineSlots<{
  /** A notice of why GitHub refused the client ID, between the field and Continue. */
  notice?(): unknown;
}>();

/** The client ID as typed. */
const clientId = defineModel<string>('clientId', { required: true });

const emitAsync = useEmitAsync<{ submit: [clientId: string] }>();
const t = useTranslate();
const field = ref<InstanceType<typeof TextField>>();

const form = useForm({ clientId: clientId.value });
const fields = useFormFields(form, {
  clientId: [
    defineValidator<string>({
      async: false,
      validate: (value, ctx) => {
        const problem = readClientIdProblem(value?.trim() ?? '');
        return problem === null ? null : translateToString(l[problem], ctx.lang);
      },
    }),
  ],
});

watch(
  () => form.value.clientId,
  value => {
    clientId.value = value;
  },
);
watch(clientId, value => {
  form.value.clientId = value;
});

defineExpose({
  /** Puts the cursor in the client ID field. */
  focus: () => field.value?.focus(),
});

async function onSubmit() {
  if (!(await form.validate())) {
    return;
  }

  await emitAsync('submit', form.value.clientId.trim());
}

/** What is wrong with a typed client ID, as the key of its hint; `null` for an OAuth App's. */
function readClientIdProblem(value: string): 'clientSecret' | 'empty' | 'gitHubAppClientId' | 'notAClientId' | null {
  if (value === '') {
    return 'empty';
  }

  if (isOAuthAppClientId(value)) {
    return null;
  }

  // A GitHub App's: `Iv1.` and 16 hexadecimal characters, or `Iv23li` and 14 more.
  if (value.startsWith('Iv')) {
    return 'gitHubAppClientId';
  }

  // What GitHub shows beside the client ID: the client secret, 40 hexadecimal characters.
  if (/^[0-9a-f]{40}$/.test(value)) {
    return 'clientSecret';
  }

  return 'notAClientId';
}
</script>

<template>
  <Form
    :class="css.organizationAppClientIdForm"
    @submit="onSubmit"
  >
    <TextField
      ref="field"
      :class="phone && css.organizationAppClientIdForm_field"
      :field="fields.clientId"
      :label="t(l.label)"
      :info="fields.clientId.errors.length ? undefined : (props.hint ?? t(l.hint))"
      placeholder="Ov23li…"
      mono
      autocomplete="off"
      spellcheck="false"
    />
    <slot name="notice" />
    <div>
      <Button
        type="submit"
        :variant="phone ? 'primary' : 'light'"
        :size="phone ? 'xl' : 'lg'"
        :class="phone && css.organizationAppClientIdForm_submit"
        :busy="busy"
        :kbd="keyOf(signIn)"
        :keyshortcuts="keyOf(signIn)"
      >
        {{ t(l.continue) }}
      </Button>
    </div>
  </Form>
</template>

<style lang="scss" module="css">
.organizationAppClientIdForm {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.organizationAppClientIdForm_submit {
  width: 100%;
}

// The phone's text field ("Phone app / Token field").
.organizationAppClientIdForm_field.organizationAppClientIdForm_field {
  @include phone-text-field;
}
</style>
