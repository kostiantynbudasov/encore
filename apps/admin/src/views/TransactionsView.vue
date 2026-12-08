<script setup lang="ts">
import { useVirtualizer } from '@tanstack/vue-virtual';
import { useStreamsStore } from '@encore/client';
import { useLocaleText } from '@encore/i18n';
import { giftIcon, giftKey, UiButton, UiTextField } from '@encore/ui';
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useTransactionsFeed } from '@/transactions/useTransactionsFeed';

/** NFR-PERF-01: fixed row height keeps the virtualizer exact and cheap. */
const ROW_HEIGHT = 36;
const LOAD_AHEAD = 40;

const streams = useStreamsStore();
const { t, n, plural, date, message } = useLocaleText();
const feed = useTransactionsFeed();
const filters = reactive({ streamId: '', nickname: '' });
const scroller = ref<HTMLElement | null>(null);

const virtualizer = useVirtualizer(
  computed(() => ({
    count: feed.rows.value.length,
    getScrollElement: () => scroller.value,
    estimateSize: () => ROW_HEIGHT,
    overscan: 10,
    // jsdom and the first paint have no layout yet; assume a typical viewport.
    initialRect: { width: 900, height: 600 },
  })),
);

const items = computed(() => virtualizer.value.getVirtualItems());

/** Only these rows exist in the DOM (NFR-PERF-01). */
const visibleRows = computed(() =>
  items.value.flatMap((item) => {
    const tx = feed.rows.value[item.index];
    return tx ? [{ index: item.index, start: item.start, tx }] : [];
  }),
);

// Fetch the next page before the user reaches the end.
watch(items, (visible) => {
  const last = visible.at(-1);
  if (last && last.index >= feed.rows.value.length - LOAD_AHEAD) void feed.loadMore();
});

let debounce: ReturnType<typeof setTimeout> | undefined;
watch(
  () => ({ ...filters }),
  (next) => {
    clearTimeout(debounce);
    debounce = setTimeout(() => {
      if (scroller.value) scroller.value.scrollTop = 0;
      void feed.reset(next);
    }, 300);
  },
);

onMounted(() => {
  if (streams.status !== 'ready') void streams.load();
  void feed.reset(filters);
});
</script>

<template>
  <section class="feed" aria-labelledby="feed-title">
    <h1 id="feed-title">{{ t('admin.transactions.title') }}</h1>

    <form class="filters" role="search" @submit.prevent>
      <label>
        {{ t('admin.transactions.stream') }}
        <select v-model="filters.streamId">
          <option value="">{{ t('admin.transactions.allStreams') }}</option>
          <option v-for="s in streams.items" :key="s.id" :value="s.id">{{ s.title }}</option>
        </select>
      </label>
      <UiTextField
        v-model="filters.nickname"
        :label="t('admin.transactions.sender')"
        type="search"
        :placeholder="t('admin.transactions.senderPlaceholder')"
        :maxlength="20"
      />
      <p class="count" role="status" aria-live="polite">
        <template v-if="feed.total.value !== null">
          {{ plural('admin.transactions.count', feed.total.value) }}
        </template>
        <template v-else-if="feed.loading.value">{{ t('common.loading') }}</template>
      </p>
    </form>

    <p v-if="feed.error.value" role="alert" class="error">
      {{ message(feed.error.value) }}
      <UiButton size="sm" @click="feed.reset(filters)">{{ t('common.tryAgain') }}</UiButton>
    </p>

    <div
      class="table"
      role="table"
      :aria-label="t('admin.transactions.table')"
      :aria-rowcount="(feed.total.value ?? feed.rows.value.length) + 1"
    >
      <div class="row head" role="row" aria-rowindex="1">
        <span role="columnheader">{{ t('admin.transactions.columns.time') }}</span>
        <span role="columnheader">{{ t('admin.transactions.columns.stream') }}</span>
        <span role="columnheader">{{ t('admin.transactions.columns.sender') }}</span>
        <span role="columnheader">{{ t('admin.transactions.columns.gift') }}</span>
        <span role="columnheader" class="num">{{ t('admin.transactions.columns.coins') }}</span>
      </div>
      <div ref="scroller" class="scroller" data-testid="feed-scroller" tabindex="0">
        <p v-if="feed.total.value === 0" class="empty">{{ t('admin.transactions.empty') }}</p>
        <div class="spacer" :style="{ height: `${virtualizer.getTotalSize()}px` }">
          <div
            v-for="row in visibleRows"
            :key="row.tx.id"
            class="row"
            role="row"
            :aria-rowindex="row.index + 2"
            :style="{ transform: `translateY(${row.start}px)` }"
          >
            <span role="cell">{{ date(row.tx.createdAt, 'dateTime') }}</span>
            <span role="cell" dir="auto">{{ streams.titleById.get(row.tx.streamId) ?? '—' }}</span>
            <span role="cell"
              ><bdi>{{ row.tx.nickname }}</bdi></span
            >
            <span role="cell">
              <span aria-hidden="true">{{ giftIcon(row.tx.giftId) }}</span>
              {{ t(giftKey(row.tx.giftId)) }}
            </span>
            <span role="cell" class="num">{{ n(row.tx.amount) }}</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.feed {
  display: grid;
  gap: 12px;
}
h1 {
  margin: 0;
  font-size: 22px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: end;
}
.filters label {
  display: grid;
  gap: 4px;
  font-size: 13px;
}
.filters select {
  padding: 6px 8px;
  font: inherit;
}
.count {
  margin-block: 0 6px;
  margin-inline-start: auto;
  opacity: var(--ui-muted-opacity);
}
.error {
  color: var(--ui-danger);
}
.table {
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  overflow: hidden;
}
.scroller {
  position: relative;
  height: 60vh;
  min-height: 320px;
  overflow-y: auto;
}
.spacer {
  position: relative;
  width: 100%;
}
.row {
  display: grid;
  grid-template-columns: 140px minmax(120px, 2fr) minmax(100px, 1fr) 120px 72px;
  gap: 12px;
  align-items: center;
  height: 36px;
  padding: 0 12px;
  box-sizing: border-box;
  border-bottom: 1px solid var(--ui-divider);
  white-space: nowrap;
}
.scroller .row {
  position: absolute;
  inset-block-start: 0;
  inset-inline: 0;
}
.row span {
  overflow: hidden;
  text-overflow: ellipsis;
}
.head {
  font-weight: 600;
  font-size: 13px;
  background: color-mix(in srgb, currentColor 5%, transparent);
}
.num {
  text-align: end;
  font-variant-numeric: tabular-nums;
}
.empty {
  padding: 16px;
  opacity: var(--ui-muted-opacity);
}
.scroller:focus-visible {
  outline: 2px solid var(--ui-focus);
  outline-offset: -2px;
}
</style>
