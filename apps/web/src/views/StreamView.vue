<script setup lang="ts">
import { useLocaleText } from '@encore/i18n';
import { RouterLink } from 'vue-router';
import ChatPanel from '@/stream/ChatPanel.vue';
import GiftPanel from '@/stream/GiftPanel.vue';
import LeaderboardList from '@/stream/LeaderboardList.vue';
import { useViewerRoom } from '@/stream/useViewerRoom';

const props = defineProps<{ id: string }>();
const room = useViewerRoom(props.id);
const { t, plural, message } = useLocaleText();
</script>

<template>
  <div v-if="room.streamError.value" role="alert">
    <p>{{ message(room.streamError.value) }}</p>
    <RouterLink :to="{ name: 'home' }">{{ t('common.backToStreams') }}</RouterLink>
  </div>
  <div v-else class="stream">
    <p v-if="room.connection.value === 'reconnecting'" class="banner" role="status">
      {{ t('common.reconnecting') }}
    </p>

    <section class="stage" aria-labelledby="stream-title">
      <div class="player" aria-hidden="true">
        <span v-if="room.stream.value" class="on-air">
          {{ room.stream.value.isLive ? `● ${t('web.stream.live')}` : t('web.stream.offline') }}
        </span>
      </div>
      <div class="meta">
        <h1 id="stream-title" dir="auto">{{ room.stream.value?.title ?? t('common.loading') }}</h1>
        <p>
          <bdi>{{ room.stream.value?.streamerName }}</bdi>
          <span class="viewers" data-testid="viewer-count">
            {{ plural('common.viewers', room.viewers.value) }}
          </span>
        </p>
      </div>
      <div class="extras">
        <GiftPanel
          :balance="room.balance.value"
          :blocked-reason="room.blockedReason.value"
          @send="room.sendGift"
        />
        <LeaderboardList :entries="room.leaderboard.value" :my-id="room.myId.value" />
      </div>
    </section>

    <ChatPanel
      class="chat"
      :items="room.items.value"
      :status="room.chatStatus.value"
      :blocked-reason="room.blockedReason.value"
      @send="room.sendMessage"
      @retry="room.retryChat"
    />
  </div>
</template>

<style scoped>
.stream {
  display: grid;
  gap: 16px;
}
.banner {
  margin: 0;
  padding: 8px 12px;
  border-radius: var(--ui-radius);
  background: var(--ui-warning-soft);
  color: var(--ui-on-warning);
}
.player {
  display: grid;
  place-items: start;
  padding: 12px;
  aspect-ratio: 16 / 9;
  border-radius: var(--ui-radius);
  background: linear-gradient(135deg, #1d2939, #475467);
  color: var(--ui-on-strong);
}
.on-air {
  padding: 2px 8px;
  border-radius: 4px;
  background: rgb(0 0 0 / 0.4);
  font-size: 13px;
  font-weight: 700;
}
.meta h1 {
  margin: 12px 0 4px;
  font-size: 20px;
}
.meta p {
  margin: 0;
}
.viewers {
  margin-inline-start: 8px;
  opacity: var(--ui-muted-opacity);
}
.extras {
  display: grid;
  gap: 16px;
  margin-top: 16px;
}
.chat {
  height: 480px;
}
@media (min-width: 720px) {
  .extras {
    grid-template-columns: 2fr 1fr;
  }
}
/* FR-STREAM-02: chat to the right on wide screens, below the player on narrow ones. */
@media (min-width: 1024px) {
  .stream {
    grid-template-columns: minmax(0, 1fr) 360px;
    grid-template-rows: auto 1fr;
    height: calc(100vh - 90px);
  }
  .banner {
    grid-column: 1 / -1;
  }
  .chat {
    grid-row: 1 / span 2;
    grid-column: 2;
    height: auto;
  }
}
</style>
