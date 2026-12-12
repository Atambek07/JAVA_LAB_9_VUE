<script setup>
// Наличие экземпляров: точка на каждый экземпляр, закрашенная — свободен.
import { computed } from 'vue'
import { plural } from '../utils/dates'

const props = defineProps({
  available: { type: Number, required: true },
  total: { type: Number, required: true },
})
const dots = computed(() => Array.from({ length: Math.min(props.total, 12) }, (_, i) => i < props.available))
const text = computed(() =>
  props.available > 0
    ? `${props.available} из ${props.total} ${plural(props.total, 'свободен', 'свободны', 'свободны')}`
    : 'все на руках',
)
</script>

<template>
  <span class="copies" :class="{ none: available === 0 }">
    <span class="copies-dots" aria-hidden="true"><i v-for="(free, i) in dots" :key="i" :class="{ free }"></i></span>
    <span class="copies-text">{{ text }}</span>
  </span>
</template>
