<script setup lang="ts">
import { useStreamsStore } from '@encore/client';
import { useLocaleText } from '@encore/i18n';
import { StreamList } from '@encore/ui';
import { onMounted } from 'vue';
import { RouterLink } from 'vue-router';

const streams = useStreamsStore();
const { t, message } = useLocaleText();
onMounted(() => streams.load());
</script>

<template>
  <section aria-labelledby="streams-title">
    <h1 id="streams-title">{{ t('common.streams') }}</h1>
    <StreamList
      :streams="streams.items"
      :status="streams.status"
      :error="streams.error && message(streams.error)"
      @retry="streams.load()"
    >
      <template #title="{ stream }">
        <RouterLink :to="{ name: 'moderate', params: { id: stream.id } }">
          <strong>{{ stream.title }}</strong>
        </RouterLink>
      </template>
    </StreamList>
  </section>
</template>
