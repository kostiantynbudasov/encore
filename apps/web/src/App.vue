<script setup lang="ts">
import { disconnectSocket, useToastsStore } from '@encore/client';
import { useLocaleText } from '@encore/i18n';
import { LocaleSelect, ToastStack, UiButton } from '@encore/ui';
import { appI18n } from '@/i18n';
import { RouterLink, RouterView, useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const toasts = useToastsStore();
const router = useRouter();
const { t, plural, locale } = useLocaleText();

/** FR-AUTH-04. */
async function signOut(): Promise<void> {
  disconnectSocket();
  session.logout();
  await router.replace({ name: 'login' });
}
</script>

<template>
  <header class="app-header">
    <RouterLink :to="{ name: 'home' }" class="brand">Encore</RouterLink>
    <div class="account">
      <template v-if="session.user">
        <bdi>{{ session.user.nickname }}</bdi>
        <span class="balance" data-testid="balance">
          {{ plural('ui.coins', session.user.balance) }}
        </span>
        <UiButton size="sm" @click="signOut">{{ t('common.signOut') }}</UiButton>
      </template>
      <LocaleSelect :model-value="locale" @update:model-value="appI18n.setLocale" />
    </div>
  </header>
  <main>
    <RouterView />
  </main>
  <ToastStack :toasts="toasts.items" @dismiss="toasts.dismiss" />
</template>

<style>
.app-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--ui-border);
}
.brand {
  font-weight: 700;
  color: inherit;
  text-decoration: none;
}
.account {
  display: flex;
  gap: 12px;
  align-items: center;
  font-size: 14px;
}
.balance {
  font-weight: 600;
}
main {
  padding: 16px;
}
</style>
