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
      name: 'moderate',
      component: () => import('@/views/ModerateView.vue'),
      props: true,
    },
    {
      path: '/transactions',
      name: 'transactions',
      component: () => import('@/views/TransactionsView.vue'),
    },
  ],
});

/** FR-AUTH-03: Admin is for signed-in moderators only. */
router.beforeEach(createAuthGuard(useSessionStore, 'moderator'));
