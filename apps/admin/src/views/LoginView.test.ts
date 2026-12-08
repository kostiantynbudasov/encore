import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import LoginView from './LoginView.vue';

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/login', component: LoginView },
      { path: '/', name: 'home', component: { template: '<p>home</p>' } },
    ],
  });
}

describe('Admin LoginView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('[FR-AUTH-03] sends nickname and access code to the moderator endpoint', async () => {
    const fetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            token: 'mod-token',
            user: {
              id: 'm',
              nickname: 'moderator',
              role: 'moderator',
              balance: 0,
              bannedUntil: null,
            },
          }),
        ),
    );
    vi.stubGlobal('fetch', fetch);
    const router = makeRouter();
    await router.push('/login');
    const wrapper = mount(LoginView, { global: { plugins: [router] } });
    await wrapper.get('input[autocomplete="username"]').setValue('moderator');
    await wrapper.get('input[type="password"]').setValue('secret');
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(fetch).toHaveBeenCalledWith(
      '/api/auth/moderator-login',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(localStorage.getItem('encore.admin.token')).toBe('mod-token');
    expect(router.currentRoute.value.path).toBe('/');
  });

  it('[FR-AUTH-03] explains a refused sign-in', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(JSON.stringify({ code: 'FORBIDDEN', message: 'x', requestId: 'r' }), {
            status: 403,
          }),
      ),
    );
    const router = makeRouter();
    await router.push('/login');
    const wrapper = mount(LoginView, { global: { plugins: [router] } });
    await wrapper.get('input[autocomplete="username"]').setValue('alice');
    await wrapper.get('input[type="password"]').setValue('nope');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toBe('Wrong moderator nickname or access code.');
  });
});
