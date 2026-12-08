import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';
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

describe('LoginView', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    localStorage.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('[FR-AUTH-01] an invalid nickname shows a hint and never calls the API', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const router = makeRouter();
    await router.push('/login');
    const wrapper = mount(LoginView, { global: { plugins: [router] } });
    await wrapper.get('input').setValue('a b');
    await wrapper.get('form').trigger('submit');
    expect(fetch).not.toHaveBeenCalled();
    expect(wrapper.get('input').attributes('aria-invalid')).toBe('true');
  });

  it('[FR-AUTH-01][FR-AUTH-02] signs in, stores the token and opens the stream list', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              token: 'tok',
              user: {
                id: 'u1',
                nickname: 'alice',
                role: 'viewer',
                balance: 1000,
                bannedUntil: null,
              },
            }),
            { status: 200 },
          ),
      ),
    );
    const router = makeRouter();
    await router.push('/login');
    const wrapper = mount(LoginView, { global: { plugins: [router] } });
    await wrapper.get('input').setValue('alice');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(localStorage.getItem('encore.token')).toBe('tok');
    expect(useSessionStore().user?.balance).toBe(1000);
    expect(router.currentRoute.value.path).toBe('/');
  });
});
