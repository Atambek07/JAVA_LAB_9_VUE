// Решение «пускать ли на страницу» — отдельная функция, чтобы её было легко проверить тестом.
// Это только удобство интерфейса: настоящая проверка прав — на сервере (403 из API).
export const STAFF = ['LIBRARIAN', 'ADMIN']
export const READER = ['READER']

export function accessFor(route, auth) {
  const required = route.meta?.roles
  if (route.meta?.guestOnly && auth.isAuthenticated) return { name: 'catalog' }
  if (!required) return true
  if (!auth.isAuthenticated) return { name: 'login', query: { redirect: route.fullPath } }
  if (!auth.hasAnyRole(required)) return { name: 'forbidden' }
  return true
}
