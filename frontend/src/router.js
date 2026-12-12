import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { accessFor, READER, STAFF } from './access'

const routes = [
  { path: '/', redirect: '/books' },
  { path: '/login', name: 'login', component: () => import('./views/LoginView.vue'), meta: { guestOnly: true, title: 'Вход' } },
  { path: '/register', name: 'register', component: () => import('./views/RegisterView.vue'), meta: { guestOnly: true, title: 'Регистрация' } },
  { path: '/books', name: 'catalog', component: () => import('./views/CatalogView.vue'), meta: { title: 'Каталог' } },
  { path: '/books/new', name: 'book-new', component: () => import('./views/BookFormView.vue'), meta: { roles: STAFF, title: 'Новая книга' } },
  { path: '/books/:isbn', name: 'book', component: () => import('./views/BookView.vue'), props: true, meta: { title: 'Книга' } },
  { path: '/books/:isbn/edit', name: 'book-edit', component: () => import('./views/BookFormView.vue'), props: true, meta: { roles: STAFF, title: 'Правка книги' } },
  { path: '/loans', name: 'loans', component: () => import('./views/LoansView.vue'), meta: { roles: STAFF, title: 'Выдачи' } },
  { path: '/reports', name: 'reports', component: () => import('./views/ReportsView.vue'), meta: { roles: STAFF, title: 'Отчёты' } },
  { path: '/me/loans', name: 'my-loans', component: () => import('./views/MyLoansView.vue'), meta: { roles: READER, title: 'Мои книги' } },
  { path: '/forbidden', name: 'forbidden', component: () => import('./views/ForbiddenView.vue'), meta: { title: 'Нет доступа' } },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('./views/NotFoundView.vue'), meta: { title: 'Не найдено' } },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior: (to, from, saved) => saved ?? (to.path === from.path ? false : { top: 0 }),
})

router.beforeEach((to) => accessFor(to, useAuthStore()))
router.afterEach((to) => {
  document.title = `${to.meta.title ?? 'Библиотека'} — Библиотека`
})
