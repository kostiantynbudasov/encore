import { defineStore } from 'pinia';
import { ref } from 'vue';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error';
}

const VISIBLE = 3;
const TTL_MS = 4_000;

export const useToastsStore = defineStore('toasts', () => {
  const items = ref<Toast[]>([]);
  let nextId = 1;

  function dismiss(id: number): void {
    items.value = items.value.filter((t) => t.id !== id);
  }

  function show(text: string, kind: Toast['kind'] = 'info'): void {
    const id = nextId++;
    items.value = [...items.value.slice(-(VISIBLE - 1)), { id, text, kind }];
    setTimeout(() => dismiss(id), TTL_MS);
  }

  return { items, show, dismiss, error: (text: string) => show(text, 'error') };
});
