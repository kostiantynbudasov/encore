<script setup lang="ts">
import type { LeaderboardEntryDto } from '@encore/contracts';
import { useLocaleText } from '@encore/i18n';

defineProps<{ entries: LeaderboardEntryDto[]; myId?: string }>();
const { t, n } = useLocaleText();
</script>

<template>
  <section aria-labelledby="leaderboard-title">
    <h2 id="leaderboard-title">{{ t('web.leaderboard.title') }}</h2>
    <p v-if="entries.length === 0" class="empty">{{ t('web.leaderboard.empty') }}</p>
    <ol v-else>
      <li v-for="entry in entries" :key="entry.userId" :class="{ me: entry.userId === myId }">
        <bdi>{{ entry.nickname }}</bdi>
        <span class="total">{{ n(entry.total) }}</span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
h2 {
  margin: 0 0 8px;
  font-size: 16px;
}
ol {
  display: grid;
  gap: 4px;
  margin: 0;
  padding-inline-start: 20px;
}
li bdi {
  margin-inline-end: 8px;
}
/* A logical float: the total sits at the line's end in either direction, and the
   list keeps its numbers (a flex item would lose its marker). */
.total {
  float: inline-end;
  font-variant-numeric: tabular-nums;
}
.me bdi {
  font-weight: 700;
}
.empty {
  margin: 0;
  opacity: var(--ui-muted-opacity);
}
</style>
