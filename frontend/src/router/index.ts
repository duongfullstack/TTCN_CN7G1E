import { createRouter, createWebHashHistory } from 'vue-router';
import LoginView from '../views/LoginView.vue';
import RegisterView from '../views/RegisterView.vue';
import DashboardView from '../views/DashboardView.vue';
import DeckDetailView from '../views/DeckDetailView.vue';
import PracticeView from '../views/PracticeView.vue';

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      redirect: '/dashboard',
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: { guestOnly: true },
    },
    {
      path: '/register',
      name: 'register',
      component: RegisterView,
      meta: { guestOnly: true },
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: DashboardView,
      meta: { requiresAuth: true },
    },
    {
      path: '/decks/:id',
      name: 'deck-detail',
      component: DeckDetailView,
      meta: { requiresAuth: true },
    },
    {
      path: '/decks/:id/practice',
      name: 'deck-practice',
      component: PracticeView,
      meta: { requiresAuth: true },
    },
  ],
});

router.beforeEach((to) => {
  const hasToken = Boolean(localStorage.getItem('flashlearn_token'));
  if (to.meta.requiresAuth && !hasToken) {
    return '/login';
  }
  if (to.meta.guestOnly && hasToken) {
    return '/dashboard';
  }
  return true;
});

export default router;
