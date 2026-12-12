<script setup>
import { RouterLink } from 'vue-router'
defineProps({ what: { type: String, default: 'такой страницы нет' } })
</script>

<template>
  <div class="page status">
    <p class="code">404</p>
    <h1>Не нашли: {{ what }}</h1>
    <p class="lead">Проверьте адрес или найдите нужное в каталоге</p>
    <RouterLink class="btn" to="/books">В каталог</RouterLink>
  </div>
</template>

<style scoped>
.status { display: grid; justify-items: start; gap: 16px; padding-top: 64px; }
.code { font-family: var(--font-display); font-size: 96px; font-weight: 500; line-height: 1; letter-spacing: -0.04em; color: var(--ink-muted); }
</style>
