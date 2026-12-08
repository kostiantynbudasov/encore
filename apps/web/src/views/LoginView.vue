<script setup lang="ts">
import { redirectTarget, toUserMessage } from '@encore/client';
import { isValidNickname, STARTING_BALANCE } from '@encore/domain';
import { type UserMessage, useLocaleText } from '@encore/i18n';
import { UiButton, UiTextField } from '@encore/ui';
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const router = useRouter();
const route = useRoute();
const { t, plural, message } = useLocaleText();

const nickname = ref('');
const submitted = ref(false);
const submitting = ref(false);
const serverError = ref<UserMessage | null>(null);
const nicknameRule = computed(() => t('common.validation.NICKNAME'));

const invalid = computed(() => !isValidNickname(nickname.value.trim()));

/** FR-AUTH-01: an invalid nickname never reaches the API. */
async function submit(): Promise<void> {
  submitted.value = true;
  serverError.value = null;
  if (invalid.value) return;
  submitting.value = true;
  try {
    await session.login({ nickname: nickname.value.trim() });
    await router.replace(redirectTarget(route.query.redirect));
  } catch (e) {
    serverError.value = toUserMessage(e);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <section class="login" aria-labelledby="login-title">
    <h1 id="login-title">{{ t('web.login.title') }}</h1>
    <p>{{ t('web.login.intro', { coins: plural('ui.coins', STARTING_BALANCE) }) }}</p>
    <form novalidate @submit.prevent="submit">
      <UiTextField
        v-model="nickname"
        :label="t('common.nickname')"
        autocomplete="username"
        :maxlength="20"
        :hint="nicknameRule"
        :error="submitted && invalid ? nicknameRule : null"
      />
      <p v-if="serverError" role="alert" class="error">{{ message(serverError) }}</p>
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
