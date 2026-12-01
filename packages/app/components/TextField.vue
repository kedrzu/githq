<!-- A labelled one-line text field on nzyme's `useTextInput`: bound by `v-model` or a form `field` (whose validators run as it is edited), with its errors and a hint under it. `bare` draws no box — the input is the line it sits on (a quick capture's title). `prefix` is dim text inside the box before the value (`github.com/`), `mono` sets the value in the code font (a client ID). -->
<script lang="ts" setup>
import { useTextInput } from '@nzyme/vue-forms/components/useTextInput.jsx';

import FormField from './FormField.vue';

// nzyme's text input props: `modelValue`/`field`, `errors`, `required`, `disabled`, `readonly`, `label`,
// `name`, `autocomplete`, `placeholder`, `tabindex`; the hint under it, a label read out only, no box, a prefix and
// the code font.
defineProps({
  ...useTextInput.props,
  info: String,
  labelHidden: Boolean,
  bare: Boolean,
  prefix: String,
  mono: Boolean,
});
defineEmits(useTextInput.emits);

const { TextInput, field, input } = useTextInput();

defineExpose({
  /** Puts the cursor in the field. */
  focus: () => input.value?.focus(),
});
</script>

<template>
  <FormField
    :field="field"
    :label="label"
    :label-hidden="labelHidden"
    :info="info"
  >
    <template #default="{ inputAttrs }">
      <div
        v-if="prefix"
        :class="css.textField_affixed"
      >
        <span
          :class="css.textField_prefix"
          aria-hidden="true"
          >{{ prefix }}</span
        >
        <TextInput
          v-bind="inputAttrs"
          :class="mono && css.textField_mono"
        />
      </div>
      <TextInput
        v-else
        v-bind="inputAttrs"
        :class="[bare && css.textField_bare, mono && css.textField_mono]"
      />
    </template>
  </FormField>
</template>

<style lang="scss" module="css">
// Over `FormField`'s look of the input, hence the doubled class.
.textField_bare.textField_bare {
  padding: 0;
  font-size: $font-size-lg;
  background: none;
  border: none;
}

.textField_mono.textField_mono {
  font-family: $font-family-mono;
}

// The box is drawn around the prefix and the input together; the input inside it draws none.
.textField_affixed.textField_affixed {
  display: flex;
  align-items: center;
  padding-left: $spacing-8;
  background: $color-bg;
  border: 1px solid $color-control-border;
  border-radius: $radius-md;

  &:has(:focus-visible) {
    border-color: $color-focus;
  }

  &:has([aria-invalid]) {
    border-color: $color-red;
  }

  input {
    padding-left: 0;
    border: none;
  }
}

.textField_prefix {
  flex: none;
  font-size: $font-size-md;
  color: $color-fg-dim;
  white-space: nowrap;
}
</style>
