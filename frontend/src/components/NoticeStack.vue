<script setup>
import { useNoticesStore } from '../stores/notices'

const notices = useNoticesStore()
</script>

<template>
  <div class="notices" aria-live="polite">
    <TransitionGroup name="notice">
      <div v-for="item in notices.items" :key="item.id" class="notice" :class="item.kind" role="status">
        <span class="dot" aria-hidden="true"></span>
        <p>{{ item.text }}</p>
        <button type="button" aria-label="Закрыть" @click="notices.dismiss(item.id)">×</button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.notices {
  position: fixed;
  right: 24px;
  bottom: 24px;
  display: grid;
  gap: 8px;
  z-index: 50;
  width: min(380px, calc(100vw - 32px));
}
/* тёмная плавающая поверхность; статус — точка, а не цветная полоса */
.notice {
  display: flex;
  align-items: start;
  gap: 12px;
  padding: 12px 12px 12px 16px;
  border-radius: var(--radius-m);
  background: rgba(27, 42, 74, 0.94);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  color: #fff;
  font-size: 14px;
  line-height: 1.45;
  box-shadow: 0 12px 32px -12px rgba(17, 24, 39, 0.45);
}
.dot { flex: none; width: 8px; height: 8px; margin-top: 7px; border-radius: 50%; background: #e9d8a6; }
.notice.success .dot { background: #5fc296; }
.notice.error .dot { background: #ff8a80; }
.notice p { flex: 1; }
.notice button {
  flex: none;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  opacity: 0.6;
  transition: opacity var(--fast) var(--ease), background-color var(--fast) var(--ease);
}
.notice button:hover { opacity: 1; background: rgba(255, 255, 255, 0.1); }
/* въезжает справа и уходит туда же */
.notice-enter-active, .notice-leave-active { transition: transform var(--slow) var(--ease), opacity var(--slow) var(--ease); }
.notice-enter-from, .notice-leave-to { transform: translateX(24px); opacity: 0; }
</style>
