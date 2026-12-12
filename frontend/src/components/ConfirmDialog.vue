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
  border: none;
  border-radius: var(--radius-m);
  padding: 1.5rem;
  max-width: 420px;
  box-shadow: 0 24px 60px -20px rgba(27, 42, 74, 0.5);
}
.confirm::backdrop { background: rgba(27, 42, 74, 0.45); }
.confirm p { font-size: 1.05rem; margin-bottom: 1.25rem; }
.confirm-actions { display: flex; justify-content: flex-end; gap: 0.6rem; }
</style>
