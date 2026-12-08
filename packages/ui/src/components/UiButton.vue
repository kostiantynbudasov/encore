<script setup lang="ts">
withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
    size?: 'sm' | 'md';
    type?: 'button' | 'submit';
    disabled?: boolean;
  }>(),
  { variant: 'secondary', size: 'md', type: 'button', disabled: false },
);
</script>

<template>
  <button :type="type" :disabled="disabled" class="ui-button" :class="[variant, size]">
    <slot />
  </button>
</template>

<style scoped>
.ui-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background: transparent;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.md {
  padding: 8px 14px;
}
.sm {
  padding: 3px 8px;
  font-size: 13px;
}
.primary {
  border-color: var(--ui-accent);
  background: var(--ui-accent);
  color: var(--ui-on-strong);
}
.danger {
  border-color: var(--ui-danger);
  color: var(--ui-danger);
}
.ghost {
  border-color: transparent;
}
.ui-button:hover:not(:disabled) {
  filter: brightness(1.08);
  background-color: color-mix(in srgb, currentColor 6%, transparent);
}
.primary:hover:not(:disabled) {
  background-color: var(--ui-accent);
}
.ui-button:focus-visible {
  outline: 2px solid var(--ui-focus);
  outline-offset: 2px;
}
.ui-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
