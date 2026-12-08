import { createAuthGuard } from '@encore/client';
import { createRouter, createWebHistory } from 'vue-router';
import { useSessionStore } from '@/stores/session';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { public: true },
    },
    { path: '/', name: 'home', component: () => import('@/views/StreamsView.vue') },
    {
      path: '/streams/:id',
      name: 'stream',
      component: () => import('@/views/StreamView.vue'),
      props: true,
    },
  ],
});

router.beforeEach(createAuthGuard(useSessionStore));
