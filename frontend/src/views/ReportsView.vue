<script setup>
// Отчёты персонала: популярные книги, выдачи по категориям, файлы отчётов о просрочках (ЛР 7).
import { computed, onMounted, ref } from 'vue'
import { api } from '../api/library'

const top = ref([])
const byCategory = ref({})
const files = ref([])
const error = ref(null)
const names = { STUDENT: 'Студенты', TEACHER: 'Преподаватели', GUEST: 'Гости' }

onMounted(async () => {
  try {
    ;[top.value, byCategory.value, files.value] = await Promise.all([api.topBooks(5), api.loansByCategory(), api.reportFiles()])
  } catch (e) {
    error.value = e.message
  }
})

const maxTop = computed(() => Math.max(1, ...top.value.map((b) => b.loans)))
const maxCat = computed(() => Math.max(1, ...Object.values(byCategory.value)))

// файл отдаётся с заголовком Content-Disposition: attachment — скачиваем через Blob с токеном
async function download(name) {
  const response = await api.reportFile(name)
  const url = URL.createObjectURL(await response.blob())
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="page">
    <div class="page-head"><div><h1>Отчёты</h1><p class="lead">Что читают и кто берёт книги</p></div></div>
    <div v-if="error" class="alert error" role="alert">{{ error }}</div>
    <div class="grid">
      <section class="panel">
        <h2>Самые популярные книги</h2>
        <ol class="bars">
          <li v-for="(b, i) in top" :key="b.title" :class="{ first: i === 0 }"><span>{{ b.title }}</span><i :style="{ width: `${(b.loans / maxTop) * 100}%` }"></i><b>{{ b.loans }}</b></li>
        </ol>
      </section>
      <section class="panel">
        <h2>Выдачи по категориям</h2>
        <ul class="bars">
          <li v-for="(n, c) in byCategory" :key="c"><span>{{ names[c] ?? c }}</span><i :style="{ width: `${(n / maxCat) * 100}%` }"></i><b>{{ n }}</b></li>
        </ul>
      </section>
      <section class="panel">
        <h2>Отчёты о просрочках</h2>
        <p v-if="files.length === 0" class="muted">Файлов пока нет — отчёт формируется каждый день в 8:00</p>
        <ul class="files"><li v-for="f in files" :key="f"><button class="btn ghost small" type="button" @click="download(f)">{{ f }}</button></li></ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
.grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 24px; }
h2 { margin-bottom: 20px; }
.bars { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
.bars li { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; align-items: center; }
.bars span { grid-column: 1 / -1; font-size: 14px; }
/* один акцент на график: лидер — зелёный, остальные — нейтральные */
.bars i { height: 8px; border-radius: 4px; background: rgba(27, 42, 74, 0.22); min-width: 4px; }
.bars li.first i { background: var(--spine); }
.bars b { font-weight: 500; font-variant-numeric: tabular-nums; color: var(--ink-soft); }
.files { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; justify-items: start; }
</style>
