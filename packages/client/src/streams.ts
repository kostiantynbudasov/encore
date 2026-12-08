import type { StreamDto } from '@encore/contracts';
import type { UserMessage } from '@encore/i18n';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import { toUserMessage } from './errors';
import { apiGet } from './http';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/** FR-STREAM-01 with the loading, empty and error states of FR-ERR-03. */
export const useStreamsStore = defineStore('streams', () => {
  const items = ref<StreamDto[]>([]);
  const status = ref<LoadStatus>('idle');
  /** Translated where it is shown, so it follows a language switch. */
  const error = ref<UserMessage | null>(null);
  const titleById = computed(() => new Map(items.value.map((s) => [s.id, s.title])));

  async function load(): Promise<void> {
    status.value = 'loading';
    error.value = null;
    try {
      items.value = await apiGet<StreamDto[]>('/streams');
      status.value = 'ready';
    } catch (e) {
      error.value = toUserMessage(e);
      status.value = 'error';
    }
  }

  return { items, status, error, titleById, load };
});
