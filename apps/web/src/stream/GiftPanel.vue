<script setup lang="ts">
import { GIFTS, type GiftId } from '@encore/domain';
import { useLocaleText } from '@encore/i18n';
import { GiftCard } from '@encore/ui';

const props = defineProps<{
  balance: number;
  /** Why gifts are locked, or null. */
  blockedReason: string | null;
}>();

const emit = defineEmits<{ send: [giftId: GiftId] }>();
const { t, plural } = useLocaleText();

const affordable = (price: number) => price <= props.balance;
</script>

<template>
  <section class="gifts" aria-labelledby="gifts-title">
    <div class="head">
      <h2 id="gifts-title">{{ t('web.gifts.title') }}</h2>
      <span class="balance">{{ plural('ui.coins', balance) }}</span>
    </div>
    <p v-if="blockedReason" class="blocked" role="status">{{ blockedReason }}</p>
    <ul>
      <li v-for="gift in GIFTS" :key="gift.id">
        <GiftCard
          :gift-id="gift.id"
          :price="gift.price"
          :disabled="!!blockedReason || !affordable(gift.price)"
          @select="emit('send', $event)"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
.head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}
.balance {
  font-weight: 600;
}
h2 {
  margin: 0 0 8px;
  font-size: 16px;
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.blocked {
  margin: 0 0 8px;
  font-size: 13px;
  color: var(--ui-danger);
}
</style>
