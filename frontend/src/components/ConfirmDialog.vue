<script setup>
// Окно подтверждения на встроенном <dialog>: фокус и Esc браузер обрабатывает сам.
import { ref } from 'vue'

const dialog = ref(null)
const message = ref('')
const confirmText = ref('Удалить')
let resolver = null

function ask(text, action = 'Удалить') {
  message.value = text
  confirmText.value = action
  dialog.value.showModal()
  return new Promise((resolve) => (resolver = resolve))
}

function close(answer) {
  dialog.value.close()
  resolver?.(answer)
  resolver = null
}

defineExpose({ ask })
</script>

<template>
  <dialog ref="dialog" class="confirm" @cancel.prevent="close(false)">
    <p>{{ message }}</p>
    <div class="confirm-actions">
      <button class="btn ghost" type="button" @click="close(false)">Отмена</button>
      <button class="btn danger" type="button" autofocus @click="close(true)">{{ confirmText }}</button>
    </div>
  </dialog>
</template>

<style scoped>
.confirm {
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  padding: 24px;
  width: min(420px, calc(100vw - 32px));
  box-shadow: 0 24px 60px -20px rgba(17, 24, 39, 0.35);
  color: var(--ink);
}
.confirm::backdrop { background: rgba(17, 24, 39, 0.32); }
.confirm p { font-size: 16px; margin-bottom: 24px; }
.confirm-actions { display: flex; justify-content: flex-end; gap: 8px; }

/* «материализуется»: масштаб и прозрачность вместе, фон затемняется — модальное действие */
.confirm[open] { animation: confirm-in var(--medium) var(--ease); }
.confirm[open]::backdrop { animation: backdrop-in var(--medium) var(--ease); }
@keyframes confirm-in { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: none; } }
@keyframes backdrop-in { from { opacity: 0; } to { opacity: 1; } }
</style>
