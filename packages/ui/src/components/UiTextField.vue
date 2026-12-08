<script setup lang="ts">
import { computed, useId } from 'vue';

const model = defineModel<string>({ required: true });

const props = withDefaults(
  defineProps<{
    label: string;
    /** Help text under the field. */
    hint?: string;
    /** Replaces the hint and marks the field invalid. */
    error?: string | null;
    type?: 'text' | 'password' | 'search';
    autocomplete?: string;
    maxlength?: number;
    placeholder?: string;
    disabled?: boolean;
    /** Keeps the label for screen readers only, for fields whose purpose is visible. */
    hideLabel?: boolean;
  }>(),
  {
    hint: undefined,
    error: null,
    type: 'text',
    autocomplete: 'off',
    maxlength: undefined,
    placeholder: undefined,
  },
);

const id = useId();
const noteId = `${id}-note`;
const note = computed(() => props.error ?? props.hint);
</script>

<template>
  <div class="ui-text-field">
    <label :for="id" :class="{ 'ui-visually-hidden': hideLabel }">{{ label }}</label>
    <input
      :id="id"
      v-model="model"
      :type="type"
      :autocomplete="autocomplete"
      :maxlength="maxlength"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="note ? noteId : undefined"
    />
    <p v-if="note" :id="noteId" class="note" :class="{ error: !!error }">{{ note }}</p>
  </div>
</template>

<style scoped>
.ui-text-field {
  display: grid;
  gap: 4px;
}
label {
  font-size: 14px;
  font-weight: 600;
}
input {
  padding: 8px 10px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background: transparent;
  color: inherit;
  font: inherit;
}
input:focus-visible {
  outline: 2px solid var(--ui-focus);
  outline-offset: 1px;
}
input[aria-invalid='true'] {
  border-color: var(--ui-danger);
}
.note {
  margin: 0;
  font-size: 13px;
  opacity: var(--ui-muted-opacity);
}
.note.error {
  color: var(--ui-danger);
  opacity: 1;
}
</style>
