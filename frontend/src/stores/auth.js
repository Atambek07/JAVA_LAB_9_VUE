import { defineStore } from 'pinia'
import { api } from '../api/library'
import { decodeJwt, isExpired } from '../utils/jwt'

// Токены лежат в sessionStorage: переживают обновление страницы, но исчезают при закрытии вкладки.
// Компромисс для учебного проекта: httpOnly-cookie надёжнее против XSS, но потребовали бы CSRF.
const STORAGE_KEY = 'library.tokens'
// общий промис обновления: несколько запросов с 401 ждут одно обновление токена
let refreshing = null

function load() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY)) ?? {}
  } catch {
    return {}
  }
}

export const useAuthStore = defineStore('auth', {
  state: () => {
    const saved = load()
    return {
      accessToken: saved.accessToken ?? null,
      refreshToken: saved.refreshToken ?? null,
      // причина последнего выхода — показывается на странице входа
      reason: null,
    }
  },
  getters: {
    payload: (state) => decodeJwt(state.accessToken),
    isAuthenticated() {
      return Boolean(this.accessToken && this.payload) && (!isExpired(this.payload) || Boolean(this.refreshToken))
    },
    username() {
      return this.payload?.sub ?? null
    },
    roles() {
      return this.payload?.roles ?? []
    },
    cardNumber() {
      return this.payload?.cardNumber ?? null
    },
    isStaff() {
      return this.roles.includes('LIBRARIAN') || this.roles.includes('ADMIN')
    },
    isReader() {
      return this.roles.includes('READER')
    },
  },
  actions: {
    hasAnyRole(required) {
      return !required?.length || required.some((role) => this.roles.includes(role))
    },
    save(pair) {
      this.accessToken = pair.accessToken
      this.refreshToken = pair.refreshToken ?? this.refreshToken
      this.reason = null
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ accessToken: this.accessToken, refreshToken: this.refreshToken }))
    },
    clear() {
      this.accessToken = null
      this.refreshToken = null
      sessionStorage.removeItem(STORAGE_KEY)
    },
    async login(username, password) {
      this.save(await api.login(username, password))
    },
    // Несколько запросов могут получить 401 одновременно — обновляем токен один раз для всех.
    refresh() {
      if (!refreshing) {
        const token = this.refreshToken
        refreshing = api
          .refresh(token)
          .then((pair) => {
            this.save(pair)
            return true
          })
          .catch(() => {
            this.expire()
            return false
          })
          .finally(() => {
            refreshing = null
          })
      }
      return refreshing
    },
    async logout() {
      try {
        if (this.accessToken) await api.logout() // отзывает refresh-токены на сервере
      } catch {
        // выйти локально нужно даже без связи с сервером
      }
      this.clear()
    },
    expire() {
      this.clear()
      this.reason = 'Сеанс истёк. Войдите снова.'
    },
  },
})
