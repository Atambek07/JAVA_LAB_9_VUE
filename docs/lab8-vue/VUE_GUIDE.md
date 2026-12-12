# Vue 3 с нуля на примере нашей библиотеки

Этот гайд объясняет фронтенд ЛР 8 так, чтобы его можно было понять без опыта во фронтенде и рассказать на защите. Сначала теория (что такое SPA, компонент, реактивность), потом разбор каждого файла `frontend/src/` и путь одного действия от клика до базы данных. В конце — вопросы преподавателя с ответами.

Все пути — относительно папки `library/`.

## Содержание

1. [Что поменялось по сравнению с Thymeleaf](#1-что-поменялось-по-сравнению-с-thymeleaf)
2. [Инструменты: Node, npm, Vite](#2-инструменты-node-npm-vite)
3. [Как запустить](#3-как-запустить)
4. [Структура фронтенда](#4-структура-фронтенда)
5. [Компонент Vue: шаблон, скрипт, стиль](#5-компонент-vue-шаблон-скрипт-стиль)
6. [Реактивность: ref, reactive, computed, watch](#6-реактивность-ref-reactive-computed-watch)
7. [Директивы шаблона](#7-директивы-шаблона)
8. [Маршрутизация: Vue Router](#8-маршрутизация-vue-router)
9. [Общее состояние: Pinia](#9-общее-состояние-pinia)
10. [Обращение к API и обработка ошибок](#10-обращение-к-api-и-обработка-ошибок)
11. [Вход по JWT и обновление токена](#11-вход-по-jwt-и-обновление-токена)
12. [WebSocket и STOMP во фронтенде](#12-websocket-и-stomp-во-фронтенде)
13. [Как задания методички сделаны во Vue](#13-как-задания-методички-сделаны-во-vue)
14. [Путь одного действия: «Выдать книгу»](#14-путь-одного-действия-выдать-книгу)
15. [Дизайн](#15-дизайн)
16. [Тесты](#16-тесты)
17. [Вопросы преподавателя и ответы](#17-вопросы-преподавателя-и-ответы)
18. [Шпаргалка](#18-шпаргалка)

---

## 1. Что поменялось по сравнению с Thymeleaf

| | Было (Thymeleaf + HTMX) | Стало (Vue 3) |
|---|---|---|
| Где собирается HTML | на сервере, шаблоны `templates/*.html` | в браузере, компоненты `frontend/src/**/*.vue` |
| Что отдаёт сервер страницам | HTML-страницы и фрагменты | только JSON из REST API `/api/**` |
| Сколько приложений | одно (Spring Boot) | два: бэкенд (Spring Boot, :8080) и фронтенд (Vite, :5173) |
| Вход | форма `/login`, сессия, cookie `JSESSIONID` | `POST /api/auth/login` → JWT в заголовке `Authorization` |
| CSRF | нужен (вход по cookie) | не нужен (браузер сам JWT не отправляет) |
| Частичное обновление | атрибуты `hx-*`, сервер отдаёт кусок HTML | Vue сам перерисовывает то, что изменилось в данных |
| WebSocket | вход по сессии и CSRF-токену | JWT в заголовке кадра STOMP `CONNECT` |

**Главная идея SPA** (Single Page Application, одностраничное приложение): браузер один раз загружает JavaScript-приложение. Дальше переходы между «страницами» не перезагружают страницу — Vue подменяет содержимое сам, а данные берёт у сервера в формате JSON.

Бэкенд почти не изменился: REST API уже был готов в ЛР 3–7. Что поменялось — в разделе «Изменения бэкенда» файла [README.md](../../README.md).

---

## 2. Инструменты: Node, npm, Vite

| Инструмент | Что это | Аналог в Java-мире |
|---|---|---|
| **Node.js** | JavaScript вне браузера; на нём работают инструменты сборки | JDK |
| **npm** | менеджер пакетов JavaScript | Maven |
| `package.json` | список зависимостей и команд | `pom.xml` |
| `package-lock.json` | точные версии всех зависимостей | — (у Maven версии фиксируются в `pom.xml`) |
| `node_modules/` | скачанные пакеты (в git не попадает) | `~/.m2/repository` |
| **Vite** | сервер разработки и сборщик | `spring-boot:run` + `package` |

Зависимости проекта (`frontend/package.json`):

| Пакет | Зачем |
|---|---|
| `vue` | сам фреймворк |
| `vue-router` | переходы между страницами без перезагрузки |
| `pinia` | общее состояние (кто вошёл, уведомления) |
| `@stomp/stompjs` | STOMP-клиент поверх WebSocket |
| `@fontsource/unbounded`, `@fontsource/golos-text` | шрифты, отдаются самим приложением (без интернета) |
| `vite`, `@vitejs/plugin-vue` | сборка `.vue`-файлов |
| `vitest`, `jsdom`, `@vue/test-utils` | тесты |

---

## 3. Как запустить

Нужно два процесса: бэкенд и фронтенд.

```bash
docker compose up -d
```

```bash
mvn spring-boot:run
```

```bash
cd frontend && npm ci && npm run dev
```

Открыть `http://localhost:5173`.

Как это связано: браузер ходит только на `:5173`. Vite сам пересылает запросы `/api/**` и WebSocket `/ws` на бэкенд `:8080` — это настроено в `frontend/vite.config.js`:

```js
server: {
  port: 5173,
  proxy: {
    '/api': backend,                                               // http://localhost:8080
    '/ws': { target: backend.replace(/^http/, 'ws'), ws: true },   // ws://localhost:8080
  },
},
```

Для браузера и страница, и API находятся на одном адресе, поэтому CORS для REST не нужен. Только для WebSocket бэкенд проверяет адрес страницы (`Origin`): разрешённые адреса — в свойстве `app.web.allowed-origins` (по умолчанию `http://localhost:5173`).

---

## 4. Структура фронтенда

```
frontend/
├── index.html              одна HTML-страница: <div id="app"> и подключение src/main.js
├── vite.config.js          сервер разработки и прокси на бэкенд
├── package.json            зависимости и команды (dev, build, test)
└── src/
    ├── main.js             точка входа: создаёт приложение, подключает Pinia, роутер, шрифты, стили
    ├── App.vue             общий макет: шапка с меню по ролям, <RouterView>, уведомления
    ├── router.js           таблица «адрес → страница», защита страниц по ролям
    ├── access.js           функция «пускать ли на страницу» (её проверяют тесты)
    ├── api/
    │   ├── http.js         fetch + JWT + разбор ошибок ProblemDetail + обновление токена
    │   └── library.js      все эндпоинты бэкенда в одном месте
    ├── stores/             общее состояние (Pinia)
    │   ├── auth.js         токены, имя, роли, вход, выход, обновление токена
    │   ├── notices.js      всплывающие сообщения и flash-сообщение
    │   └── realtime.js     одно STOMP-подключение и подписки
    ├── components/         переиспользуемые куски интерфейса
    │   ├── BookCover.vue   обложка или «корешок», если обложки нет
    │   ├── CopiesMeter.vue точки свободных экземпляров
    │   ├── ConfirmDialog.vue окно «Удалить?»
    │   └── NoticeStack.vue всплывающие уведомления
    ├── views/              страницы (по одной на адрес)
    │   ├── LoginView.vue, RegisterView.vue
    │   ├── CatalogView.vue, BookView.vue, BookFormView.vue
    │   ├── LoansView.vue, MyLoansView.vue, ReportsView.vue
    │   └── ForbiddenView.vue, NotFoundView.vue
    ├── utils/              jwt.js, spine.js, dates.js — маленькие функции без Vue
    ├── styles/main.css     дизайн-токены и общие стили
    └── logic.test.js       модульные тесты
```

Сравнение с бэкендом: `views/` — это как контроллеры страниц, `api/` — как клиент к сервису, `stores/` — как общие бины с состоянием.

---

## 5. Компонент Vue: шаблон, скрипт, стиль

**Компонент** — самостоятельный кусок интерфейса со своими данными, разметкой и стилями. Страница состоит из компонентов, компоненты — из других компонентов. Файл `.vue` (Single File Component) состоит из трёх частей:

```vue
<script setup>
// 1. Логика: данные, функции, импорты
import { computed } from 'vue'
const props = defineProps({ available: Number, total: Number })   // входные параметры
const text = computed(() => `${props.available} из ${props.total}`)
</script>

<template>
  <!-- 2. Разметка: HTML + директивы Vue -->
  <span class="copies">{{ text }}</span>
</template>

<style scoped>
/* 3. Стили. scoped — только для этого компонента */
.copies { color: green; }
</style>
```

Это упрощённый `components/CopiesMeter.vue`.

- `<script setup>` — современный синтаксис Vue 3 (Composition API): всё, что объявлено в скрипте, сразу доступно в шаблоне.
- `{{ text }}` — вывод значения (как `th:text` в Thymeleaf). Vue **экранирует** HTML, поэтому вставить чужой `<script>` через данные нельзя (защита от XSS).
- `defineProps` — параметры, которые компонент получает от родителя: `<CopiesMeter :available="2" :total="3" />`.
- `defineEmits` / `defineExpose` — как компонент сообщает наружу. `ConfirmDialog.vue` открывает наружу метод `ask()`:

```js
// CatalogView.vue
if (!(await confirm.value.ask(`Удалить книгу «${book.title}» из каталога?`))) return
```

`ask()` возвращает `Promise`, который выполнится `true` или `false`, когда человек нажмёт кнопку.

**Жизненный цикл.** `onMounted(fn)` — компонент появился на странице (загрузить данные), `onUnmounted(fn)` — компонент убран (отписаться от WebSocket, остановить таймеры). Пример — `LoansView.vue`:

```js
let stop = null
onMounted(async () => {
  await reload()
  stop = realtime.on('/topic/loans', async (event) => { ... })
})
onUnmounted(() => stop?.())   // ушли со страницы — отписались
```

---

## 6. Реактивность: ref, reactive, computed, watch

**Реактивность** — главная идея Vue: ты меняешь **данные**, а Vue сам перерисовывает те места страницы, где эти данные используются. Не нужно искать элементы и менять их вручную (как в обычном JavaScript `document.querySelector(...).textContent = ...`).

| Функция | Что делает | Пример в проекте |
|---|---|---|
| `ref(значение)` | реактивная переменная; в скрипте читается через `.value`, в шаблоне — без | `const loans = ref([])` в `LoansView.vue` |
| `reactive({...})` | реактивный объект (удобно для форм) | `const form = reactive({ cardNumber: '', isbn: '' })` |
| `computed(() => ...)` | вычисляемое значение, пересчитывается само, когда меняются его источники | `const active = computed(() => loans.value.filter((l) => !l.returnedOn))` в `MyLoansView.vue` |
| `watch(источник, fn)` | выполнить действие, когда источник изменился | поиск в `CatalogView.vue` |

**Пример целиком — поиск при вводе** (`views/CatalogView.vue`), замена HTMX-атрибута `hx-trigger="keyup changed delay:300ms"`:

```js
const title = ref(route.query.title ?? '')        // связано с полем ввода через v-model
const author = ref(route.query.author ?? '')

let timer = null
watch([title, author], () => {                     // любое изменение любого из полей
  clearTimeout(timer)                              // предыдущий таймер отменяется
  timer = setTimeout(() => {                       // через 300 мс тишины —
    router.replace({ query: { title: ..., author: ... } })   // параметры уходят в адрес
  }, 300)
})

watch(() => route.query, load, { immediate: true })   // адрес изменился — загрузить книги
```

Цепочка: человек печатает → `v-model` меняет `title` → `watch` ставит таймер на 300 мс → таймер меняет адрес `?title=...` → второй `watch` видит новый адрес → `load()` запрашивает `GET /api/books/catalog?title=...` → `result.value = data` → Vue перерисовывает таблицу.

Почему параметры в адресе: ссылку можно скопировать, F5 и кнопка «Назад» работают, страница 2 помнит поиск.

**Защита от «гонки» ответов.** Если печатать быстро, ответ на старый запрос может прийти позже нового. Номер запроса не даёт старому ответу затереть новый:

```js
let requestNo = 0
async function load() {
  const no = ++requestNo
  const data = await api.searchBooks(...)
  if (no === requestNo) result.value = data   // устаревший ответ игнорируется
}
```

---

## 7. Директивы шаблона

Директивы — специальные атрибуты Vue в шаблоне (как `th:*` в Thymeleaf):

| Vue | Thymeleaf | Смысл |
|---|---|---|
| `{{ value }}` | `th:text` | вывести текст |
| `v-if` / `v-else-if` / `v-else` | `th:if` / `th:unless` | показать по условию |
| `v-for="book in books" :key="book.isbn"` | `th:each` | повторить для каждого; `key` помогает Vue понять, какой элемент какой |
| `:href="url"` (или `v-bind:href`) | `th:href` | значение атрибута из данных |
| `@click="remove(book)"` (или `v-on:click`) | — | обработчик события |
| `@submit.prevent="save"` | — | отправка формы без перезагрузки страницы (`.prevent` = `event.preventDefault()`) |
| `v-model="form.title"` | `th:field` | двусторонняя связь поля ввода с данными |
| `v-model.number="form.year"` | — | то же, но значение сразу число |
| `:class="{ arrived: ... }"` | `th:classappend` | класс по условию |

`v-model` — самое удобное: ввёл в поле — значение в данных поменялось; поменял данные в коде — поле обновилось.

**`<TransitionGroup>`** — анимация появления и исчезновения элементов списка. В таблице каталога строка после удаления плавно уезжает вправо (классы `.row-leave-active`, `.row-leave-to` в `styles/main.css`).

---

## 8. Маршрутизация: Vue Router

**Роутер** связывает адрес в браузере со страницей-компонентом, не перезагружая страницу (`frontend/src/router.js`):

```js
const routes = [
  { path: '/books', name: 'catalog', component: () => import('./views/CatalogView.vue') },
  { path: '/books/:isbn', name: 'book', component: () => import('./views/BookView.vue'), props: true },
  { path: '/loans', name: 'loans', component: () => import('./views/LoansView.vue'), meta: { roles: STAFF } },
  { path: '/me/loans', component: () => import('./views/MyLoansView.vue'), meta: { roles: READER } },
  { path: '/:pathMatch(.*)*', name: 'not-found', component: () => import('./views/NotFoundView.vue') },
]
```

- `:isbn` — параметр пути; `props: true` передаёт его компоненту как `props.isbn`.
- `() => import(...)` — **ленивая загрузка**: код страницы скачивается, только когда на неё зашли.
- `meta.roles` — какие роли допускаются.
- `/:pathMatch(.*)*` — всё остальное → страница 404.
- `<RouterView />` в `App.vue` — место, куда подставляется текущая страница. `<RouterLink to="/books">` — ссылка без перезагрузки.

**Защита страниц** — функция перед каждым переходом (`access.js`):

```js
export function accessFor(route, auth) {
  const required = route.meta?.roles
  if (!required) return true                                                   // открытая страница
  if (!auth.isAuthenticated) return { name: 'login', query: { redirect: route.fullPath } }  // на вход
  if (!auth.hasAnyRole(required)) return { name: 'forbidden' }                // страница 403
  return true
}
router.beforeEach((to) => accessFor(to, useAuthStore()))
```

**Важно для защиты:** проверка в браузере — только **удобство** (не показать недоступное). Настоящая защита — на сервере: даже если открыть код браузера и обойти проверку, API ответит 403, потому что правила `SecurityFilterChain` и `@PreAuthorize` из ЛР 6 не изменились.

---

## 9. Общее состояние: Pinia

Некоторые данные нужны многим компонентам сразу: кто вошёл, его роли, уведомления. Передавать их через `props` по всей иерархии неудобно. **Pinia** — хранилище (store), к которому обращается любой компонент:

```js
// stores/auth.js
export const useAuthStore = defineStore('auth', {
  state: () => ({ accessToken: ..., refreshToken: ... }),   // данные
  getters: {                                                 // вычисляемые значения
    payload: (state) => decodeJwt(state.accessToken),
    roles() { return this.payload?.roles ?? [] },
    isStaff() { return this.roles.includes('LIBRARIAN') || this.roles.includes('ADMIN') },
  },
  actions: {                                                 // действия
    async login(username, password) { this.save(await api.login(username, password)) },
    async logout() { ... },
  },
})
```

```vue
<!-- App.vue -->
<RouterLink v-if="auth.isStaff" to="/loans">Выдачи</RouterLink>
<RouterLink v-if="auth.isReader" to="/me/loans">Мои книги</RouterLink>
```

Меню само перерисовывается при входе и выходе, потому что `auth` реактивный.

Хранилища проекта:

| Хранилище | Что хранит |
|---|---|
| `auth` | access- и refresh-токен, имя, роли и номер билета (из JWT) |
| `notices` | всплывающие сообщения и одно «flash»-сообщение для следующей страницы |
| `realtime` | статус WebSocket (`offline` / `connecting` / `online`) для точки в шапке |

**Flash-сообщение** — замена `addFlashAttribute` из Thymeleaf: форма сохраняет книгу, кладёт «Изменения сохранены» в `notices.setFlash(...)` и переходит на карточку; карточка один раз забирает его `notices.takeFlash()`.

---

## 10. Обращение к API и обработка ошибок

Все запросы идут через `api/http.js` — одна точка, где:

1. добавляется заголовок `Authorization: Bearer <JWT>`;
2. тело превращается в JSON;
3. ошибка сервера (ProblemDetail из ЛР 3) превращается в объект `ApiError`:

```js
export class ApiError extends Error {
  constructor(status, problem) {
    super(problem?.detail || problem?.title || `Сервер ответил ошибкой ${status}`)
    this.status = status
    this.fieldErrors = Object.fromEntries((problem?.errors ?? []).map((e) => [e.field, e.message]))
  }
}
```

`api/library.js` — все эндпоинты одной таблицей: по нему видно, что интерфейс использует только существующий REST API:

```js
searchBooks: ({ title, author, page }) => http.get(`/api/books/catalog?title=...&author=...&page=...&size=10&sort=title`),
issue: (cardNumber, isbn) => http.post('/api/loans', { cardNumber, isbn }),
returnLoan: (id) => http.post(`/api/loans/${id}/return`),
```

**Как ошибки попадают на экран** (`BookFormView.vue`):

| Ответ сервера | Что видит человек |
|---|---|
| 400 с `errors` | текст под нужными полями (`e.fieldErrors`) |
| 409 при добавлении | «Книга с таким ISBN уже есть» под полем ISBN |
| 409 при правке (версия) | плашка «Книгу уже изменил другой пользователь» и кнопка «Загрузить свежие данные» |
| 401 | токен обновляется; не вышло — переход на вход «Сеанс истёк» |
| 403 | всплывающее сообщение / страница 403 |
| нет связи | «Нет связи с сервером. Проверьте, что бэкенд запущен» |

Плюс свои проверки ещё до отправки (те же правила, что у `@Valid` на сервере) — чтобы не ждать ответа ради очевидной ошибки. Сервер всё равно проверяет заново.

---

## 11. Вход по JWT и обновление токена

1. `LoginView.vue` → `auth.login()` → `POST /api/auth/login` → `{ accessToken, refreshToken, expiresIn }`.
2. Токены сохраняются в `sessionStorage` (живут до закрытия вкладки).
3. Имя и роли берутся из **payload** JWT (`utils/jwt.js`): токен — три части `заголовок.данные.подпись` в Base64URL, вторая часть — JSON `{ "sub": "librarian.demo", "roles": ["LIBRARIAN"], "exp": ... }`. Подпись браузер **не проверяет** — это делает сервер при каждом запросе.
4. Каждый запрос — с заголовком `Authorization: Bearer ...`.
5. Access-токен живёт 15 минут. Когда сервер отвечает 401, `http.js` вызывает `auth.refresh()` → `POST /api/auth/refresh` → новая пара токенов → запрос повторяется. Если несколько запросов получили 401 одновременно, обновление выполняется **один раз** (общий промис `refreshing`).
6. Выход: `POST /api/auth/logout` отзывает refresh-токены на сервере, токены стираются из браузера.

**Почему `sessionStorage`, а не cookie?** Cookie браузер отправляет сам, и тогда снова нужна CSRF-защита. Минус хранилища — если на странице выполнится чужой скрипт (XSS), он прочитает токен. Риск снижен: Vue экранирует весь вывод, своего `v-html` в проекте нет, токен живёт 15 минут.

---

## 12. WebSocket и STOMP во фронтенде

`stores/realtime.js` держит **одно** подключение на всё приложение:

```js
client = new Client({
  brokerURL: `ws://${location.host}/ws`,     // через прокси Vite на бэкенд
  reconnectDelay: 5000,                      // обрыв — переподключение через 5 с
  beforeConnect: async (self) => {           // перед КАЖДОЙ попыткой: свежий токен
    if (/* токен почти истёк */) await auth.refresh()
    self.connectHeaders = { Authorization: `Bearer ${auth.accessToken}` }
  },
  onConnect: () => { /* переподписаться на все адреса */ },
})
```

- Браузер не умеет ставить свои заголовки на само подключение WebSocket, поэтому токен передаётся в заголовке **кадра STOMP `CONNECT`**. На сервере его проверяет `config/StompJwtAuthenticationInterceptor.java` тем же `JwtDecoder`, что и REST API.
- После переподключения stompjs подписки не восстанавливает — хранилище помнит их и подписывается заново в `onConnect`.
- Сам объект `Client` хранится **вне** реактивного состояния: Vue обернул бы его в Proxy, а внутренним объектам WebSocket это вредно.

Кто на что подписан:

| Где | Адрес | Что делает |
|---|---|---|
| `LoansView.vue` (персонал) | `/topic/loans` | перечитать таблицу, подсветить новую строку |
| `App.vue` (читатель) | `/user/queue/notifications` | всплывающее напоминание о сроке |

Права на подписки проверяет сервер (`WebSocketSecurityConfig`): читатель на `/topic/loans` подписаться не может.

---

## 13. Как задания методички сделаны во Vue

| Задание ЛР 8 | Как было | Как сделано во Vue | Файлы |
|---|---|---|---|
| 1. Макет и страницы ошибок | `layout.html`, `th:replace`, `error/403.html` | `App.vue` (шапка, меню по ролям), страницы 403 и 404 | `App.vue`, `views/ForbiddenView.vue`, `views/NotFoundView.vue` |
| 2. Каталог и карточка | `CatalogPageController`, таблица | таблица с корешками, пагинация по 10, поиск, параметры в адресе; карточка с обложкой и данными Open Library | `views/CatalogView.vue`, `views/BookView.vue` |
| 3. Формы | `th:field`, `@Valid`, PRG, flash, `@Version` | `v-model`, ошибки под полями (свои + 400), переход на карточку и flash, конфликт версий с кнопкой обновления | `views/BookFormView.vue` |
| 4. HTMX | `hx-get`, `hx-delete`, фрагменты | реактивность: `watch` с задержкой 300 мс, пагинация без перезагрузки, удаление с подтверждением и анимацией | `views/CatalogView.vue`, `components/ConfirmDialog.vue` |
| 5. Безопасность веба | 2-я цепочка, `formLogin`, CSRF | вход по JWT, защита маршрутов по ролям, недоступные кнопки не показываются, 403; на сервере — stateless-цепочка без CSRF | `stores/auth.js`, `access.js`, `config/SecurityConfig.java` |
| 6. Выдачи и «Мои книги» | `LoansPageController`, `hx-swap-oob` | форма выдачи + таблица, ошибки правил над формой, отметка просрочки штампом; «Мои книги» — карточки с отсчётом дней | `views/LoansView.vue`, `views/MyLoansView.vue` |
| 7. WebSocket | STOMP по сессии | STOMP по JWT, таблица обновляется у всех, новая строка подсвечивается | `stores/realtime.js`, `views/LoansView.vue` |
| Доп. | `convertAndSendToUser`, всплывающее окно | то же + при входе напоминания по выдачам со сроком ≤ 2 дней | `App.vue`, `components/NoticeStack.vue` |

---

## 14. Путь одного действия: «Выдать книгу»

```
1. LoansView.vue      человек вводит R-00004 и ISBN, нажимает «Выдать»
                      @submit.prevent="issue" — страница не перезагружается
2. api/library.js     api.issue('R-00004', '9785170906302')
3. api/http.js        fetch POST /api/loans
                      Authorization: Bearer eyJ...   Content-Type: application/json
                      {"cardNumber":"R-00004","isbn":"9785170906302"}
4. Vite (:5173)       прокси пересылает на http://localhost:8080/api/loans
5. Spring Security    API-цепочка: подпись и срок JWT, роль LIBRARIAN
6. LoanController     @Valid IssueRequest → LibraryService.issueBook(...)
7. LibraryService     @Transactional: блокировка строки книги, правила выдачи, INSERT INTO loans
                      publishEvent(LoanEvent ISSUED) → COMMIT
8. LoanEventNotifier  AFTER_COMMIT → /topic/loans
9. Ответ              201 {"id":1,"title":"Война и мир","readerName":"...","dueOn":"2026-12-26",...}
10. LoansView.vue     message = «Война и мир выдана...», перечитать таблицу, подсветить строку
11. Другие вкладки    получили STOMP-сообщение → тоже перечитали таблицу
```

При нарушении правила (нет экземпляров, лимит, просрочка) на шаге 7 бросается исключение → 409 ProblemDetail → `ApiError` → текст над формой, введённое остаётся.

---

## 15. Дизайн

| Решение | Почему |
|---|---|
| Палитра «чернила и полка»: тёмно-синий `#1B2A4A`, холодная бумага `#F6F7FA`, зелёный `#2E7D5B` (свободна), красный `#C8342B` (просрочка), латунь `#B8862B` | библиотечные материалы: переплёт, полки, штамп |
| Шрифты Unbounded (заголовки) и Golos Text (текст) | оба с хорошей кириллицей; Golos создан для русских интерфейсов |
| «Корешок» вместо пустой обложки, цвет из ISBN | у каждой книги свой узнаваемый вид, даже без картинки |
| Точки экземпляров | наличие видно с одного взгляда |
| Красный штамп «ПРОСРОЧЕНО» | как настоящий штамп в формуляре |
| Анимация только в ответ на события | подсветка строки, пришедшей по WebSocket; уведомления выезжают сбоку; при «уменьшить движение» анимации отключаются |
| Доступность | видимый фокус клавиатуры, ссылка «К содержимому», `<dialog>` для подтверждения, подписи у полей |

Все токены — в `styles/main.css` (`--ink`, `--spine`, `--stamp` и т. д.).

---

## 16. Тесты

```bash
cd frontend && npm test
```

`src/logic.test.js` (Vitest, 7 тестов): чтение JWT с кириллицей и проверка срока; цвет корешка один для одного ISBN; правила доступа к страницам (аноним → вход с возвратом, читатель на странице персонала → 403, библиотекарь проходит); подсчёт дней и склонения.

Бэкенд: `mvn clean verify` — 252 теста, в том числе `WebSocketIntegrationTest`: подключение по JWT, отказ без токена и с поддельным токеном, отказ с чужого адреса (Origin), рассылка после коммита, личные уведомления только владельцу.

Ручная проверка в браузере (сделана): регистрация с ошибками под полями, вход, 403 для читателя, поиск с обновлением адреса, живое обновление выдач, ошибка «нет экземпляров» над формой, конфликт версий, «Мои книги» с просрочкой, напоминание при входе.

---

## 17. Вопросы преподавателя и ответы

**Что такое SPA?**
Одностраничное приложение: браузер один раз загружает JavaScript-приложение, дальше страницы меняются без перезагрузки, а данные приходят с сервера в JSON.

**Почему Vue, а не React?**
Шаблоны Vue похожи на обычный HTML (как Thymeleaf), реактивность встроена, меньше кода для форм и таблиц. Для этого проекта разница небольшая: оба работают с тем же REST API.

**Что такое компонент?**
Самостоятельный кусок интерфейса: разметка, логика и стили в одном `.vue`-файле. Например, `CopiesMeter.vue` показывает наличие экземпляров и используется и в каталоге, и на карточке.

**Что такое реактивность?**
Vue следит за данными (`ref`, `reactive`) и сам перерисовывает места страницы, где они используются. Мы меняем данные, а не HTML.

**Чем `computed` отличается от `watch`?**
`computed` — значение, которое вычисляется из других (список активных выдач из всех выдач). `watch` — действие при изменении (поменялся адрес — загрузить книги).

**Как сделан поиск при вводе без HTMX?**
`v-model` связывает поле с переменной, `watch` ждёт 300 мс тишины и записывает параметры в адрес, изменение адреса запускает запрос к `/api/books/catalog`.

**Зачем роутер?**
Связывает адрес с компонентом-страницей без перезагрузки, даёт параметры пути (`:isbn`), страницу 404 и проверку доступа перед переходом.

**Если проверить роли в браузере, можно же обойти?**
Можно, но толку нет: каждый запрос проверяет сервер (JWT, `SecurityFilterChain`, `@PreAuthorize`). Проверка в браузере только прячет недоступное.

**Где хранится токен и почему?**
В `sessionStorage`: переживает F5, исчезает при закрытии вкладки. Cookie потребовала бы CSRF-защиты. Риск XSS снижен экранированием Vue и коротким сроком токена.

**Что происходит, когда токен истёк?**
Сервер отвечает 401, `http.js` один раз обновляет пару через `/api/auth/refresh` и повторяет запрос. Если и refresh недействителен — выход и страница входа «Сеанс истёк».

**Почему больше не нужен CSRF?**
CSRF опасен, когда браузер сам прикладывает cookie к запросу с чужого сайта. Теперь вход по JWT в заголовке `Authorization`, его браузер сам не подставит.

**Как WebSocket узнаёт пользователя без сессии?**
JWT передаётся в заголовке кадра STOMP `CONNECT`; `StompJwtAuthenticationInterceptor` проверяет его и записывает пользователя в сессию WebSocket. По нему работают права на подписки и личные очереди.

**Зачем прокси в Vite?**
Чтобы браузер ходил на один адрес (:5173): тогда не нужен CORS для REST, а `/ws` проходит на бэкенд.

**Как фронтенд показывает ошибки сервера?**
`http.js` превращает ProblemDetail в `ApiError` с текстом и ошибками по полям; формы выводят их под полями или над формой.

---

## 18. Шпаргалка

```
.vue-файл = <script setup> (логика) + <template> (разметка) + <style scoped> (стили)

ref(x)            реактивная переменная (.value в скрипте)
reactive({...})   реактивный объект (формы)
computed(fn)      вычисляемое значение
watch(src, fn)    действие при изменении
onMounted / onUnmounted   появился / убран со страницы

{{ x }}           вывести        v-if / v-for / :key    условие / цикл
:attr="x"         атрибут        @click / @submit.prevent   события
v-model="x"       двусторонняя связь с полем ввода

Router:  routes → <RouterView/>, <RouterLink to>, meta.roles + beforeEach
Pinia:   defineStore → state / getters / actions, useXxxStore() в любом компоненте
API:     api/library.js → api/http.js (JWT, ProblemDetail → ApiError, refresh при 401)
STOMP:   stores/realtime.js, JWT в кадре CONNECT, realtime.on(адрес, fn) → функция отписки

Запуск:  docker compose up -d   |   mvn spring-boot:run   |   cd frontend && npm run dev
Тесты:   mvn clean verify       |   cd frontend && npm test
```
