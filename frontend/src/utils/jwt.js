// Чтение полезной нагрузки JWT в браузере. Подпись здесь НЕ проверяется — это делает сервер
// при каждом запросе. Клиенту payload нужен только чтобы знать имя, роли и срок действия.
export function decodeJwt(token) {
  if (typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return null
  }
}

// Токен считается истёкшим чуть раньше срока (запас 10 с на дорогу запроса).
export function isExpired(payload, nowMs = Date.now()) {
  return !payload?.exp || payload.exp * 1000 <= nowMs + 10_000
}
