<script setup>
// Задание 3: формы добавления (/books/new) и правки (/books/:isbn/edit), только персоналу.
// Ошибки — под полями (свои проверки + ответ сервера 400), введённое не теряется,
// после сохранения — переход на карточку и одноразовое сообщение (как PRG + flash).
// Конфликт версий (@Version, ЛР 5): сервер отвечает 409 — предлагаем загрузить свежие данные.
import { computed, reactive, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '../api/library'
import { useNoticesStore } from '../stores/notices'

const props = defineProps({ isbn: { type: String, default: null } })
const router = useRouter()
const notices = useNoticesStore()

const editing = computed(() => Boolean(props.isbn))
const form = reactive({ isbn: '', title: '', authors: '', year: new Date().getFullYear(), copies: 1, version: 0 })
const errors = ref({})
const error = ref(null)
const conflict = ref(false)
const busy = ref(false)
const ready = ref(!props.isbn)

async function loadBook() {
  if (!props.isbn) return
  const book = await api.book(props.isbn)
  Object.assign(form, { ...book, authors: book.authors.join(', '), copies: book.totalCopies })
  conflict.value = false
  error.value = null
  ready.value = true
}
watch(() => props.isbn, () => loadBook().catch((e) => (error.value = e.message)), { immediate: true })

const authorList = computed(() => form.authors.split(',').map((a) => a.trim()).filter(Boolean))

function validate() {
  const e = {}
  if (!editing.value && !/^(\d{9}[\dXx]|\d{13})$/.test(form.isbn.replace(/[-\s]/g, ''))) e.isbn = 'ISBN — 10 или 13 цифр, дефисы можно'
  if (!form.title.trim()) e.title = 'Укажите название'
  if (!editing.value && authorList.value.length === 0) e.authors = 'Укажите хотя бы одного автора'
  if (!Number.isInteger(form.year) || form.year < 1450 || form.year > 2200) e.year = 'Год от 1450 до 2200'
  if (!Number.isInteger(form.copies) || form.copies < 1) e.copies = 'Не меньше одного экземпляра'
  errors.value = e
  return Object.keys(e).length === 0
}

async function save() {
  error.value = null
  conflict.value = false
  if (!validate()) return
  busy.value = true
  try {
    const saved = editing.value
      ? await api.updateBook(props.isbn, { title: form.title.trim(), year: form.year, copies: form.copies, version: form.version })
      : await api.createBook({ isbn: form.isbn.trim(), title: form.title.trim(), authors: authorList.value, year: form.year, copies: form.copies })
    notices.setFlash(editing.value ? 'Изменения сохранены' : `Книга «${saved.title}» добавлена`)
    router.push(`/books/${saved.isbn}`)
  } catch (e) {
    errors.value = e.fieldErrors
    if (e.status === 409 && editing.value && /верси/i.test(e.message)) conflict.value = true
    else if (e.status === 409 && !editing.value) errors.value = { isbn: e.message }
    else if (!Object.keys(e.fieldErrors).length) error.value = e.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="page narrow">
    <RouterLink class="back" :to="editing ? `/books/${isbn}` : '/books'">{{ editing ? 'К книге' : 'Каталог' }}</RouterLink>
    <h1>{{ editing ? 'Правка книги' : 'Новая книга' }}</h1>

    <form v-if="ready" class="panel book-form" novalidate @submit.prevent="save">
      <div v-if="conflict" class="alert info" role="alert">
        Книгу уже изменил другой пользователь, пока вы редактировали. Загрузите свежие данные и внесите правку снова.
        <div><button class="btn small" type="button" @click="loadBook">Загрузить свежие данные</button></div>
      </div>
      <div v-if="error" class="alert error" role="alert">{{ error }}</div>

      <label class="field">
        <span>ISBN</span>
        <input v-model="form.isbn" class="input" :readonly="editing" placeholder="978-5-4461-0914-9" :aria-invalid="!!errors.isbn" />
        <small v-if="errors.isbn" class="field-error">{{ errors.isbn }}</small>
      </label>
      <label class="field">
        <span>Название</span>
        <input v-model="form.title" class="input" :aria-invalid="!!errors.title" />
        <small v-if="errors.title" class="field-error">{{ errors.title }}</small>
      </label>
      <label class="field">
        <span>Авторы через запятую</span>
        <input v-model="form.authors" class="input" :readonly="editing" :aria-invalid="!!errors.authors" />
        <small v-if="editing" class="muted">Авторов API не меняет — только название, год и число экземпляров.</small>
        <small v-if="errors.authors" class="field-error">{{ errors.authors }}</small>
      </label>
      <div class="row">
        <label class="field">
          <span>Год издания</span>
          <input v-model.number="form.year" class="input" type="number" :aria-invalid="!!errors.year" />
          <small v-if="errors.year" class="field-error">{{ errors.year }}</small>
        </label>
        <label class="field">
          <span>Экземпляров</span>
          <input v-model.number="form.copies" class="input" type="number" min="1" :aria-invalid="!!errors.copies" />
          <small v-if="errors.copies" class="field-error">{{ errors.copies }}</small>
        </label>
      </div>

      <div class="form-actions">
        <button class="btn" type="submit" :disabled="busy">{{ busy ? 'Сохраняем…' : editing ? 'Сохранить изменения' : 'Добавить книгу' }}</button>
        <RouterLink class="btn ghost" :to="editing ? `/books/${isbn}` : '/books'">Отмена</RouterLink>
      </div>
    </form>
    <div v-else-if="error" class="alert error" role="alert">{{ error }}</div>
  </div>
</template>

<style scoped>
.narrow { width: min(640px, 100% - 48px); }
.back { display: inline-flex; align-items: center; gap: 4px; margin-bottom: 24px; color: var(--ink-muted); text-decoration: none; font-size: 14px; transition: color var(--fast) var(--ease); }
.back::before { content: '‹'; font-size: 18px; line-height: 1; }
.back:hover { color: var(--ink); }
h1 { margin-bottom: 24px; }
.book-form { display: grid; gap: 20px; }
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.form-actions { display: flex; gap: 8px; padding-top: 4px; }
</style>
