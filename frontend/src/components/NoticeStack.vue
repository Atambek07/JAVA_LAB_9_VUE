<script setup>
import { useNoticesStore } from '../stores/notices'

const notices = useNoticesStore()
</script>

<template>
  <div class="notices" aria-live="polite">
    <TransitionGroup name="notice">
      <div v-for="item in notices.items" :key="item.id" class="notice" :class="item.kind" role="status">
        <p>{{ item.text }}</p>
        <button type="button" aria-label="Закрыть" @click="notices.dismiss(item.id)">×</button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.notices {
  position: fixed;
  right: 1.25rem;
  bottom: 1.25rem;
  display: grid;
  gap: 0.6rem;
  z-index: 50;
  width: min(380px, calc(100vw - 2.5rem));
}
.notice {
  display: flex;
  align-items: start;
  gap: 0.75rem;
  padding: 0.9rem 1rem;
  border-radius: var(--radius-m);
  background: var(--ink);
  color: #fff;
  box-shadow: 0 18px 40px -18px rgba(27, 42, 74, 0.7);
  border-left: 5px solid var(--brass);
}
.notice.success { border-left-color: #5fc296; }
.notice.error { border-left-color: #ff7a6e; }
.notice p { flex: 1; }
.notice button { background: none; border: none; color: inherit; font-size: 1.3rem; line-height: 1; cursor: pointer; opacity: 0.7; }
.notice button:hover { opacity: 1; }
.notice-enter-active, .notice-leave-active { transition: transform 0.25s ease, opacity 0.25s ease; }
.notice-enter-from, .notice-leave-to { transform: translateX(110%); opacity: 0; }
</style>
