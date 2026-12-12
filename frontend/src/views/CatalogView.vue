<script setup>
// Задания 2 и 4: каталог — 10 книг на странице, поиск по названию и автору при вводе,
// пагинация без перезагрузки, удаление с подтверждением. Параметры живут в адресной строке
// (?title=&author=&page=), поэтому ссылку можно скопировать, а «Назад» и F5 работают.
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { api } from '../api/library'
import { useAuthStore } from '../stores/auth'
import { useNoticesStore } from '../stores/notices'
import BookCover from '../components/BookCover.vue'
import CopiesMeter from '../components/CopiesMeter.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const notices = useNoticesStore()

// поля ввода — локальные; в адрес они попадают через 300 мс после последней клавиши
const title = ref(route.query.title ?? '')
const author = ref(route.query.author ?? '')
const page = computed(() => Math.max(Number(route.query.page) || 0, 0))

const result = ref(null)
const loading = ref(false)
const error = ref(null)
const rowErrors = ref({})
const confirm = ref(null)

let timer = null
watch([title, author], () => {
  clearTimeout(timer)
  timer = setTimeout(() => {
    router.replace({ query: { ...clean({ title: title.value.trim(), author: author.value.trim() }) } })
  }, 300)
})
onBeforeUnmount(() => clearTimeout(timer))

function clean(params) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== 0 && v != null))
}

// Ответ, пришедший позже более нового запроса, игнорируется (быстрый ввод)
let requestNo = 0
async function load() {
  const no = ++requestNo
  loading.value = true
  error.value = null
  try {
    const data = await api.searchBooks({ title: route.query.title, author: route.query.author, page: page.value })
    if (no === requestNo) result.value = data
  } catch (e) {
    if (no === requestNo) error.value = e.message
  } finally {
    if (no === requestNo) loading.value = false
  }
}
watch(() => route.query, load, { immediate: true })

function goTo(n) {
  router.push({ query: clean({ ...route.query, page: n }) })
}

async function remove(book) {
  if (!(await confirm.value.ask(`Удалить книгу «${book.title}» из каталога?`))) return
  rowErrors.value = { ...rowErrors.value, [book.isbn]: null }
  try {
    await api.deleteBook(book.isbn)
    result.value.content = result.value.content.filter((b) => b.isbn !== book.isbn)
    result.value.totalElements--
    notices.push(`Книга «${book.title}» удалена`, 'success')
  } catch (e) {
    // 409 — у книги есть выдачи: причина показывается прямо в строке
    rowErrors.value = { ...rowErrors.value, [book.isbn]: e.message }
  }
}

const found = computed(() => result.value?.totalElements ?? 0)
const searching = computed(() => Boolean(route.query.title || route.query.author))
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>Каталог</h1>
        <p class="lead">Ищите по названию или автору — список обновляется по мере ввода</p>
      </div>
      <RouterLink v-if="auth.isStaff" class="btn" to="/books/new">Добавить книгу</RouterLink>
    </div>

    <form class="search" role="search" @submit.prevent>
      <label class="search-field">
        <span class="visually-hidden">Название</span>
        <input v-model="title" class="input" type="search" placeholder="Название книги" />
      </label>
      <label class="search-field">
        <span class="visually-hidden">Автор</span>
        <input v-model="author" class="input" type="search" placeholder="Автор" />
      </label>
      <span class="search-count" aria-live="polite">
        <template v-if="loading">Ищем…</template>
        <template v-else-if="result">{{ searching ? 'Найдено' : 'Всего' }}: {{ found }}</template>
      </span>
    </form>

    <div v-if="error" class="alert error" role="alert">{{ error }}</div>

    <div v-else-if="result && result.content.length === 0" class="empty">
      <h3>Ничего не нашлось</h3>
      <p>Проверьте написание или поищите только по автору</p>
    </div>

    <div v-else-if="result" class="table-wrap" :class="{ dim: loading }">
      <table class="shelf">
        <thead>
          <tr>
            <th>Книга</th>
            <th class="hide-sm">Авторы</th>
            <th class="num hide-sm">Год</th>
            <th>Наличие</th>
            <th v-if="auth.isStaff"><span class="visually-hidden">Действия</span></th>
          </tr>
        </thead>
        <TransitionGroup tag="tbody" name="row">
          <tr v-for="book in result.content" :key="book.isbn">
            <td>
              <div class="book-cell">
                <BookCover :isbn="book.isbn" :title="book.title" />
                <div>
                  <RouterLink class="book-title" :to="`/books/${book.isbn}`">{{ book.title }}</RouterLink>
                  <small class="field-error" v-if="rowErrors[book.isbn]">{{ rowErrors[book.isbn] }}</small>
                </div>
              </div>
            </td>
            <td class="hide-sm">{{ book.authors.join(', ') }}</td>
            <td class="num hide-sm">{{ book.year }}</td>
            <td><CopiesMeter :available="book.availableCopies" :total="book.totalCopies" /></td>
            <td v-if="auth.isStaff" class="actions">
              <RouterLink class="btn ghost small" :to="`/books/${book.isbn}/edit`">Изменить</RouterLink>
              <button class="btn danger small" type="button" @click="remove(book)">Удалить</button>
            </td>
          </tr>
        </TransitionGroup>
      </table>

      <nav v-if="result.totalPages > 1" class="pager" aria-label="Страницы каталога">
        <button class="btn ghost small" type="button" :disabled="page === 0" @click="goTo(page - 1)">Назад</button>
        <span>Страница {{ page + 1 }} из {{ result.totalPages }}</span>
        <button class="btn ghost small" type="button" :disabled="page + 1 >= result.totalPages" @click="goTo(page + 1)">Вперёд</button>
      </nav>
    </div>

    <ConfirmDialog ref="confirm" />
  </div>
</template>

<style scoped>
.search {
  display: grid;
  grid-template-columns: 1.4fr 1fr auto;
  align-items: center;
  gap: 8px;
  margin-bottom: 32px;
  padding: 8px;
  background: var(--raised);
  border-radius: var(--radius-m);
}
.search .input { border-color: transparent; box-shadow: var(--shadow-s); }
.search .input:focus { border-color: var(--brass); }
.search-count { padding: 0 12px; color: var(--ink-muted); font-size: 14px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.book-cell { display: flex; align-items: center; gap: 16px; }
.book-title { font-weight: 500; text-decoration: none; }
.book-title:hover { text-decoration: underline; text-decoration-color: var(--brass); text-underline-offset: 3px; }
.book-cell small { display: block; margin-top: 4px; }
.dim { opacity: 0.6; transition: opacity var(--medium) var(--ease); }
@media (max-width: 720px) {
  .search { grid-template-columns: 1fr; }
  .search-count { padding: 4px 8px 0; }
}
</style>
