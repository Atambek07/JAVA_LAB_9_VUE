# Фронтенд в Docker: Vue-приложение в nginx

[← Оглавление](00_ОГЛАВЛЕНИЕ.md)

Что добавляет вариант на Vue к ЛР 9 и как это объяснить на защите. Всё про сам бэкенд в Docker (образ, профили, `AppProperties`, Actuator, метрики, журналы, graceful shutdown) — в [`../lab9/LAB9_DEFENSE.md`](../lab9/LAB9_DEFENSE.md); про устройство Vue — в [`../lab8-vue/VUE_GUIDE.md`](../lab8-vue/VUE_GUIDE.md).

## Содержание

1. [Картина целиком](#1-картина-целиком)
2. [Почему фронтенду нужен свой контейнер](#2-почему-фронтенду-нужен-свой-контейнер)
3. [Dockerfile фронтенда построчно](#3-dockerfile-фронтенда-построчно)
4. [nginx.conf построчно](#4-nginxconf-построчно)
5. [WebSocket через nginx](#5-websocket-через-nginx)
6. [Compose: сервис web](#6-compose-сервис-web)
7. [Разработка и Docker — два режима](#7-разработка-и-docker--два-режима)
8. [Как проверить](#8-как-проверить)
9. [Дизайн интерфейса](#9-дизайн-интерфейса)
10. [Вопросы преподавателя и ответы](#10-вопросы-преподавателя-и-ответы)

---

## 1. Картина целиком

```
Браузер ── http://localhost:8081 ──► web (nginx, uid 101)
                                      ├── /            → файлы SPA (index.html, /assets/*.js, *.css)
                                      ├── /books, /loans… → index.html (маршруты решает Vue Router)
                                      ├── /api/**      → app:8080 (REST, JWT)
                                      └── /ws          → app:8080 (WebSocket, STOMP по JWT)
                                                           │
                                         db (PostgreSQL) ◄─┘   prometheus ─► app:9091   grafana ─► prometheus
```

Для браузера всё приходит с одного адреса (`:8081`), поэтому CORS для REST не нужен. Контейнеры видят друг друга по именам сервисов Compose (`app`, `db`).

## 2. Почему фронтенду нужен свой контейнер

- **Разные инструменты.** Фронтенд собирается Node.js (`npm run build`), а работает как набор статических файлов. Java ему не нужна, Node в рабочем образе тоже.
- **nginx отдаёт статику** быстрее и проще, чем Spring Boot, умеет кэшировать и сжимать файлы, и он же — единая точка входа: пересылает `/api` и `/ws` в приложение.
- **Независимое обновление.** Поменяли страницу — пересобирается только образ `web` (секунды), бэкенд не трогается.

## 3. Dockerfile фронтенда построчно

`frontend/Dockerfile`:

```dockerfile
FROM node:24-alpine AS build                 # этап 1: Node для сборки
WORKDIR /app
COPY package.json package-lock.json ./       # сначала только описание зависимостей
RUN --mount=type=cache,target=/root/.npm npm ci --no-fund --no-audit
COPY . .                                     # потом исходники
RUN npm run build                            # → /app/dist (index.html + assets)

FROM nginxinc/nginx-unprivileged:1.29-alpine # этап 2: только nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
```

| Строка | Зачем |
|---|---|
| два `FROM` | многоэтапная сборка, как у бэкенда: Node и `node_modules` (сотни МБ) в итоговый образ не попадают |
| `COPY package*.json` раньше `COPY . .` | пока зависимости не менялись, слой `npm ci` берётся из кэша; правка страницы пересобирает только `npm run build` |
| `npm ci` | ставит ровно версии из `package-lock.json` — сборка повторяемая |
| `--mount=type=cache` | кэш npm переживает пересборки (BuildKit) |
| `nginx-unprivileged` | nginx работает **не от root** (uid 101) и слушает порт 8080 — то же требование безопасности, что у бэкенда |
| `.dockerignore` | `node_modules/` и `dist/` не уходят в контекст сборки |

Результат: образ **54,5 МБ**, пользователь `nginx` (uid 101).

## 4. nginx.conf построчно

`frontend/nginx.conf`:

```nginx
server {
    listen 8080;
    root /usr/share/nginx/html;
    client_max_body_size 3m;                       # загрузка обложек до 2 МБ (ЛР 7)
    gzip on;                                       # сжатие JS, CSS, JSON

    location /api/ {                               # REST → Spring Boot
        proxy_pass http://app:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;                    # пакетный запрос к Open Library
    }

    location /ws {                                 # WebSocket → Spring Boot
        proxy_pass http://app:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 1h;
    }

    location /assets/ {                            # файлы с хешем в имени не меняются
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    location / {                                   # маршруты SPA
        add_header Cache-Control "no-cache";
        try_files $uri $uri/ /index.html;
    }
}
```

- **`try_files … /index.html` — fallback SPA.** Адреса `/books/9785…` или `/loans` — не файлы на диске, а маршруты Vue Router. Без этой строки F5 на `/loans` дал бы 404. nginx отдаёт `index.html`, Vue читает адрес и показывает нужную страницу.
- **Кэш.** Vite кладёт в имя файла хеш содержимого (`index-DvoqhNf8.js`). Новая версия — новое имя, поэтому такие файлы можно кэшировать на год. А `index.html` — `no-cache`: браузер всегда узнаёт, какие файлы актуальны.
- **`X-Request-Id`** клиента nginx передаёт как есть, поэтому идентификатор запроса из ЛР 9 работает и через прокси.

## 5. WebSocket через nginx

1. WebSocket начинается как обычный HTTP-запрос с заголовками `Upgrade: websocket`, `Connection: Upgrade`. nginx по умолчанию их не пересылает — поэтому в `location /ws` они заданы явно, и `proxy_http_version 1.1` (апгрейд есть только в HTTP/1.1).
2. `proxy_read_timeout 1h` — соединение может долго молчать между событиями; без этого nginx закрыл бы его через 60 с.
3. **Origin.** Браузер присылает `Origin: http://localhost:8081`. Бэкенд пускает рукопожатие `/ws` только с адресов из `app.web.allowed-origins` (`AppProperties.web`, переменная `APP_WEB_ALLOWED_ORIGINS`). В Compose туда подставляется адрес фронтенда. Пустой список — приложение не стартует и называет переменную (`AppPropertiesTest`).
4. **Вход.** Сам STOMP аутентифицируется по JWT в заголовке кадра `CONNECT` (`StompJwtAuthenticationInterceptor`) — как в ЛР 8 на Vue.

## 6. Compose: сервис web

```yaml
web:
  build: ./frontend
  image: library-lab9-vue-web:latest
  ports:
    - "${WEB_PORT:-8081}:8080"
  depends_on:
    app:
      condition: service_healthy      # nginx стартует, когда приложение готово (readiness)
  healthcheck:
    test: ["CMD", "wget", "-q", "-O", "/dev/null", "http://localhost:8080/"]
```

У приложения добавлена переменная:

```yaml
APP_WEB_ALLOWED_ORIGINS: ${APP_WEB_ALLOWED_ORIGINS:-http://localhost:8081,http://127.0.0.1:8081}
```

Проект Compose называется `library-lab9-vue`, образы — `library-lab9-vue-app` и `library-lab9-vue-web`: тома и образы не пересекаются с обычной ЛР 9.

Новые переменные `.env` (`.env.example`):

| Переменная | Умолчание | Смысл |
|---|---|---|
| `WEB_PORT` | `8081` | порт SPA на хосте |
| `APP_WEB_ALLOWED_ORIGINS` | `http://localhost:8081,http://127.0.0.1:8081` | с каких адресов страницы можно открыть WebSocket; при смене `WEB_PORT` поменять и здесь |

## 7. Разработка и Docker — два режима

| | Разработка | Docker (как на сервере) |
|---|---|---|
| Фронтенд | `npm run dev` — Vite, :5173, горячая перезагрузка | `web` — nginx, :8081, собранные файлы |
| Прокси `/api`, `/ws` | Vite (`vite.config.js`) | nginx (`nginx.conf`) |
| Бэкенд | `./mvnw spring-boot:run`, профиль dev | контейнер `app`, профиль prod |
| Разрешённый Origin | `http://localhost:5173` (умолчание) | `http://localhost:8081` (Compose) |

Код фронтенда один и тот же: он всегда обращается к относительным адресам `/api/...` и `/ws`, а куда их переслать — решает Vite или nginx.

## 8. Как проверить

```bash
docker compose up --build -d
docker compose ps                                              # db, app, web — healthy
docker images library-lab9-vue-web                             # ≈ 55 МБ
docker run --rm --entrypoint id library-lab9-vue-web           # uid=101(nginx)
curl -s -o /dev/null -w '%{http_code}\n' localhost:8081/loans  # 200 — fallback SPA
curl -s 'localhost:8081/api/books?size=1' | jq .totalElements  # API через nginx
curl -sI localhost:8081/api/books -H 'X-Request-Id: via-nginx' | grep -i x-request-id
```

В браузере: <http://localhost:8081>, войти библиотекарем, открыть «Выдачи» — рядом с заголовком «В реальном времени» с зелёной точкой: WebSocket через nginx подключён.

## 9. Дизайн интерфейса

В этой лабе интерфейс прошёл полировку по двум наборам правил — `unslop` (как убрать «шаблонность») и `apple-design` (отклик, материалы, движение):

| Правило | Что сделано |
|---|---|
| Сетка 4 px | все отступы, высоты и размеры — кратны 4 (40 px кнопки, 36 px пункты меню, 24 px отступы панелей) |
| Не всё — «пилюля» | радиусы по размеру: 6–8 px кнопки и поля, 14 px карточки, 20 px панели |
| Тихая обвязка, одно яркое место | шапка и кнопки нейтральные; цвет и материал — в корешках книг, полке на входе, большой цифре дней |
| Без цветных полос сбоку | статус передаёт цвет цифры или точка; сообщения — тонированная поверхность с тонкой линией |
| Материал (Apple) | шапка — полупрозрачный слой с размытием, контент прокручивается под ней; при `prefers-reduced-transparency` — сплошная |
| Отклик на нажатие | кнопки сжимаются до 0,97 в момент нажатия, а не после |
| Одна кривая движения | `cubic-bezier(0.22, 1, 0.36, 1)` и три длительности (140, 200, 360 мс) |
| Пространственная последовательность | уведомления и удалённые строки уходят туда же, откуда пришли (вправо); окно подтверждения «материализуется» из центра с затемнением фона |
| Один акцент на график | в отчётах лидер — зелёный, остальные бары нейтральные |
| Тексты | подзаголовки и подписи без точки в конце, без восклицательных знаков |
| Фирменная деталь | библиотечный штамп «ПРОСРОЧЕНО» |

## 10. Вопросы преподавателя и ответы

**Зачем отдельный контейнер для фронтенда, если Spring Boot умеет отдавать статику?**
Сборке нужен Node, а работе — только статические файлы. nginx отдаёт их быстрее, кэширует и сжимает, и служит единой точкой входа (прокси `/api`, `/ws`). Фронтенд обновляется независимо от бэкенда.

**Почему образ фронтенда такой маленький?**
Многоэтапная сборка: Node и `node_modules` остаются в первом этапе, в итоговый образ попадают только nginx и папка `dist` — 54,5 МБ.

**Почему F5 на `/loans` не даёт 404?**
`try_files $uri $uri/ /index.html`: если файла нет, nginx отдаёт `index.html`, а нужную страницу по адресу выбирает Vue Router.

**Почему не нужен CORS?**
Браузер ходит только на `:8081`; nginx пересылает `/api` и `/ws` в контейнер `app` внутри сети Compose. Для браузера это один источник.

**Что нужно, чтобы WebSocket работал через прокси?**
Передать заголовки `Upgrade` и `Connection`, HTTP/1.1, длинный таймаут чтения. А бэкенд должен разрешить Origin страницы (`APP_WEB_ALLOWED_ORIGINS`).

**Почему nginx не от root?**
Как и бэкенд: при уязвимости в веб-сервере взломщик получает права обычного пользователя, а не root. Образ `nginx-unprivileged` слушает непривилегированный порт 8080.

**Как кэшируются файлы и почему пользователь не увидит старую версию?**
Файлы в `/assets/` имеют хеш в имени и кэшируются на год; `index.html` — `no-cache`, он всегда свежий и ссылается на новые имена файлов.
