<script setup lang="ts">
import type { GiftId } from '@encore/domain';
import { useLocaleText } from '@encore/i18n';
import { computed } from 'vue';
import { giftIcon, giftKey } from '../gifts';

const props = defineProps<{
  giftId: GiftId;
  price: number;
  disabled?: boolean;
}>();

defineEmits<{ select: [giftId: GiftId] }>();

const { t, n, plural } = useLocaleText();
const name = computed(() => t(giftKey(props.giftId)));
const label = computed(() =>
  t('ui.giftCard.label', { gift: name.value, coins: plural('ui.coins', props.price) }),
);
</script>

<template>
  <button
    type="button"
    class="gift-card"
    :disabled="disabled"
    :aria-label="label"
    :data-gift="giftId"
    @click="$emit('select', giftId)"
  >
    <span class="icon" aria-hidden="true">{{ giftIcon(giftId) }}</span>
    <span class="name">{{ name }}</span>
    <span class="price">{{ n(price) }}</span>
  </button>
</template>

<style scoped>
.gift-card {
  display: grid;
  justify-items: center;
  gap: 2px;
  width: 100%;
  padding: 8px 4px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.gift-card:hover:not(:disabled) {
  background: var(--ui-accent-soft);
}
.gift-card:focus-visible {
  outline: 2px solid var(--ui-focus);
  outline-offset: 2px;
}
.gift-card:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.icon {
  font-size: 24px;
}
.name {
  font-size: 13px;
}
.price {
  font-size: 12px;
  opacity: 0.75;
}
</style>
