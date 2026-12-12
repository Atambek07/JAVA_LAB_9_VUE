<script setup>
import { RouterLink } from 'vue-router'
</script>

<template>
  <div class="page status">
    <p class="code">403</p>
    <h1>Сюда нужен другой доступ</h1>
    <p class="lead">Эта страница для другой роли. Если вы библиотекарь, войдите под своей учётной записью.</p>
    <RouterLink class="btn" to="/books">В каталог</RouterLink>
  </div>
</template>

<style scoped>
.status { display: grid; justify-items: start; gap: 1rem; }
.code { font-family: var(--font-display); font-size: 6rem; font-weight: 600; line-height: 1; color: var(--stamp); }
</style>
