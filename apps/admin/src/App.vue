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
const { t, locale } = useLocaleText();

async function signOut(): Promise<void> {
  disconnectSocket();
  session.logout();
  await router.replace({ name: 'login' });
}
</script>

<template>
  <header class="app-header">
    <nav :aria-label="t('admin.nav.label')">
      <RouterLink :to="{ name: 'home' }" class="brand">{{ t('admin.brand') }}</RouterLink>
      <template v-if="session.user">
        <RouterLink :to="{ name: 'home' }">{{ t('common.streams') }}</RouterLink>
        <RouterLink :to="{ name: 'transactions' }">{{ t('admin.nav.transactions') }}</RouterLink>
      </template>
    </nav>
    <div class="account">
      <template v-if="session.user">
        <bdi>{{ session.user.nickname }}</bdi>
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
nav {
  display: flex;
  gap: 16px;
  align-items: baseline;
}
nav a {
  color: inherit;
}
nav a.router-link-exact-active:not(.brand) {
  font-weight: 700;
}
.brand {
  font-weight: 700;
  text-decoration: none;
}
.account {
  display: flex;
  gap: 12px;
  align-items: center;
  font-size: 14px;
}
main {
  padding: 16px;
}
</style>
