<script setup lang="ts">
import { byTime, type ChatItem } from '@encore/client';
import { MESSAGE_MAX_LENGTH } from '@encore/domain';
import { useLocaleText } from '@encore/i18n';
import { ChatMessage, UiButton } from '@encore/ui';
import { computed, nextTick, ref, watch } from 'vue';

const props = defineProps<{
  items: readonly ChatItem[];
  status: 'loading' | 'ready' | 'error';
  /** Why sending is locked, or null. */
  blockedReason: string | null;
}>();

const emit = defineEmits<{ send: [text: string]; retry: [] }>();
const { t, n } = useLocaleText();

const list = ref<HTMLElement | null>(null);
const draft = ref('');
const atBottom = ref(true);
const hasUnseen = ref(false);
const remaining = computed(() => MESSAGE_MAX_LENGTH - draft.value.trim().length);
const canSend = computed(
  () => !props.blockedReason && draft.value.trim().length > 0 && remaining.value >= 0,
);

/** Stable across the pending → confirmed swap, so the line is not re-rendered. */
const keyOf = (item: ChatItem) => item.clientId ?? `${item.kind}:${item.id}`;

/** FR-CHAT-05: follow new lines only while the user is at the bottom. */
function onScroll(): void {
  const el = list.value;
  if (!el) return;
  atBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
  if (atBottom.value) hasUnseen.value = false;
}

function scrollToBottom(): void {
  const el = list.value;
  if (!el) return;
  el.scrollTop = el.scrollHeight;
  atBottom.value = true;
  hasUnseen.value = false;
}

/**
 * Something new arrived when the last line is newer than before. Not the list's length:
 * once the feed is full (200 lines) every new line drops the oldest, so the length stays
 * the same while messages keep coming.
 */
watch(
  () => props.items.at(-1),
  async (last, previous) => {
    if (!last || last === previous || (previous && byTime(last, previous) < 0)) return;
    await nextTick();
    if (atBottom.value) scrollToBottom();
    else hasUnseen.value = true;
  },
);

function submit(): void {
  if (!canSend.value) return;
  emit('send', draft.value);
  draft.value = '';
  void nextTick(scrollToBottom);
}
</script>

<template>
  <section class="chat" :aria-label="t('web.chat.region')">
    <div ref="list" class="list" data-testid="chat-list" @scroll="onScroll">
      <p v-if="status === 'loading'" role="status" class="note">{{ t('common.chat.loading') }}</p>
      <div v-else-if="status === 'error'" role="alert" class="note">
        <p>{{ t('common.chat.loadError') }}</p>
        <UiButton size="sm" @click="emit('retry')">{{ t('common.tryAgain') }}</UiButton>
      </div>
      <p v-else-if="items.length === 0" class="note">{{ t('web.chat.empty') }}</p>
      <ol v-else>
        <!-- Feed lines are immutable: an unchanged line is skipped without diffing it (ADR-006). -->
        <li v-for="item in items" :key="keyOf(item)" v-memo="[item]">
          <ChatMessage :item="item" />
        </li>
      </ol>
    </div>

    <button v-if="hasUnseen" type="button" class="new-messages" @click="scrollToBottom">
      {{ t('web.chat.newMessages') }}
    </button>

    <form class="composer" @submit.prevent="submit">
      <p v-if="blockedReason" class="blocked" role="status">{{ blockedReason }}</p>
      <label class="ui-visually-hidden" for="chat-input">{{ t('web.chat.label') }}</label>
      <input
        id="chat-input"
        v-model="draft"
        :disabled="!!blockedReason"
        autocomplete="off"
        dir="auto"
        :placeholder="t('web.chat.placeholder')"
        :aria-invalid="remaining < 0 ? 'true' : undefined"
        aria-describedby="chat-counter"
      />
      <span id="chat-counter" class="counter" :class="{ over: remaining < 0 }">
        {{ n(remaining) }}
      </span>
      <UiButton type="submit" variant="primary" :disabled="!canSend">{{
        t('web.chat.send')
      }}</UiButton>
    </form>
  </section>
</template>

<style scoped>
.chat {
  position: relative;
  display: grid;
  grid-template-rows: 1fr auto;
  height: 100%;
  min-height: 320px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
}
.list {
  overflow-y: auto;
  padding: 8px 12px;
}
ol {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.note {
  opacity: var(--ui-muted-opacity);
}
.new-messages {
  position: absolute;
  inset-inline: 0;
  bottom: 64px;
  width: max-content;
  margin-inline: auto;
  padding: 4px 12px;
  border: 1px solid var(--ui-border);
  border-radius: 999px;
  background: Canvas;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.new-messages:focus-visible {
  outline: 2px solid var(--ui-focus);
}
.composer {
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: 8px;
  align-items: center;
  padding: 8px;
  border-top: 1px solid var(--ui-border);
}
.composer input {
  padding: 8px 10px;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  background: transparent;
  color: inherit;
  font: inherit;
}
.composer input:focus-visible {
  outline: 2px solid var(--ui-focus);
}
.blocked {
  grid-column: 1 / -1;
  margin: 0;
  font-size: 13px;
  color: var(--ui-danger);
}
.counter {
  min-width: 3ch;
  font-size: 12px;
  text-align: end;
  opacity: var(--ui-muted-opacity);
}
.counter.over {
  color: var(--ui-danger);
  opacity: 1;
}
</style>
