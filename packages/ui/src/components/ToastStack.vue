<script setup lang="ts">
import { useLocaleText } from '@encore/i18n';

export interface ToastItem {
  id: number;
  text: string;
  kind: 'info' | 'error';
}

defineProps<{ toasts: ToastItem[] }>();
defineEmits<{ dismiss: [id: number] }>();

const { t } = useLocaleText();
</script>

<template>
  <div class="toast-stack" role="status" aria-live="polite">
    <div v-for="toast in toasts" :key="toast.id" class="toast" :class="toast.kind">
      <span>{{ toast.text }}</span>
      <button type="button" :aria-label="t('ui.toast.dismiss')" @click="$emit('dismiss', toast.id)">
        ×
      </button>
    </div>
  </div>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  inset-inline-end: 16px;
  bottom: 16px;
  display: grid;
  gap: 8px;
  z-index: 10;
}
.toast {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 12px;
  border-radius: var(--ui-radius);
  background: var(--ui-surface-inverse);
  color: var(--ui-on-strong);
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.2);
}
.toast.error {
  background: var(--ui-danger);
}
button {
  border: 0;
  background: transparent;
  color: inherit;
  font-size: 18px;
  cursor: pointer;
}
button:focus-visible {
  outline: 2px solid var(--ui-on-strong);
}
</style>
