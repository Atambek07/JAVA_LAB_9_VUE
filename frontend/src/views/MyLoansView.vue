<script setup>
// Задание 6: «Мои книги» — выдачи вошедшего читателя (номер билета берётся из JWT на сервере).
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '../api/library'
import { daysUntil, formatDate, plural } from '../utils/dates'

const loans = ref([])
const error = ref(null)
onMounted(async () => {
  try {
    loans.value = await api.myLoans()
  } catch (e) {
    error.value = e.message
  }
})

const active = computed(() => loans.value.filter((l) => !l.returnedOn).sort((a, b) => a.dueOn.localeCompare(b.dueOn)))
const history = computed(() => loans.value.filter((l) => l.returnedOn))

function left(loan) {
  const days = daysUntil(loan.dueOn)
  if (days < 0) return { n: -days, text: `${plural(-days, 'день', 'дня', 'дней')} просрочки`, kind: 'late' }
  if (days === 0) return { n: 0, text: 'вернуть сегодня', kind: 'soon' }
  return { n: days, text: `${plural(days, 'день', 'дня', 'дней')} до возврата`, kind: days <= 2 ? 'soon' : 'ok' }
}
</script>

<template>
  <div class="page">
    <div class="page-head"><div><h1>Мои книги</h1><p class="lead">Книги на руках и сроки возврата</p></div></div>
    <div v-if="error" class="alert error" role="alert">{{ error }}</div>

    <div v-if="active.length === 0 && !error" class="empty">
      <h3>У вас нет книг на руках</h3>
      <p>Найдите книгу в <RouterLink to="/books">каталоге</RouterLink> и попросите библиотекаря выдать её</p>
    </div>
    <ul v-else class="cards">
      <li v-for="loan in active" :key="loan.id" class="card" :class="left(loan).kind">
        <div class="count"><strong>{{ left(loan).n }}</strong><span>{{ left(loan).text }}</span></div>
        <div>
          <RouterLink class="title" :to="`/books/${loan.isbn}`">{{ loan.title }}</RouterLink>
          <p class="muted">Вернуть до {{ formatDate(loan.dueOn) }}</p>
        </div>
        <span v-if="loan.overdue" class="stamp">ПРОСРОЧЕНО</span>
      </li>
    </ul>

    <template v-if="history.length">
      <h2 class="history-title">Прочитано</h2>
      <table class="shelf">
        <thead><tr><th>Книга</th><th>Взята</th><th>Возвращена</th></tr></thead>
        <tbody>
          <tr v-for="loan in history" :key="loan.id">
            <td>{{ loan.title }}</td><td>{{ formatDate(loan.issuedOn) }}</td><td>{{ formatDate(loan.returnedOn) }}</td>
          </tr>
        </tbody>
      </table>
    </template>
  </div>
</template>

<style scoped>
.cards { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 16px; }
/* яркое место — большая цифра дней; её цвет и есть статус, без полос сбоку */
.card {
  position: relative;
  display: flex;
  gap: 20px;
  align-items: center;
  padding: 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--radius-m);
  box-shadow: var(--shadow-s);
}
.count { display: grid; justify-items: center; text-align: center; min-width: 72px; }
.count strong { font-family: var(--font-display); font-weight: 500; font-size: 40px; line-height: 1; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; color: var(--spine); }
.card.soon .count strong { color: var(--brass); }
.card.late .count strong { color: var(--stamp); }
.count span { margin-top: 4px; font-size: 12px; line-height: 1.3; color: var(--ink-muted); }
.title { font-weight: 500; text-decoration: none; }
.title:hover { text-decoration: underline; text-decoration-color: var(--brass); text-underline-offset: 3px; }
.card .muted { margin-top: 4px; font-size: 14px; }
.card .stamp { position: absolute; right: 16px; top: 12px; }
.history-title { margin: 48px 0 16px; }
</style>
