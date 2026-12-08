<script setup lang="ts">
import { LOCALE_CODES, LOCALES, type Locale, useLocaleText } from '@encore/i18n';
import { useId } from 'vue';

/** The language switch. The app loads the language and updates `<html dir>` (ADR-005). */
defineProps<{ modelValue: Locale }>();
defineEmits<{ 'update:modelValue': [locale: Locale] }>();

const { t } = useLocaleText();
const id = useId();
</script>

<template>
  <span class="locale-select">
    <label :for="id" class="ui-visually-hidden">{{ t('ui.locale.label') }}</label>
    <select
      :id="id"
      :value="modelValue"
      @change="$emit('update:modelValue', ($event.target as HTMLSelectElement).value as Locale)"
    >
      <!-- Each language is named in itself, and marked so screen readers pronounce it. -->
      <option v-for="code in LOCALE_CODES" :key="code" :value="code" :lang="code">
        {{ LOCALES[code].name }}
      </option>
    </select>
  </span>
</template>

<style scoped>
select {
  padding: 3px 6px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 13px;
}
select:focus-visible {
  outline: 2px solid var(--ui-focus);
}
</style>
