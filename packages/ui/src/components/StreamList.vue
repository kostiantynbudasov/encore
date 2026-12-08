<script setup lang="ts">
import type { StreamDto } from '@encore/contracts';
import { useLocaleText } from '@encore/i18n';
import UiButton from './UiButton.vue';

const { t } = useLocaleText();

defineProps<{
  streams: StreamDto[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  error?: string | null;
}>();

defineEmits<{ retry: [] }>();

/** `title` renders the stream's link, so the kit stays free of the router. */
defineSlots<{ title(props: { stream: StreamDto }): unknown }>();
</script>

<template>
  <div class="stream-list">
    <p v-if="status === 'idle' || status === 'loading'" role="status">
      {{ t('ui.streams.loading') }}
    </p>
    <div v-else-if="status === 'error'" role="alert" class="error">
      <p>{{ error }}</p>
      <UiButton @click="$emit('retry')">{{ t('ui.streams.retry') }}</UiButton>
    </div>
    <p v-else-if="streams.length === 0">{{ t('ui.streams.empty') }}</p>
    <ul v-else>
      <li v-for="stream in streams" :key="stream.id">
        <bdi
          ><slot name="title" :stream="stream">{{ stream.title }}</slot></bdi
        >
        <span class="streamer"
          >· <bdi>{{ stream.streamerName }}</bdi></span
        >
        <span v-if="stream.isLive" class="badge live">{{ t('ui.streams.live') }}</span>
        <span v-else class="badge">{{ t('ui.streams.offline') }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
ul {
  display: grid;
  gap: 8px;
  margin: 0;
  padding-inline-start: 18px;
}
.streamer {
  margin-inline-start: 4px;
  opacity: var(--ui-muted-opacity);
}
.badge {
  margin-inline-start: 8px;
  padding: 1px 6px;
  border: 1px solid var(--ui-border);
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}
.live {
  border-color: var(--ui-danger);
  background: var(--ui-danger);
  color: var(--ui-on-strong);
}
.error p {
  margin: 0 0 8px;
}
</style>
