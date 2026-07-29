import { createRouter, createWebHashHistory } from 'vue-router'
import { useAppStore } from '@/stores/app'

const router = createRouter({
  // Используем hash mode как в старом проекте
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      redirect: '/login',
    },
    {
      path: '/login',
      name: 'Login',
      component: () => import('@/views/LoginView.vue'),
    },
    {
      path: '/home',
      name: 'Home',
      component: () => import('@/views/HomeView.vue'),
      meta: { requiresAuth: true },
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/login',
    },
  ],
})

// Глобальный защитник маршрутов (auth guard)
router.beforeEach((to, _from, next) => {
  const store = useAppStore()

  // Если маршрут требует авторизации и токена нет
  if (to.meta.requiresAuth && !store.isAuthenticated) {
    next('/login')
  }
  // Если токен есть и пользователь на странице логина — перенаправляем на home
  else if (to.path === '/login' && store.isAuthenticated) {
    next('/home')
  }
  // Во всех остальных случаях разрешаем переход
  else {
    next()
  }
})

export { router }
export default router
