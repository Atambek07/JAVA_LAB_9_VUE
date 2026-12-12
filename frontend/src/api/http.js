// Единая точка обращения к REST API. Добавляет JWT, разбирает ошибки ProblemDetail
// и один раз пробует обновить истёкший токен (refresh-токен из ЛР 6).

export class ApiError extends Error {
  constructor(status, problem) {
    super(problem?.detail || problem?.title || `Сервер ответил ошибкой ${status}`)
    this.status = status
    this.problem = problem ?? null
    // ошибки валидации (400): { field: message } — показываются под полями формы
    this.fieldErrors = Object.fromEntries((problem?.errors ?? []).map((e) => [e.field, e.message]))
  }
}

let auth = null
// Хранилище входа подключается из main.js, чтобы этот модуль не зависел от Pinia напрямую.
export function useAuthForApi(store) {
  auth = store
}

async function send(path, { method = 'GET', body, headers = {} } = {}) {
  const init = { method, headers: { Accept: 'application/json, application/problem+json', ...headers } }
  if (auth?.accessToken) init.headers.Authorization = `Bearer ${auth.accessToken}`
  if (body instanceof FormData) {
    init.body = body
  } else if (body !== undefined) {
    init.headers['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }
  let response
  try {
    response = await fetch(path, init)
  } catch {
    throw new ApiError(0, { detail: 'Нет связи с сервером. Проверьте, что бэкенд запущен.' })
  }
  return response
}

async function parse(response) {
  if (response.status === 204) return null
  const type = response.headers.get('Content-Type') ?? ''
  if (type.includes('json')) return response.json()
  return response.text()
}

export async function request(path, options = {}) {
  let response = await send(path, options)
  // 401 при входе — значит истёк access-токен: пробуем обновить его и повторить запрос один раз
  if (response.status === 401 && auth?.refreshToken && !options.noRefresh) {
    const refreshed = await auth.refresh()
    if (refreshed) response = await send(path, options)
  }
  if (!response.ok) {
    const problem = await parse(response).catch(() => null)
    if (response.status === 401 && auth?.isAuthenticated) auth.expire()
    throw new ApiError(response.status, typeof problem === 'object' ? problem : { detail: problem })
  }
  return options.raw ? response : parse(response)
}

export const http = {
  get: (path, options) => request(path, options),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  del: (path, options) => request(path, { ...options, method: 'DELETE' }),
}

// Строка запроса без пустых параметров: { title: 'Война', author: '' } → ?title=Война
export function query(params) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, value)
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}
