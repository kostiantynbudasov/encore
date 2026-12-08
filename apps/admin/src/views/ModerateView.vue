<script setup lang="ts">
import { BAN_MINUTES_MAX } from '@encore/domain';
import { useLocaleText } from '@encore/i18n';
import { ChatMessage, UiButton } from '@encore/ui';
import { computed, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useModerationRoom } from '@/moderation/useModerationRoom';

const props = defineProps<{ id: string }>();
const room = useModerationRoom(props.id);
const banTarget = room.banTarget;

const { t, plural, message } = useLocaleText();

const BAN_OPTIONS = computed(() => [
  { minutes: 5, label: plural('admin.moderate.minutes', 5) },
  { minutes: 15, label: plural('admin.moderate.minutes', 15) },
  { minutes: 60, label: plural('admin.moderate.hours', 1) },
  { minutes: BAN_MINUTES_MAX, label: plural('admin.moderate.hours', BAN_MINUTES_MAX / 60) },
]);
const banMinutes = ref(15);
</script>

<template>
  <div v-if="room.streamError.value" role="alert">
    <p>{{ message(room.streamError.value) }}</p>
    <RouterLink :to="{ name: 'home' }">{{ t('common.backToStreams') }}</RouterLink>
  </div>
  <section v-else class="moderate" aria-labelledby="moderate-title">
    <header>
      <h1 id="moderate-title" dir="auto">
        {{ room.stream.value?.title ?? t('common.loading') }}
      </h1>
      <p>
        <bdi>{{ room.stream.value?.streamerName }}</bdi> ·
        {{ plural('common.viewers', room.viewers.value) }}
        <span v-if="room.connection.value !== 'connected'" role="status" class="offline">
          · {{ t('common.reconnecting') }}
        </span>
      </p>
    </header>

    <form v-if="banTarget" class="ban" @submit.prevent="room.ban(banMinutes)">
      <!-- A slot, not string concatenation: word order differs between languages. -->
      <i18n-t keypath="admin.moderate.banFor" tag="span">
        <template #name>
          <strong
            ><bdi>{{ banTarget.nickname }}</bdi></strong
          >
        </template>
      </i18n-t>
      <label class="ui-visually-hidden" for="ban-minutes">{{ t('admin.moderate.duration') }}</label>
      <select id="ban-minutes" v-model.number="banMinutes">
        <option v-for="o in BAN_OPTIONS" :key="o.minutes" :value="o.minutes">{{ o.label }}</option>
      </select>
      <UiButton type="submit" variant="danger" size="sm">{{ t('admin.moderate.ban') }}</UiButton>
      <UiButton size="sm" variant="ghost" @click="banTarget = null">{{
        t('common.cancel')
      }}</UiButton>
    </form>

    <p v-if="room.chatStatus.value === 'loading'" role="status">{{ t('common.chat.loading') }}</p>
    <p v-else-if="room.chatStatus.value === 'error'" role="alert">
      {{ t('common.chat.loadError') }}
    </p>
    <p v-else-if="room.isEmpty.value">{{ t('common.chat.empty') }}</p>
    <ol v-else class="feed" :aria-label="t('admin.moderate.feed')">
      <li v-for="item in room.items.value" :key="`${item.kind}:${item.id}`">
        <ChatMessage :item="item">
          <template v-if="room.canModerate(item)" #actions>
            <UiButton
              size="sm"
              variant="danger"
              :aria-label="t('admin.moderate.deleteLabel', { name: item.nickname })"
              @click="room.deleteMessage(item.id)"
            >
              {{ t('admin.moderate.delete') }}
            </UiButton>
            <UiButton
              size="sm"
              :aria-label="t('admin.moderate.banLabel', { name: item.nickname })"
              @click="banTarget = { userId: item.userId, nickname: item.nickname }"
            >
              {{ t('admin.moderate.ban') }}
            </UiButton>
          </template>
        </ChatMessage>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.moderate {
  max-width: 820px;
}
header h1 {
  margin: 0 0 4px;
  font-size: 22px;
}
header p {
  margin: 0 0 16px;
  opacity: var(--ui-muted-opacity);
}
.offline {
  color: var(--ui-danger);
}
.ban {
  position: sticky;
  top: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
  padding: 10px 12px;
  border-radius: var(--ui-radius);
  background: var(--ui-danger-soft);
}
select {
  padding: 4px 6px;
  font: inherit;
}
.feed {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
</style>
