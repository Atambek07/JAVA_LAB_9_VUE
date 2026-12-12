import { defineStore } from 'pinia'
import { Client } from '@stomp/stompjs'
import { useAuthStore } from './auth'

// Сам клиент и подписки хранятся вне реактивного состояния: Vue обернул бы их в Proxy,
// а внутренним объектам stompjs и WebSocket это не нужно.
let client = null
const handlers = new Map() // destination → Set<callback>
const subscriptions = new Map() // destination → подписка на сервере

// Одно STOMP-подключение на всё приложение. Компоненты регистрируют подписки через watch(),
// а хранилище переподписывает их после каждого переподключения (stompjs сам их не восстанавливает).
export const useRealtimeStore = defineStore('realtime', {
  state: () => ({ status: 'offline' }), // offline | connecting | online
  actions: {
    connect() {
      if (client) return
      const auth = useAuthStore()
      const protocol = location.protocol === 'https:' ? 'wss' : 'ws'
      client = new Client({
        brokerURL: `${protocol}://${location.host}/ws`,
        reconnectDelay: 5000,
        // перед каждой попыткой (и переподключением) — свежий токен в заголовке кадра CONNECT
        beforeConnect: async (self) => {
          this.status = 'connecting'
          if (auth.payload && auth.payload.exp * 1000 < Date.now() + 10_000) await auth.refresh()
          self.connectHeaders = { Authorization: `Bearer ${auth.accessToken}` }
        },
        onConnect: () => {
          this.status = 'online'
          subscriptions.clear()
          for (const destination of handlers.keys()) this.subscribeOnServer(destination)
        },
        onWebSocketClose: () => {
          this.status = 'offline'
        },
        onStompError: () => {
          this.status = 'offline'
        },
      })
      client.activate()
    },
    subscribeOnServer(destination) {
      if (!client?.connected || subscriptions.has(destination)) return
      const subscription = client.subscribe(destination, (frame) => {
        let body = null
        try {
          body = JSON.parse(frame.body)
        } catch {
          body = frame.body
        }
        for (const handler of handlers.get(destination) ?? []) handler(body)
      })
      subscriptions.set(destination, subscription)
    },
    // Возвращает функцию отписки — её вызывают в onUnmounted компонента.
    on(destination, handler) {
      this.connect()
      if (!handlers.has(destination)) handlers.set(destination, new Set())
      handlers.get(destination).add(handler)
      this.subscribeOnServer(destination)
      return () => {
        const set = handlers.get(destination)
        set?.delete(handler)
        if (set && set.size === 0) {
          handlers.delete(destination)
          if (client?.connected) subscriptions.get(destination)?.unsubscribe()
          subscriptions.delete(destination)
        }
      }
    },
    async disconnect() {
      const current = client
      client = null
      handlers.clear()
      subscriptions.clear()
      this.status = 'offline'
      if (current) await current.deactivate()
    },
  },
})
