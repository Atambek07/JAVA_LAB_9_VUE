# 06. Задание 4. Типизированная конфигурация AppProperties

[← Оглавление](00_ОГЛАВЛЕНИЕ.md)

## Что требует методичка

- record `AppProperties` с `@ConfigurationProperties(prefix = "app")` и `@Validated`; все параметры ЛР 6–8: секрет JWT, время жизни токена, адрес внешнего сервиса, каталог хранения, расписание отчёта;
- ограничения на каждый параметр; секрет — `@NotBlank` и не меньше 32 символов;
- компоненты получают параметры через `AppProperties`, без `@Value`;
- без обязательной переменной приложение не стартует и называет параметр.

## Теория: `@Value` против `@ConfigurationProperties`

```mermaid
flowchart LR
    subgraph Old["@Value в разных классах"]
        o1["@Value(app.jwt.secret)"]
        o2["@Value(app.openlibrary.base-url)"]
        o3["…ещё 10 мест"]
        o4["ошибка видна, только когда код<br/>впервые прочитает значение"]
    end
    subgraph New["AppProperties"]
        n1["все app.* в одном record"] --> n2["типы: Duration, Path, List"]
        n2 --> n3["@Validated: проверка ПРИ СТАРТЕ"]
        n3 --> n4["ошибка → приложение не стартует<br/>и называет параметр"]
    end
```

Принцип **fail fast**: лучше упасть сразу при запуске с понятным сообщением, чем работать с неправильными настройками и сломаться ночью.

## Как сделано — `config/AppProperties.java`

```mermaid
classDiagram
    class AppProperties {
        Jwt jwt
        Admin admin
        OpenLibrary openlibrary
        Storage storage
        Reports reports
        Notifications notifications
        Web web
    }
    class Jwt {
        String secret
        Duration accessTtl
        Duration refreshTtl
    }
    class Admin {
        String username
        String password
    }
    class OpenLibrary {
        String baseUrl
        Duration connectTimeout
        Duration readTimeout
        Duration cacheTtl
        Duration batchTimeout
        Duration retryDelay
    }
    class Storage {
        Path dir
    }
    class Reports {
        String overdueCron
    }
    class Notifications {
        String dueSoonCron
    }
    class Web {
        List~String~ allowedOrigins
    }
    AppProperties --> Jwt
    AppProperties --> Admin
    AppProperties --> OpenLibrary
    AppProperties --> Storage
    AppProperties --> Reports
    AppProperties --> Notifications
    AppProperties --> Web
```

```java
@Validated
@ConfigurationProperties(prefix = "app")
public record AppProperties(@Valid @NotNull Jwt jwt, @Valid @NotNull Admin admin, ..., @Valid @NotNull Web web) {

    public record Jwt(
            @NotBlank(message = "задайте переменную окружения JWT_SECRET") String secret,
            @NotNull @DurationMin(minutes = 1) @DurationMax(hours = 24) Duration accessTtl,
            @NotNull @DurationMin(minutes = 1) @DurationMax(days = 90) Duration refreshTtl) {

        @AssertTrue(message = "JWT_SECRET должен быть не короче 32 символов")
        public boolean isSecretLongEnough() { return secret == null || secret.isBlank() || secret.length() >= 32; }

        @Override public String toString() { return "Jwt[secret=***, accessTtl=" + accessTtl + ", …]"; }
    }

    // вариант на Vue: адреса фронтенда, которым разрешено открывать WebSocket /ws
    public record Web(@NotEmpty(message = "задайте APP_WEB_ALLOWED_ORIGINS (адреса фронтенда через запятую)")
                      List<@NotBlank String> allowedOrigins) { }
}
```

| Приём | Зачем |
|---|---|
| `record` | неизменяемый объект: настройки нельзя случайно поменять во время работы |
| вложенные record'ы | повторяют структуру `app.jwt.*`, `app.openlibrary.*`… |
| `@Valid` на поле | проверять и вложенный объект |
| `@DurationMin/Max`, `@URL`, cron-проверка | ограничение на каждый параметр |
| длина секрета через `@AssertTrue`, а не `@Size` | при ошибке `@Size` Spring печатает **значение** — секрет попал бы в журнал |
| `toString()` с `***` | секрет не попадёт в журнал, даже если объект залогируют |

Где используется вместо `@Value`: подпись JWT, клиент Open Library, хранилище обложек и отчётов, расписания, WebSocket (`WebSocketConfig` берёт `properties.web().allowedOrigins()`).

## Что будет без переменной

```bash
docker compose run --rm --no-deps -e JWT_SECRET= app
```

```
APPLICATION FAILED TO START
Binding to target … AppProperties failed:
    Property: app.jwt.secret
    Value: ""
    Reason: задайте переменную окружения JWT_SECRET
```

## Тесты — `config/AppPropertiesTest`

| Тест | Проверяет |
|---|---|
| `bindsAllParameters` | все параметры связываются, `Duration` и `Path` разобраны, секретов нет в `toString` |
| `missingJwtSecret_failsWithParameterAndVariableName` | пустой секрет → не стартует, в сообщении `app.jwt`, `secret`, `JWT_SECRET` |
| `shortJwtSecret_fails` | короткий секрет → «не короче 32 символов», сам секрет в сообщении не печатается |
| `blankAdminPassword_fails` | пустой пароль админа → сообщение с `ADMIN_PASSWORD` |
| `emptyAllowedOrigins_failsWithVariableName` | вариант на Vue: без адресов фронтенда → `APP_WEB_ALLOWED_ORIGINS` |

## Что сказать преподавателю

> «Все настройки `app.*` собраны в один record `AppProperties` с типами и проверками. Spring проверяет его при старте: если секрета нет или он короче 32 символов, приложение не запускается и называет переменную. Длину секрета проверяю методом, а не `@Size`, чтобы секрет не попал в сообщение об ошибке. Все компоненты берут настройки отсюда, `@Value` больше нет».
