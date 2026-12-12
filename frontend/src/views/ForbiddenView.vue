<script setup>
import { RouterLink } from 'vue-router'
</script>

<template>
  <div class="page status">
    <p class="code">403</p>
    <h1>Сюда нужен другой доступ</h1>
    <p class="lead">Эта страница для другой роли. Если вы библиотекарь, войдите под своей учётной записью</p>
    <RouterLink class="btn" to="/books">В каталог</RouterLink>
  </div>
</template>

<style scoped>
.status { display: grid; justify-items: start; gap: 16px; padding-top: 64px; }
.code { font-family: var(--font-display); font-size: 96px; font-weight: 500; line-height: 1; letter-spacing: -0.04em; color: var(--stamp); }
</style>
