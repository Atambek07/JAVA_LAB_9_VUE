// Цвет «корешка» книги без обложки: один и тот же ISBN всегда даёт один и тот же цвет.
const SPINES = [
  ['#1B2A4A', '#E9D8A6'], // чернила и латунь
  ['#2E7D5B', '#F3EBD3'], // зелёный переплёт
  ['#7A2E3A', '#F1DDB8'], // бордо
  ['#33507A', '#E7EDF7'], // синий холст
  ['#5B4B8A', '#EEE8F8'], // фиолетовый
  ['#8A5A1E', '#F6E7CC'], // охра
  ['#2F5D62', '#DFF0EC'], // морская волна
  ['#3E3A36', '#E8E2D6'], // графит
]

export function spineColors(isbn) {
  let hash = 0
  for (const ch of String(isbn ?? '')) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  const [background, ink] = SPINES[hash % SPINES.length]
  return { background, ink }
}
