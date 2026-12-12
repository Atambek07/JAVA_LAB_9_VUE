<script setup>
// Корневой компонент: общий макет всех страниц (задание 1) — шапка с меню по ролям,
// место для текущей страницы (<RouterView>) и всплывающие уведомления.
import { watch } from 'vue'
import { RouterLink, RouterView, useRouter } from 'vue-router'
import { useAuthStore } from './stores/auth'
import { useNoticesStore } from './stores/notices'
import { useRealtimeStore } from './stores/realtime'
import { api } from './api/library'
import { daysUntil, formatDate } from './utils/dates'
import NoticeStack from './components/NoticeStack.vue'

const auth = useAuthStore()
const notices = useNoticesStore()
const realtime = useRealtimeStore()
const router = useRouter()

const roleNames = { READER: 'читатель', LIBRARIAN: 'библиотекарь', ADMIN: 'администратор' }

async function logout() {
  await realtime.disconnect()
  await auth.logout()
  router.push({ name: 'login' })
}

// Доп. задание: читатель получает личные напоминания по WebSocket (/user/queue/notifications),
// а при входе — список книг, которые нужно вернуть в ближайшие 2 дня (если его не было онлайн).
let stopNotifications = null
watch(
  () => auth.isAuthenticated && auth.isReader,
  async (isReader) => {
    stopNotifications?.()
    stopNotifications = null
    if (!isReader) return
    stopNotifications = realtime.on('/user/queue/notifications', (note) => notices.push(note.text, 'info', 12000))
    try {
      for (const loan of await api.myLoans()) {
        const left = loan.returnedOn ? null : daysUntil(loan.dueOn)
        if (left !== null && left >= 0 && left <= 2) {
          notices.push(`Вернуть до ${formatDate(loan.dueOn)}: «${loan.title}»`, 'info', 12000)
        }
      }
    } catch {
      // напоминания не важнее работы страницы
    }
  },
  { immediate: true },
)

// После входа — одно WebSocket-подключение на всё приложение (индикатор в шапке).
// Сеанс истёк (refresh-токен тоже) — отключаемся и идём на страницу входа с пояснением.
watch(
  () => auth.isAuthenticated,
  (now, before) => {
    if (now) realtime.connect()
    if (before && !now) {
      realtime.disconnect()
      router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } })
    }
  },
  { immediate: true },
)
</script>

<template>
  <a class="skip" href="#main">К содержимому</a>
  <header class="masthead">
    <div class="masthead-inner">
      <RouterLink to="/books" class="brand" aria-label="Библиотека — каталог">
        <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="brand-name">Библиотека</span>
      </RouterLink>

      <nav class="menu" aria-label="Основное меню">
        <RouterLink to="/books">Каталог</RouterLink>
        <template v-if="auth.isStaff">
          <RouterLink to="/loans">Выдачи</RouterLink>
          <RouterLink to="/reports">Отчёты</RouterLink>
        </template>
        <RouterLink v-if="auth.isReader" to="/me/loans">Мои книги</RouterLink>
      </nav>

      <div class="account">
        <template v-if="auth.isAuthenticated">
          <span class="live" :class="realtime.status" :title="`Обновления в реальном времени: ${realtime.status}`"></span>
          <span class="who">
            <strong>{{ auth.username }}</strong>
            <small>{{ auth.roles.map((r) => roleNames[r] ?? r).join(', ') }}</small>
          </span>
          <button class="btn ghost small on-ink" type="button" @click="logout">Выйти</button>
        </template>
        <template v-else>
          <RouterLink class="btn ghost small on-ink" to="/register">Регистрация</RouterLink>
          <RouterLink class="btn small brass" to="/login">Войти</RouterLink>
        </template>
      </div>
    </div>
  </header>

  <main id="main">
    <RouterView />
  </main>

  <NoticeStack />
</template>

<style scoped>
.skip { position: absolute; left: -999px; top: 0.5rem; background: var(--brass); color: var(--ink); padding: 0.5rem 1rem; z-index: 100; border-radius: 4px; }
.skip:focus { left: 0.5rem; }

.masthead { background: var(--ink); color: #fff; position: sticky; top: 0; z-index: 20; }
.masthead-inner {
  width: min(1180px, 100% - 2.5rem);
  margin: 0 auto;
  min-height: 68px;
  display: flex;
  align-items: center;
  gap: 2rem;
}

.brand { display: flex; align-items: center; gap: 0.7rem; text-decoration: none; }
.brand-mark { display: flex; align-items: end; gap: 3px; height: 28px; }
.brand-mark i { width: 6px; border-radius: 1px; }
.brand-mark i:nth-child(1) { height: 22px; background: #e9d8a6; }
.brand-mark i:nth-child(2) { height: 28px; background: #2e7d5b; }
.brand-mark i:nth-child(3) { height: 18px; background: #c8342b; transform: rotate(-12deg); transform-origin: bottom; }
.brand-mark i:nth-child(4) { height: 25px; background: #b8862b; margin-left: 3px; }
.brand-name { font-family: var(--font-display); font-weight: 600; font-size: 1.1rem; }

.menu { display: flex; gap: 0.3rem; flex: 1; }
.menu a {
  padding: 0.45rem 0.8rem;
  border-radius: 999px;
  text-decoration: none;
  color: rgba(255, 255, 255, 0.78);
  font-weight: 500;
}
.menu a:hover { color: #fff; background: rgba(255, 255, 255, 0.08); }
.menu a.router-link-active { color: var(--ink); background: #e9d8a6; }

.account { display: flex; align-items: center; gap: 0.8rem; }
.who { display: grid; line-height: 1.2; text-align: right; }
.who small { color: rgba(255, 255, 255, 0.6); font-size: 0.78rem; }
.live { width: 9px; height: 9px; border-radius: 50%; background: rgba(255, 255, 255, 0.3); }
.live.online { background: #5fc296; box-shadow: 0 0 0 4px rgba(95, 194, 150, 0.2); }
.live.connecting { background: #e9d8a6; }

.btn.on-ink { color: #fff; border-color: rgba(255, 255, 255, 0.4); }
.btn.on-ink:hover { background: rgba(255, 255, 255, 0.1); }
.btn.brass { background: #e9d8a6; border-color: #e9d8a6; color: var(--ink); }
.btn.brass:hover { background: #f1e5c2; }

main { min-height: calc(100vh - 68px); }

@media (max-width: 820px) {
  .masthead-inner { flex-wrap: wrap; gap: 0.6rem 1rem; padding: 0.7rem 0; }
  .menu { order: 3; flex-basis: 100%; overflow-x: auto; }
  .account { margin-left: auto; }
  .who small { display: none; }
}
</style>
