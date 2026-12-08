<script setup lang="ts">
import type { ChatItemDto } from '@encore/contracts';
import { useLocaleText } from '@encore/i18n';
import { giftIcon, giftKey } from '../gifts';

export type ChatMessageItem = ChatItemDto & { pending?: boolean };

defineProps<{ item: ChatMessageItem }>();

const { t, plural, date } = useLocaleText();
</script>

<template>
  <div
    class="chat-message"
    :class="[item.kind, { pending: item.pending }]"
    :aria-busy="item.pending || undefined"
  >
    <time :datetime="item.createdAt">{{ date(item.createdAt, 'time') }}</time>
    <template v-if="item.kind === 'gift'">
      <span class="gift-icon" aria-hidden="true">{{ giftIcon(item.giftId) }}</span>
      <!-- <bdi>: a Latin nickname inside an Arabic line keeps its own direction. -->
      <strong
        ><bdi>{{ item.nickname }}</bdi></strong
      >
      <span>{{
        t('ui.chat.giftSent', {
          gift: t(giftKey(item.giftId)),
          coins: plural('ui.coins', item.amount),
        })
      }}</span>
    </template>
    <template v-else>
      <strong
        ><bdi>{{ item.nickname }}</bdi></strong
      >
      <!-- Users write in any language: the text picks its direction from its first letter. -->
      <span class="text" dir="auto">{{ item.text }}</span>
    </template>
    <span v-if="$slots.actions" class="actions"><slot name="actions" /></span>
  </div>
</template>

<style scoped>
.chat-message {
  overflow-wrap: anywhere;
}
.pending {
  opacity: 0.55;
}
time {
  margin-inline-end: 6px;
  font-size: 12px;
  opacity: var(--ui-muted-opacity);
}
strong {
  margin-inline-end: 6px;
}
.gift {
  margin: 2px -6px;
  padding: 4px 6px;
  border-radius: 6px;
  background: var(--ui-accent-soft);
  animation: gift-pop 600ms ease-out;
}
.gift-icon {
  display: inline-block;
  margin-inline-end: 4px;
  font-size: 18px;
  animation: gift-bounce 900ms ease-out;
}
.actions {
  display: inline-flex;
  gap: 4px;
  margin-inline-start: 8px;
  vertical-align: middle;
}
@keyframes gift-pop {
  from {
    transform: scale(0.92);
  }
}
@keyframes gift-bounce {
  0% {
    transform: translateY(8px) scale(0.6);
  }
  50% {
    transform: translateY(-6px) scale(1.3);
  }
}
@media (prefers-reduced-motion: reduce) {
  .gift,
  .gift-icon {
    animation: none;
  }
}
</style>
