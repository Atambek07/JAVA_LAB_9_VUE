<script setup>
// Задания 6 и 7: выдача и возврат книг; таблица активных выдач обновляется у всех
// библиотекарей через WebSocket (/topic/loans), пришедшая строка коротко подсвечивается.
import { onMounted, onUnmounted, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { api } from '../api/library'
import { useRealtimeStore } from '../stores/realtime'
import { formatDate } from '../utils/dates'

const realtime = useRealtimeStore()
const loans = ref([])
const readers = ref([])
const form = reactive({ cardNumber: '', isbn: '' })
const message = ref(null) // { kind, text } — над формой
const busy = ref(false)
const arrived = ref(new Set())

async function reload() {
  loans.value = (await api.activeLoans()).content
}

function mark(id) {
  arrived.value = new Set([...arrived.value, id])
  setTimeout(() => {
    const next = new Set(arrived.value)
    next.delete(id)
    arrived.value = next
  }, 2400)
}

let stop = null
onMounted(async () => {
  await reload().catch((e) => (message.value = { kind: 'error', text: e.message }))
  api.readers().then((list) => (readers.value = list)).catch(() => {})
  stop = realtime.on('/topic/loans', async (event) => {
    await reload()
    if (event?.type === 'ISSUED') mark(event.loanId)
  })
})
onUnmounted(() => stop?.())

async function issue() {
  message.value = null
  busy.value = true
  try {
    const loan = await api.issue(form.cardNumber.trim(), form.isbn.trim())
    message.value = { kind: 'success', text: `«${loan.title}» выдана читателю ${loan.cardNumber} до ${formatDate(loan.dueOn)}` }
    form.isbn = ''
    await reload()
    mark(loan.id)
  } catch (e) {
    // лимит, просрочка, нет экземпляров — сообщение над формой, введённое остаётся
    message.value = { kind: 'error', text: e.message }
  } finally {
    busy.value = false
  }
}

async function giveBack(loan) {
  message.value = null
  try {
    await api.returnLoan(loan.id)
    loans.value = loans.value.filter((l) => l.id !== loan.id)
    message.value = { kind: 'success', text: `«${loan.title}» возвращена` }
  } catch (e) {
    message.value = { kind: 'error', text: e.message }
  }
}
</script>

<template>
  <div class="page">
    <div class="page-head">
      <div>
        <h1>Выдачи</h1>
        <p class="lead">Таблица обновляется сама, когда книгу выдаёт или принимает другой библиотекарь</p>
      </div>
      <span class="live-badge" :class="realtime.status"><i aria-hidden="true"></i>{{ realtime.status === 'online' ? 'В реальном времени' : 'Подключаемся…' }}</span>
    </div>

    <div class="desk">
      <form class="panel issue" @submit.prevent="issue">
        <h2>Выдать книгу</h2>
        <div v-if="message" class="alert" :class="message.kind" role="status">{{ message.text }}</div>
        <label class="field">
          <span>Номер билета</span>
          <input v-model="form.cardNumber" class="input" list="readers" placeholder="R-00001" required />
          <datalist id="readers">
            <option v-for="r in readers" :key="r.cardNumber" :value="r.cardNumber">{{ r.fullName }}</option>
          </datalist>
        </label>
        <label class="field">
          <span>ISBN</span>
          <input v-model="form.isbn" class="input" placeholder="978-5-4461-0914-9" required />
        </label>
        <button class="btn" type="submit" :disabled="busy || !form.cardNumber || !form.isbn">Выдать</button>
      </form>

      <section>
        <h2 class="table-title">На руках: {{ loans.length }}</h2>
        <div v-if="loans.length === 0" class="empty"><h3>Все книги на полках</h3><p>Выдайте книгу через форму слева</p></div>
        <div v-else class="table-wrap">
          <table class="shelf">
            <thead>
              <tr><th>Книга</th><th>Читатель</th><th>Срок</th><th><span class="visually-hidden">Действия</span></th></tr>
            </thead>
            <TransitionGroup tag="tbody" name="row">
              <tr v-for="loan in loans" :key="loan.id" :class="{ arrived: arrived.has(loan.id) }">
                <td><RouterLink :to="`/books/${loan.isbn}`">{{ loan.title }}</RouterLink></td>
                <td>{{ loan.readerName }}<small class="muted card">{{ loan.cardNumber }}</small></td>
                <td class="due">
                  {{ formatDate(loan.dueOn) }}
                  <span v-if="loan.overdue" class="stamp">ПРОСРОЧЕНО</span>
                </td>
                <td class="actions"><button class="btn ghost small" type="button" @click="giveBack(loan)">Принять</button></td>
              </tr>
            </TransitionGroup>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.desk { display: grid; grid-template-columns: 320px 1fr; gap: 32px; align-items: start; }
.issue { display: grid; gap: 16px; position: sticky; top: calc(var(--header-h) + 24px); }
.issue .btn { min-height: 44px; }
.table-title { margin-bottom: 16px; font-variant-numeric: tabular-nums; }
/* живой статус: точка и тихий текст, без пилюли */
.live-badge { display: inline-flex; align-items: center; gap: 8px; font-size: 14px; color: var(--ink-muted); }
.live-badge i { width: 8px; height: 8px; border-radius: 50%; background: var(--brass); }
.live-badge.online i { background: var(--spine); }
.due { white-space: nowrap; font-variant-numeric: tabular-nums; }
.card { display: block; margin-top: 2px; font-size: 12px; font-variant-numeric: tabular-nums; }
.stamp { margin-left: 8px; }
@media (max-width: 1000px) { .desk { grid-template-columns: 1fr; } .issue { position: static; } }
</style>
