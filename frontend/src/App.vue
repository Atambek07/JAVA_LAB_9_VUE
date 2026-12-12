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
          <button class="btn ghost small" type="button" @click="logout">Выйти</button>
        </template>
        <template v-else>
          <RouterLink class="menu-link" to="/register">Регистрация</RouterLink>
          <RouterLink class="btn small" to="/login">Войти</RouterLink>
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
.skip { position: absolute; left: -999px; top: 8px; background: var(--ink); color: #fff; padding: 8px 16px; z-index: 100; border-radius: var(--radius-s); }
.skip:focus { left: 8px; }

/* Шапка — полупрозрачный материал: контент прокручивается под ней, линия вместо тяжёлой плашки */
.masthead {
  position: sticky;
  top: 0;
  z-index: 20;
  background: rgba(245, 247, 250, 0.72);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  border-bottom: 1px solid var(--line);
}
.masthead-inner {
  width: min(1200px, 100% - 48px);
  margin: 0 auto;
  height: var(--header-h);
  display: flex;
  align-items: center;
  gap: 32px;
}

.brand { display: flex; align-items: center; gap: 12px; text-decoration: none; }
.brand-mark { display: flex; align-items: end; gap: 3px; height: 24px; }
.brand-mark i { width: 5px; border-radius: 1px; }
.brand-mark i:nth-child(1) { height: 18px; background: #b8862b; }
.brand-mark i:nth-child(2) { height: 24px; background: #2e7d5b; }
.brand-mark i:nth-child(3) { height: 15px; background: #c8342b; transform: rotate(-12deg); transform-origin: bottom; }
.brand-mark i:nth-child(4) { height: 21px; background: #1b2a4a; margin-left: 3px; }
.brand-name { font-family: var(--font-display); font-weight: 500; font-size: 17px; letter-spacing: -0.01em; }

.menu { display: flex; gap: 4px; flex: 1; }
.menu a {
  display: inline-flex;
  align-items: center;
  height: 36px;
  padding: 0 12px;
  border-radius: var(--radius-s);
  text-decoration: none;
  color: var(--ink-soft);
  font-size: 14px;
  font-weight: 500;
  transition: background-color var(--fast) var(--ease), color var(--fast) var(--ease);
}
.menu a:hover { color: var(--ink); background: rgba(236, 239, 244, 0.8); }
/* активный пункт — шаг поверхности и тонкая линия, без цветной заливки */
.menu a.router-link-active { color: var(--ink); background: var(--card); box-shadow: inset 0 0 0 1px var(--line), var(--shadow-s); }

.account { display: flex; align-items: center; gap: 12px; }
.who { display: grid; line-height: 1.25; text-align: right; }
.who strong { font-size: 14px; font-weight: 500; }
.who small { color: var(--ink-muted); font-size: 12px; }
/* живой статус WebSocket: точка, без надписей и свечения */
.live { width: 8px; height: 8px; border-radius: 50%; background: var(--line-strong); transition: background-color var(--medium) var(--ease); }
.live.online { background: var(--spine); }
.live.connecting { background: var(--brass); }

.menu-link { color: var(--ink-soft); font-size: 14px; font-weight: 500; text-decoration: none; }
.menu-link:hover { color: var(--ink); }

main { min-height: calc(100vh - var(--header-h)); }

@media (prefers-reduced-transparency: reduce) {
  .masthead { background: var(--paper); backdrop-filter: none; -webkit-backdrop-filter: none; }
}

@media (max-width: 820px) {
  .masthead-inner { flex-wrap: wrap; height: auto; gap: 8px 16px; padding: 12px 0 8px; width: calc(100% - 32px); }
  .menu { order: 3; flex-basis: 100%; overflow-x: auto; }
  .account { margin-left: auto; }
  .who small { display: none; }
}
</style>
