<script setup>
// Задание 2: карточка книги — название, авторы, год, свободные экземпляры, обложка.
// Дополнительно — сведения Open Library из ЛР 7 (издательство, страницы), если сервис ответил.
import { computed, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { api } from '../api/library'
import { useAuthStore } from '../stores/auth'
import { useNoticesStore } from '../stores/notices'
import BookCover from '../components/BookCover.vue'
import CopiesMeter from '../components/CopiesMeter.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import NotFoundView from './NotFoundView.vue'

const props = defineProps({ isbn: { type: String, required: true } })
const auth = useAuthStore()
const notices = useNoticesStore()
const router = useRouter()

const book = ref(null)
const details = ref(null)
const detailsState = ref('loading') // loading | ok | none
const missing = ref(false)
const error = ref(null)
const flash = ref(notices.takeFlash()) // сообщение после сохранения формы — один раз
const confirm = ref(null)

async function load() {
  missing.value = false
  error.value = null
  try {
    book.value = await api.book(props.isbn)
  } catch (e) {
    if (e.status === 404) missing.value = true
    else error.value = e.message
    return
  }
  detailsState.value = 'loading'
  try {
    details.value = await api.bookDetails(props.isbn)
    detailsState.value = 'ok'
  } catch {
    detailsState.value = 'none'
  }
}
watch(() => props.isbn, load, { immediate: true })

const isbnPretty = computed(() => book.value?.isbn.replace(/^(\d{3})(\d)(\d{4})(\d{4})(\d)$/, '$1-$2-$3-$4-$5'))

async function remove() {
  if (!(await confirm.value.ask(`Удалить книгу «${book.value.title}» из каталога?`))) return
  try {
    await api.deleteBook(book.value.isbn)
    notices.push(`Книга «${book.value.title}» удалена`, 'success')
    router.push('/books')
  } catch (e) {
    error.value = e.message
  }
}
</script>

<template>
  <NotFoundView v-if="missing" what="книги с таким ISBN нет в каталоге" />
  <div v-else class="page">
    <RouterLink class="back" to="/books">Каталог</RouterLink>

    <div v-if="flash" class="alert success" role="status">{{ flash }}</div>
    <div v-if="error" class="alert error" role="alert">{{ error }}</div>

    <article v-if="book" class="book">
      <BookCover :isbn="book.isbn" :title="book.title" size="large" />

      <div class="book-body">
        <h1>{{ book.title }}</h1>
        <p class="authors">{{ book.authors.join(', ') }}</p>

        <dl class="facts">
          <div><dt>Год</dt><dd>{{ book.year }}</dd></div>
          <div><dt>ISBN</dt><dd>{{ isbnPretty }}</dd></div>
          <div><dt>Экземпляры</dt><dd><CopiesMeter :available="book.availableCopies" :total="book.totalCopies" /></dd></div>
          <template v-if="detailsState === 'ok'">
            <div v-if="details.publisher"><dt>Издательство</dt><dd>{{ details.publisher }}</dd></div>
            <div v-if="details.pages"><dt>Страниц</dt><dd>{{ details.pages }}</dd></div>
            <div v-if="details.publishDate"><dt>Издано</dt><dd>{{ details.publishDate }}</dd></div>
          </template>
        </dl>
        <p v-if="detailsState === 'loading'" class="muted">Запрашиваем сведения в Open Library…</p>
        <p v-else-if="detailsState === 'none'" class="muted">В Open Library сведений об этой книге нет</p>

        <div v-if="auth.isStaff" class="book-actions">
          <RouterLink class="btn" :to="`/books/${book.isbn}/edit`">Изменить</RouterLink>
          <button class="btn danger" type="button" @click="remove">Удалить</button>
        </div>
      </div>
    </article>

    <ConfirmDialog ref="confirm" />
  </div>
</template>

<style scoped>
.back { display: inline-flex; align-items: center; gap: 4px; margin-bottom: 24px; color: var(--ink-muted); text-decoration: none; font-size: 14px; transition: color var(--fast) var(--ease); }
.back::before { content: '‹'; font-size: 18px; line-height: 1; }
.back:hover { color: var(--ink); }
.alert { margin-bottom: 24px; }
.book { display: grid; grid-template-columns: auto 1fr; gap: 48px; align-items: start; }
.authors { font-size: 17px; color: var(--ink-soft); margin: 12px 0 32px; }
.facts { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 20px 32px; margin: 0 0 24px; }
.facts dt { font-size: 13px; color: var(--ink-muted); }
.facts dd { margin: 4px 0 0; font-weight: 500; font-variant-numeric: tabular-nums; }
.book-actions { display: flex; gap: 8px; margin-top: 32px; padding-top: 24px; border-top: 1px solid var(--line); }
@media (max-width: 720px) { .book { grid-template-columns: 1fr; gap: 24px; } }
</style>
