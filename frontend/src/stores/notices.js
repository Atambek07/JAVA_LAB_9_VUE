import { defineStore } from 'pinia'

let nextId = 1

// Всплывающие сообщения (успех, ошибка, напоминание) и «flash» — сообщение для следующей страницы,
// которое показывается один раз (аналог addFlashAttribute из версии на Thymeleaf).
export const useNoticesStore = defineStore('notices', {
  state: () => ({ items: [], flash: null }),
  actions: {
    push(text, kind = 'info', timeout = 6000) {
      const id = nextId++
      this.items.push({ id, text, kind })
      if (timeout) setTimeout(() => this.dismiss(id), timeout)
      return id
    },
    dismiss(id) {
      this.items = this.items.filter((item) => item.id !== id)
    },
    setFlash(text) {
      this.flash = text
    },
    takeFlash() {
      const text = this.flash
      this.flash = null
      return text
    },
  },
})
