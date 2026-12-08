import { createPinia } from 'pinia';
import { createApp } from 'vue';
import App from './App.vue';
import { appI18n } from './i18n';
import { router } from './router';

const app = createApp(App).use(createPinia()).use(router).use(appI18n.plugin);

// The language (and its chunk) is ready before the first render, so Arabic never flashes LTR.
void appI18n.setLocale(appI18n.detectLocale()).finally(() => app.mount('#app'));
