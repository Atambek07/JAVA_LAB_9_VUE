<script setup>
// Обложка книги (ЛР 7, GET /api/books/{isbn}/cover). Если файла нет — сервер отвечает 404,
// и вместо картинки рисуется «корешок» в цвете, вычисленном из ISBN.
import { computed, ref, watch } from 'vue'
import { api } from '../api/library'
import { spineColors } from '../utils/spine'

const props = defineProps({
  isbn: { type: String, required: true },
  title: { type: String, default: '' },
  size: { type: String, default: 'thumb' }, // thumb — в таблице, large — на карточке книги
})

const failed = ref(false)
watch(() => props.isbn, () => (failed.value = false))

const colors = computed(() => spineColors(props.isbn))
const src = computed(() => api.coverUrl(props.isbn, props.size === 'thumb'))
</script>

<template>
  <div class="cover" :class="size">
    <img v-if="!failed" :src="src" :alt="`Обложка: ${title}`" loading="lazy" @error="failed = true" />
    <div v-else class="spine" :style="{ background: colors.background, color: colors.ink }" aria-hidden="true">
      <span class="spine-band"></span>
      <span class="spine-title">{{ title }}</span>
      <span class="spine-band"></span>
    </div>
  </div>
</template>

<style scoped>
.cover { flex: none; border-radius: 3px 6px 6px 3px; overflow: hidden; background: var(--raised); box-shadow: 0 1px 2px rgba(17, 24, 39, 0.12); }
/* большая обложка «толще» — глубже тень, как у предмета на столе */
.cover.large { box-shadow: 0 2px 4px rgba(17, 24, 39, 0.08), 0 24px 48px -16px rgba(17, 24, 39, 0.35); }
.cover.thumb { width: 38px; height: 54px; }
.cover.large { width: min(260px, 70vw); aspect-ratio: 2 / 3; }
.cover img { width: 100%; height: 100%; object-fit: cover; display: block; }

.spine {
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 10% 0;
  box-shadow: inset 4px 0 0 rgba(255, 255, 255, 0.12), inset -3px 0 6px rgba(0, 0, 0, 0.25);
}
.spine-band { width: 70%; height: 3px; background: currentColor; opacity: 0.7; }
.spine-title {
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  font-family: var(--font-display);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-height: 74%;
}
.thumb .spine-title { font-size: 0.42rem; }
.thumb .spine-band { height: 2px; }
.large .spine-title { font-size: 18px; letter-spacing: 0.01em; }
</style>
