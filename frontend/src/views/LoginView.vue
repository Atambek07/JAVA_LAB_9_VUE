<script setup>
// Вход: POST /api/auth/login → accessToken (JWT, 15 мин) и refreshToken (7 дней).
import { ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()

const username = ref('')
const password = ref('')
const error = ref(auth.reason)
const busy = ref(false)

async function submit() {
  error.value = null
  busy.value = true
  try {
    await auth.login(username.value.trim(), password.value)
    // вернуть туда, куда человек шёл до входа (только внутренний адрес)
    const target = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/') ? route.query.redirect : '/books'
    router.replace(target)
  } catch (e) {
    // неверное имя и неверный пароль сервер не различает — и мы тоже
    error.value = e.status === 401 ? 'Неверное имя пользователя или пароль.' : e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="auth">
    <div class="auth-art" aria-hidden="true">
      <p class="auth-quote">Книги ждут своих читателей</p>
      <div class="auth-shelf">
        <i v-for="n in 14" :key="n" :class="`c${n % 5}`" :style="{ height: `${60 + ((n * 37) % 40)}%` }"></i>
      </div>
    </div>

    <form class="auth-form" @submit.prevent="submit" novalidate>
      <h1>Вход</h1>
      <p class="lead">Читатели видят свои книги и сроки, библиотекари выдают и принимают книги</p>

      <div v-if="error" class="alert error" role="alert">{{ error }}</div>

      <label class="field">
        <span>Имя пользователя</span>
        <input v-model="username" class="input" autocomplete="username" required autofocus />
      </label>
      <label class="field">
        <span>Пароль</span>
        <input v-model="password" class="input" type="password" autocomplete="current-password" required />
      </label>

      <button class="btn" type="submit" :disabled="busy || !username || !password">{{ busy ? 'Входим…' : 'Войти' }}</button>
      <p class="muted">Нет читательского билета? <RouterLink to="/register">Зарегистрируйтесь</RouterLink></p>
    </form>
  </section>
</template>

<style scoped>
.auth {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  min-height: calc(100vh - var(--header-h));
}
/* яркое место экрана: полка с корешками; всё остальное — спокойное */
.auth-art {
  background: var(--ink);
  color: #fff;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 64px 48px 0;
  overflow: hidden;
}
.auth-quote {
  font-family: var(--font-display);
  font-size: clamp(32px, 4.2vw, 56px);
  font-weight: 500;
  line-height: 1.05;
  letter-spacing: -0.03em;
  max-width: 12ch;
}
.auth-shelf {
  display: flex;
  align-items: end;
  gap: 6px;
  height: 46%;
  border-bottom: 12px solid #8a5a1e;
}
.auth-shelf i {
  flex: 1;
  border-radius: 3px 3px 0 0;
  background: #e9d8a6;
  box-shadow: inset -4px 0 0 rgba(0, 0, 0, 0.18), inset 0 12px 0 -8px rgba(255, 255, 255, 0.12);
}
.auth-shelf i.c1 { background: #2e7d5b; }
.auth-shelf i.c2 { background: #c8342b; }
.auth-shelf i.c3 { background: #33507a; }
.auth-shelf i.c4 { background: #b8862b; }
.auth-shelf i:nth-child(6) { transform: rotate(-9deg); transform-origin: bottom left; }

.auth-form {
  align-self: center;
  justify-self: center;
  width: min(400px, 100% - 48px);
  display: grid;
  gap: 20px;
  padding: 48px 0;
}
.auth-form .lead { margin-top: -8px; }
.auth-form .btn { min-height: 44px; }

@media (max-width: 820px) {
  .auth { grid-template-columns: 1fr; }
  .auth-art { padding: 32px 24px 0; min-height: 220px; }
  .auth-shelf { height: 88px; }
}
</style>
