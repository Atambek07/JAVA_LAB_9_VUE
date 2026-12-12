# Передача в ЛР 9 (вариант на Vue)

Факты отмечены как есть; предположения помечены словом «предположение».

## 1. Текущее состояние

- Путь: `/home/atambek/Workspace/02_UNIVERSITY_LABS/01_Java_Course/LibraryProject_Lab8_Vue/library`, репозиторий `Atambek07/JAVA_LAB_8_VUE`, ветка `main`.
- Основа: копия `LibraryProject_Lab8` (Thymeleaf), интерфейс заменён SPA на Vue 3 в `frontend/`.
- `mvn clean verify` (2026-12-12): **252 теста, 0 падений**, JaCoCo: строки 84,3 %, инструкции 83,9 %, ветви 71,3 % (порог ЛР 8 — 60 %).
- `cd frontend && npm test`: **7 тестов**, `npm run build` проходит.
- Ручная проверка в браузере пройдена (регистрация, вход, 403, поиск, живое обновление выдач, ошибка правила, конфликт версий, «Мои книги», напоминание).

## 2. Стек

Java 21, Spring Boot 4.1.2, Spring Security 7.1.2, Hibernate 7, PostgreSQL 17, Flyway, springdoc 3.1.1. Фронтенд: Node 24, Vue 3.5, Vue Router 5.7, Pinia 4.1, @stomp/stompjs 7.5, Vite 8.4, Vitest 5.1, шрифты @fontsource Unbounded и Golos Text.

## 3. Окружение на этом компьютере

- `export JAVA_HOME=/home/atambek/.jdks/ms-21.0.12.1`.
- Порт 6767 занят общим контейнером `library-postgres` (проект прошлых лаб) — для этой копии использовалась отдельная БД: контейнер `library-lab8vue-db`, том `library-lab8vue-db-data`, порт `127.0.0.1:6792` (`DB_PORT=6792`, `DB_PASSWORD=secret`).
- `.env` в `library/` (не в git) содержит `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`; подхватывается `spring.config.import=optional:file:.env[.properties]`.
- Запуск: `mvn spring-boot:run` (`:8080`) и `cd frontend && npm run dev` (`:5173`, прокси `/api` и `/ws` на `:8080`, переменная `BACKEND_URL`).
- В `compose.yaml` всё ещё `container_name: library-postgres` — конфликтует с контейнером прошлых лаб.

## 4. Схема БД

Без изменений относительно ЛР 8: миграции `V1__init`, `V2__seed`, `V3__add`, `V4__book_version`, `V5__rename_users_to_persons`, `V6__auth_users`, `V7__refresh_tokens`. **Следующий свободный номер — V8.**

## 5. Пакеты и классы (что поменялось)

- Удалены: `web/*PageController`, `web/BookForm`, `web/PageModelAdvice`, `templates/`, `static/`, зависимости Thymeleaf, HTMX, WebJars.
- `config/SecurityConfig`: API-цепочка `@Order(1)` как в ЛР 6; веб-цепочка `spaSecurityFilterChain` `@Order(2)` — stateless, CSRF выключен, `permitAll` (там только `/ws` и `/error`).
- `config/StompJwtAuthenticationInterceptor` (новый): JWT из заголовка `Authorization` кадра CONNECT → пользователь сессии STOMP.
- `config/WebSocketConfig`: `@Order(HIGHEST_PRECEDENCE + 99)` (раньше Security `+100`), `setAllowedOriginPatterns(app.web.allowed-origins)`, регистрация перехватчика.
- `config/WebSocketSecurityConfig`: бин `csrfChannelInterceptor` — пустой перехватчик, отключает CSRF STOMP.
- `web/LoanResponse`: добавлены `title`, `readerName`.
- Фронтенд: см. `docs/lab8-vue/VUE_GUIDE.md`, раздел 4.

## 6. Неприкасаемые контракты

REST API ЛР 3–7 и таблица прав ЛР 6 не менялись. `LoanResponse` только расширен. STOMP: `/ws`, `/topic/loans` (LIBRARIAN, ADMIN), `/user/queue/notifications` (READER), вход по JWT в CONNECT.

## 7. Тесты

Бэкенд: как в ЛР 8, минус `WebPagesIntegrationTest`, `WebSecurityIntegrationTest`, `BrowserSession`; `WebSocketIntegrationTest` переписан на JWT (6 тестов, в т. ч. отказ без токена, с поддельным токеном, с чужого Origin). Фронтенд: `frontend/src/logic.test.js`.

## 8. Особенности и долги

- В истории git есть `target/library-1.0-SNAPSHOT.jar` (57 МБ) из прошлых лаб — GitHub предупреждает при пуше.
- Не сделаны для варианта Vue: `LAB8_COMPLETE_GUIDE`, `API_EXAMPLES`, `LAB8_ANSWERS` (есть версии Thymeleaf в `docs/lab8/`, REST-часть в них верна).
- Токены во фронтенде в `sessionStorage` (осознанный компромисс, описан в VUE_GUIDE).
- Напоминание о сроке показывается при каждой полной загрузке SPA (как раньше на каждой странице).
- Нет компонентных тестов Vue (только логика).

## 9. Что ЛР 9 берёт из этой

- **Dockerfile:** бэкенд как в ЛР 9; фронтенд — предположение: отдельный образ `node` (сборка) → `nginx` (раздача `dist/`, прокси `/api` и `/ws` на `app:8080`, fallback на `index.html`). Тогда `app.web.allowed-origins` нужно задать адресом nginx.
- **Compose:** добавить сервис фронтенда; убрать `container_name: library-postgres`; именованный том хранения.
- **`AppProperties`:** включить `app.web.allowed-origins` и всё из ЛР 6–8.
- **Actuator, метрики, requestId, graceful shutdown** — как в обычной ЛР 9; во фронтенде можно показывать `requestId` из ProblemDetail в сообщениях об ошибке.

## 10. Правила для агента ЛР 9

- Новая папка `LibraryProject_Lab9_Vue`, репозиторий `JAVA_LAB_9_VUE`; сразу сменить origin (копия указывает на `JAVA_LAB_8_VUE`).
- Коммит и пуш после каждого шага (просьба пользователя).
- Без атрибуции Claude в коммитах.
- Пользователь учит Vue: каждое решение во фронтенде объяснять в документации простыми словами.
- Интерфейс должен оставаться красивым и «не скучным» (просьба пользователя).

## 11. Документация

- `README.md` — вариант на Vue.
- `docs/lab8-vue/VUE_GUIDE.md` — Vue с нуля, задания ЛР 8, вопросы на защите.
- `docs/lab8-vue/LAB9_AGENT_HANDOFF.md` — этот файл.
- `docs/lab3 … lab8/` — документы прошлых лаб и версии на Thymeleaf.
