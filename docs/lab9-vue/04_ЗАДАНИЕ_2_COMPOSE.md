# 04. Задание 2. Запуск через Docker Compose

[← Оглавление](00_ОГЛАВЛЕНИЕ.md)

## Что требует методичка

- сервис приложения в `compose.yaml`: сборка из Dockerfile; запуск после готовности БД (`depends_on` с `service_healthy`); проверка БД `pg_isready`; переменные из `.env`; каталог файлов (ЛР 7) — в именованном томе;
- `.env.example` со всеми переменными и описанием; `.env` в проект не входит;
- `docker compose up --build` работает на машине без Java; данные переживают перезапуск.

## Теория

**Docker Compose** описывает несколько контейнеров (сервисов) в одном файле и поднимает их одной командой.

| Понятие | Что значит |
|---|---|
| сервис | контейнер со своими настройками (`db`, `app`, `web`…) |
| сеть | общая для всех сервисов; обращение по имени сервиса |
| том | хранилище вне контейнера: контейнер удалили — данные остались |
| `healthcheck` | команда, которой Docker проверяет, что сервис **готов** |
| `depends_on` + `service_healthy` | не запускать, пока зависимость не готова |
| `env_file` | переменные окружения из файла |

## Порядок запуска

```mermaid
sequenceDiagram
    participant DC as docker compose up
    participant DB as db (postgres:17)
    participant APP as app
    participant WEB as web
    DC->>DB: старт
    loop каждые 5 с
        DC->>DB: pg_isready
    end
    DB-->>DC: healthy (принимает подключения)
    DC->>APP: старт (depends_on: db service_healthy)
    APP->>DB: Flyway применяет миграции
    loop каждые 10 с
        DC->>APP: wget :9091/actuator/health/readiness
    end
    APP-->>DC: healthy
    DC->>WEB: старт (depends_on: app service_healthy)
```

### `depends_on` без условия и с условием

```mermaid
flowchart LR
    subgraph Без["depends_on: [db]"]
        a1["db: контейнер запущен"] --> a2["app стартует сразу"] --> a3["PostgreSQL ещё не принимает<br/>подключения → app падает"]
    end
    subgraph С["depends_on: db: condition: service_healthy"]
        b1["db: pg_isready = OK"] --> b2["только теперь app"] --> b3["подключение успешно"]
    end
```

Контейнер PostgreSQL **запускается** за секунду, а **готов** принимать запросы через несколько секунд. Без условия приложение подключилось бы раньше и упало.

## `compose.yaml` (главное)

```yaml
name: library-lab9-vue

services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: ${DB_PASSWORD:?DB_PASSWORD не задан в .env}   # без пароля Compose не стартует
    ports:
      - "127.0.0.1:${DB_PORT:-6767}:5432"            # только localhost
    volumes:
      - library-db-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-library} -d ${POSTGRES_DB:-library}"]

  app:
    build: .
    env_file:
      - path: .env
        required: true                               # секреты: DB_PASSWORD, JWT_SECRET, ADMIN_*
    environment:
      SPRING_PROFILES_ACTIVE: prod
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/${POSTGRES_DB:-library}   # имя сервиса db
      APP_STORAGE_DIR: /app/storage
      APP_WEB_ALLOWED_ORIGINS: ${APP_WEB_ALLOWED_ORIGINS:-http://localhost:8081,http://127.0.0.1:8081}
    volumes:
      - library-storage:/app/storage                 # обложки и отчёты ЛР 7
    depends_on:
      db:
        condition: service_healthy
    stop_grace_period: 30s                           # задание 8
    healthcheck:
      test: ["CMD", "wget", "-q", "-O", "/dev/null", "http://localhost:9091/actuator/health/readiness"]

  web: …           # фронтенд, файл 12
  prometheus: …    # доп. задание, файл 11
  grafana: …

volumes:
  library-db-data:
  library-storage:
```

- `SPRING_DATASOURCE_URL` — Spring сам превращает переменную в свойство `spring.datasource.url` (relaxed binding). Внутри сети адрес БД — `db:5432`.
- `${DB_PASSWORD:?…}` — если переменной нет, Compose остановится и напишет текст ошибки.
- `name: library-lab9-vue` — свой проект: тома и контейнеры не пересекаются с обычной ЛР 9.

## Секреты и `.env`

```mermaid
flowchart LR
    EX[".env.example<br/>в git, пустые значения<br/>и описание каждой переменной"] -- "cp" --> ENV[".env<br/>НЕ в git (.gitignore)<br/>настоящие значения, права 600"]
    ENV -- "env_file" --> APP["контейнер app"]
    ENV -- "${…} в compose.yaml" --> DB["контейнер db"]
```

`.env.example` перечисляет все переменные: `DB_PASSWORD`, `DB_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `APP_PORT`, `APP_STORAGE_DIR`, cron-расписания, `APP_OPENLIBRARY_*`, `PROMETHEUS_PORT`, `GRAFANA_*`, `WEB_PORT`, `APP_WEB_ALLOWED_ORIGINS` — с пояснением каждой.

## Данные переживают перезапуск

```mermaid
flowchart LR
    U1["docker compose down"] --> R["контейнеры удалены"]
    R --> V[("тома library-db-data,<br/>library-storage — на месте")]
    V --> U2["docker compose up -d"]
    U2 --> OK["книги, пользователи, обложки на месте"]
    X["docker compose down -v"] -.-> DEL["тома удалены — данные потеряны"]
```

## Как проверить

```bash
docker compose up --build -d
docker compose ps                    # db, app, web — healthy
docker compose down && docker compose up -d
```

После повторного запуска демо-читатели и выдачи на месте. На машине без Java команда тоже работает: JDK есть только внутри образа сборки.

## Что сказать преподавателю

> «В Compose пять сервисов. Приложение собирается из Dockerfile и стартует только когда БД ответила на `pg_isready` — это `depends_on` с `service_healthy`; без условия оно стартовало бы раньше БД и упало. Секреты — в `.env`, его нет в git, есть `.env.example` с описанием. Данные и обложки — в именованных томах, поэтому переживают перезапуск».
