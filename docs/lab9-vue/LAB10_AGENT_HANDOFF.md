# Передача в ЛР 10 (вариант на Vue)

Факты — как есть; предположения помечены словом «предположение».

## 1. Текущее состояние

- Путь: `/home/atambek/Workspace/02_UNIVERSITY_LABS/01_Java_Course/LibraryProject_Lab9_Vue/library`, репозиторий `Atambek07/JAVA_LAB_9_VUE`, ветка `main`.
- Основа: бэкенд `LibraryProject_Lab9` (все задания ЛР 9) + изменения варианта на Vue из `JAVA_LAB_8_VUE` + фронтенд в nginx-контейнере.
- `./mvnw clean verify` (2026-12-12): **303 теста, 0 падений**; JaCoCo: строки 85,4 %, инструкции 85,1 %, ветви 72,8 %.
- `cd frontend && npm test`: 7 тестов; `npm run build` проходит.
- `docker compose up --build -d` поднят и проверен в браузере на <http://localhost:8091> (порты этой машины, см. п. 3): вход, каталог, выдачи с обновлением по WebSocket через nginx.

## 2. Стек

Java 21, Spring Boot 4.1.2, Spring Security 7.1.2, Hibernate 7, PostgreSQL 17, Flyway, springdoc 3.1.1, Micrometer + Prometheus, Grafana 12.1. Фронтенд: Node 24, Vue 3.5, Vue Router 5.7, Pinia 4.1, @stomp/stompjs 7.5, Vite 8.4, Vitest 5.1, @fontsource Unbounded и Golos Text. Образы: `eclipse-temurin:21-jdk` → `21-jre-alpine` (app, 286 МБ), `node:24-alpine` → `nginxinc/nginx-unprivileged:1.29-alpine` (web, 54,5 МБ).

## 3. Окружение на этой машине

- `export JAVA_HOME=/home/atambek/.jdks/ms-21.0.12.1`.
- `.env` скопирован из ЛР 9 (права 600, не в git), порты изменены, чтобы не конфликтовать с запущенной ЛР 9: `DB_PORT=6793`, `APP_PORT=8092`, `PROMETHEUS_PORT=9097`, `GRAFANA_PORT=3007`, `WEB_PORT=8091`, `APP_WEB_ALLOWED_ORIGINS=http://localhost:8091,http://127.0.0.1:8091`.
- Проект Compose `library-lab9-vue` (контейнеры `library-lab9-vue-*`, свои тома).
- Личная папка `docs/local/` (в `.gitignore`): демо-учётки с паролями, `demo-data.sql`, `load-demo.sh` (`bash docs/local/load-demo.sh library-lab9-vue-db-1`). Демо-данные залиты в БД этого стека.

## 4. Схема БД

Как в ЛР 9: миграции `V1__init` … `V7__refresh_tokens`. **Следующий свободный номер — V8** (ЛР 10: брони, штрафы, журнал — предположение по нумерации обычной ЛР 10: `V8__reservations`, `V9__fines`, `V10__audit_log`, `V11__optimistic_versions`).

## 5. Что отличается от обычной ЛР 9

- Удалены страницы Thymeleaf (`*PageController`, `BookForm`, `PageModelAdvice`, `templates/`, `static/`) и их тесты; зависимости Thymeleaf, HTMX, WebJars.
- `config/SecurityConfig`: цепочка `@Order(2)` — stateless, CSRF выключен, `permitAll` (там `/ws`, `/error`), с `RequestIdFilter.rememberUser()`.
- `config/StompJwtAuthenticationInterceptor`, `config/WebSocketConfig` (`@Order(HIGHEST_PRECEDENCE + 99)`, origin из `AppProperties.web`), `config/WebSocketSecurityConfig` (бин `csrfChannelInterceptor`).
- `AppProperties.Web(List<String> allowedOrigins)` с `@NotEmpty`; `TestAppProperties` и `AppPropertiesTest` обновлены.
- `LoanResponse` + `title`, `readerName`.
- `frontend/` с `Dockerfile`, `nginx.conf`, `.dockerignore`; сервис `web` в `compose.yaml`; `frontend/` в корневом `.dockerignore`.

## 6. Неприкасаемые контракты

REST API ЛР 3–9 и таблица прав ЛР 6; `LoanResponse` только расширен. STOMP: `/ws`, `/topic/loans` (LIBRARIAN, ADMIN), `/user/queue/notifications` (READER), вход — JWT в CONNECT. Actuator на порту 9091 в prod.

## 7. Тесты

Как в ЛР 9, минус `WebPagesIntegrationTest`, `WebSecurityIntegrationTest`, `BrowserSession`; `WebSocketIntegrationTest` — на JWT (6); `AppPropertiesTest` — 7 (+ пустые origin). Фронтенд — `frontend/src/logic.test.js` (7).

## 8. Особенности и долги

- В истории git есть `target/library-1.0-SNAPSHOT.jar` (57 МБ) из прошлых лаб.
- Документы варианта на Vue: `docs/lab8-vue/VUE_GUIDE.md`, `docs/lab9-vue/12_ФРОНТЕНД_В_DOCKER.md`; полного руководства и ответов именно для варианта на Vue нет — REST-часть в `docs/lab9/` верна.
- Токены в `sessionStorage`; напоминание о сроке при каждой полной загрузке SPA.
- Нет компонентных тестов Vue.

## 9. Что ЛР 10 берёт из этой

- **Бронирование:** REST как в обычной ЛР 10 (`/api/me/reservations`, `/api/reservations`), во фронтенде — кнопка «Забронировать» на `BookView`, брони на `MyLoansView`, очередь на карточке для персонала; уведомление о закреплении — через уже готовую подписку `/user/queue/notifications` в `App.vue`.
- **Штрафы:** `/api/me/fines`, `/api/fines`, `POST /api/fines/{id}/pay`, отчёт `/api/reports/fines` — блоки на «Моих книгах», на «Выдачах» и в «Отчётах».
- **Журнал:** `GET /api/admin/audit` + новая страница `/admin/audit` (роль ADMIN, фильтры, пагинация) и пункт меню для ADMIN.
- **Демонстрация:** `docker compose up --build` с пустой БД; демо-данные — расширить `docs/local/demo-data.sql` бронями и штрафами (предположение).

## 10. Правила для агента ЛР 10

- Новая папка `LibraryProject_Lab10_Vue`, репозиторий `JAVA_LAB_10_VUE`; сразу сменить origin. Возможная основа — бэкенд `LibraryProject_Lab10` + перенос изменений Vue (так сделана эта лаба).
- Коммит и пуш после каждого шага.
- Без атрибуции Claude в коммитах.
- Каждый новый экран — через скиллы `unslop` и `apple-design` (просьба пользователя), токены — `frontend/src/styles/main.css`.
- Объяснять Vue-решения простыми словами в документации: пользователь учит Vue.

## 11. Документация

`README.md`, `docs/lab9-vue/12_ФРОНТЕНД_В_DOCKER.md`, `docs/lab9-vue/LAB10_AGENT_HANDOFF.md`, `docs/lab8-vue/*`, `docs/lab3 … lab9/`.
