<script setup>
import { RouterLink } from 'vue-router'
defineProps({ what: { type: String, default: 'такой страницы нет' } })
</script>

<template>
  <div class="page status">
    <p class="code">404</p>
    <h1>Не нашли: {{ what }}</h1>
    <p class="lead">Проверьте адрес или найдите нужное в каталоге.</p>
    <RouterLink class="btn" to="/books">В каталог</RouterLink>
  </div>
</template>

<style scoped>
.status { display: grid; justify-items: start; gap: 1rem; }
.code { font-family: var(--font-display); font-size: 6rem; font-weight: 600; line-height: 1; color: var(--ink-soft); }
</style>
