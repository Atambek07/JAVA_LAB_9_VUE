<script setup>
// Регистрация читателя (ЛР 6): POST /api/auth/register создаёт читателя с номером билета
// и учётную запись READER в одной транзакции. Правила те же, что проверяет сервер.
import { reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '../api/library'
import { useAuthStore } from '../stores/auth'
import { useNoticesStore } from '../stores/notices'

const router = useRouter()
const auth = useAuthStore()
const notices = useNoticesStore()

const form = reactive({ username: '', password: '', fullName: '', category: 'STUDENT' })
const errors = ref({})
const error = ref(null)
const busy = ref(false)

const categories = [
  { value: 'STUDENT', label: 'Студент', hint: '3 книги на 14 дней' },
  { value: 'TEACHER', label: 'Преподаватель', hint: '10 книг на 30 дней' },
  { value: 'GUEST', label: 'Гость', hint: '1 книга на 7 дней' },
]

function validate() {
  const e = {}
  if (!/^[A-Za-z0-9._-]{3,50}$/.test(form.username)) e.username = '3–50 символов: латинские буквы, цифры, точка, дефис, подчёркивание'
  if (!/^(?=.*\p{L})(?=.*\d).{8,}$/u.test(form.password)) e.password = 'Не менее 8 символов, буквы и цифры'
  if (!form.fullName.trim()) e.fullName = 'Укажите имя и фамилию'
  errors.value = e
  return Object.keys(e).length === 0
}

async function submit() {
  error.value = null
  if (!validate()) return
  busy.value = true
  try {
    const account = await api.register({ ...form, fullName: form.fullName.trim() })
    await auth.login(form.username, form.password)
    notices.push(`Читательский билет ${account.cardNumber} создан`, 'success', 10000)
    router.replace('/books')
  } catch (e) {
    errors.value = e.fieldErrors ?? {}
    if (e.status === 409) errors.value = { username: e.message }
    else if (!Object.keys(errors.value).length) error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="page narrow">
    <form class="panel register" @submit.prevent="submit" novalidate>
      <h1>Читательский билет</h1>
      <p class="lead">После регистрации вы сразу войдёте и увидите свои книги и сроки возврата</p>

      <div v-if="error" class="alert error" role="alert">{{ error }}</div>

      <label class="field">
        <span>Имя и фамилия</span>
        <input v-model="form.fullName" class="input" autocomplete="name" :aria-invalid="!!errors.fullName" />
        <small v-if="errors.fullName" class="field-error">{{ errors.fullName }}</small>
      </label>

      <fieldset class="categories">
        <legend>Категория</legend>
        <label v-for="c in categories" :key="c.value" class="category" :class="{ chosen: form.category === c.value }">
          <input v-model="form.category" type="radio" name="category" :value="c.value" />
          <strong>{{ c.label }}</strong>
          <small>{{ c.hint }}</small>
        </label>
      </fieldset>

      <label class="field">
        <span>Имя пользователя</span>
        <input v-model="form.username" class="input" autocomplete="username" :aria-invalid="!!errors.username" />
        <small v-if="errors.username" class="field-error">{{ errors.username }}</small>
      </label>
      <label class="field">
        <span>Пароль</span>
        <input v-model="form.password" class="input" type="password" autocomplete="new-password" :aria-invalid="!!errors.password" />
        <small v-if="errors.password" class="field-error">{{ errors.password }}</small>
      </label>

      <button class="btn" type="submit" :disabled="busy">{{ busy ? 'Создаём билет…' : 'Получить билет' }}</button>
      <p class="muted">Уже есть билет? <RouterLink to="/login">Войдите</RouterLink></p>
    </form>
  </div>
</template>

<style scoped>
.narrow { width: min(560px, 100% - 48px); }
.register { display: grid; gap: 20px; }
.register .lead { margin-top: -8px; }
.categories { border: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.categories legend { font-weight: 500; font-size: 14px; margin-bottom: 8px; }
.category {
  position: relative;
  display: grid;
  gap: 4px;
  padding: 12px;
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-s);
  cursor: pointer;
  transition: background-color var(--fast) var(--ease), border-color var(--fast) var(--ease);
}
.category:hover { background: var(--paper); }
.category input { position: absolute; opacity: 0; }
.category strong { font-weight: 500; font-size: 14px; }
.category small { color: var(--ink-muted); font-size: 12px; }
.category.chosen { border-color: var(--ink); background: var(--raised); }
.category:focus-within { outline: 2px solid var(--brass); outline-offset: 2px; }
.register .btn { min-height: 44px; }
@media (max-width: 520px) { .categories { grid-template-columns: 1fr; } }
</style>
