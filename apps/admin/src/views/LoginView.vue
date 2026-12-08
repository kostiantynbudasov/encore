<script setup lang="ts">
import { ApiError, redirectTarget, toUserMessage } from '@encore/client';
import { isValidNickname } from '@encore/domain';
import { type UserMessage, useLocaleText } from '@encore/i18n';
import { UiButton, UiTextField } from '@encore/ui';
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const router = useRouter();
const route = useRoute();
const { t, message } = useLocaleText();

const nickname = ref('');
const accessCode = ref('');
const submitting = ref(false);
const error = ref<UserMessage | null>(null);

/** FR-AUTH-03. */
async function submit(): Promise<void> {
  error.value = null;
  if (!isValidNickname(nickname.value.trim()) || !accessCode.value) {
    error.value = { key: 'admin.login.missing' };
    return;
  }
  submitting.value = true;
  try {
    await session.login({ nickname: nickname.value.trim(), accessCode: accessCode.value });
    await router.replace(redirectTarget(route.query.redirect));
  } catch (e) {
    // Deliberately does not say which of the two was wrong.
    error.value =
      e instanceof ApiError && e.body.code === 'FORBIDDEN'
        ? { key: 'admin.login.wrong' }
        : toUserMessage(e);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section class="login" aria-labelledby="login-title">
    <h1 id="login-title">{{ t('admin.login.title') }}</h1>
    <form novalidate @submit.prevent="submit">
      <UiTextField
        v-model="nickname"
        :label="t('common.nickname')"
        autocomplete="username"
        :maxlength="20"
      />
      <UiTextField
        v-model="accessCode"
        :label="t('admin.login.accessCode')"
        type="password"
        autocomplete="current-password"
      />
      <p v-if="error" role="alert" class="error">{{ message(error) }}</p>
      <UiButton type="submit" variant="primary" :disabled="submitting">
        {{ submitting ? t('common.signingIn') : t('common.signIn') }}
      </UiButton>
    </form>
  </section>
</template>

<style scoped>
.login {
  max-width: 360px;
  margin: 48px auto;
}
form {
  display: grid;
  gap: 12px;
}
.error {
  margin: 0;
  color: var(--ui-danger);
}
</style>
