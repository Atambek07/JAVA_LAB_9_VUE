# 03. Задание 1. Образ Docker

[← Оглавление](00_ОГЛАВЛЕНИЕ.md)

## Что требует методичка

- `Dockerfile` с многоэтапной сборкой: сборка на `eclipse-temurin:21-jdk` командой `./mvnw package -DskipTests`, итог на `eclipse-temurin:21-jre`;
- приложение разбито на слои Spring Boot, слои зависимостей копируются раньше кода;
- запуск от непривилегированного пользователя;
- `.dockerignore` без `target`, файлов IDE и `.env`;
- образ не больше 300 МБ; сравнить время первой и повторной сборки.

## Теория

```mermaid
flowchart LR
    DF["Dockerfile<br/>рецепт"] -- "docker build" --> IMG["Образ<br/>неизменяемый шаблон<br/>(как класс)"]
    IMG -- "docker run" --> C1["Контейнер 1<br/>запущенный процесс<br/>(как объект)"]
    IMG -- "docker run" --> C2["Контейнер 2"]
```

- **Образ** — упакованная файловая система: минимум ОС, Java, наш jar, команда запуска. Неизменяемый.
- **Контейнер** — запущенный образ: изолированный процесс со своей файловой системой и сетью. В отличие от виртуальной машины, у него нет своего ядра ОС — поэтому старт за секунды, размер в мегабайтах.
- **Слой** — результат одной инструкции Dockerfile. Docker кэширует слои: если инструкция и её файлы не изменились, слой берётся из кэша, а всё **после** изменившегося слоя пересобирается.

## Многоэтапная сборка

```mermaid
flowchart LR
    subgraph S1["Этап 1: build — eclipse-temurin:21-jdk"]
        A["mvnw, pom.xml"] --> B["dependency:go-offline"]
        B --> C["src"] --> D["package -DskipTests → app.jar"]
        D --> E["extract --layers<br/>4 папки-слоя"]
    end
    subgraph S2["Этап 2: итог — eclipse-temurin:21-jre-alpine"]
        L1["dependencies"] --> L2["spring-boot-loader"] --> L3["snapshot-dependencies"] --> L4["application"]
    end
    E -- "COPY --from=build" --> L1
    X["JDK, Maven, исходники,<br/>кэш Maven"] -. "в итог НЕ попадают" .-> S2
```

`Dockerfile` (корень `library/`):

```dockerfile
FROM eclipse-temurin:21-jdk AS build
WORKDIR /workspace
COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN chmod +x mvnw
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q dependency:go-offline
COPY src src
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q package -DskipTests \
    && cp target/library-*.jar app.jar \
    && java -Djarmode=tools -jar app.jar extract --layers --launcher --destination extracted

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S -g 10001 spring \
    && adduser -S -D -H -u 10001 -G spring -s /sbin/nologin spring \
    && mkdir -p /app/storage && chown spring:spring /app/storage
COPY --from=build /workspace/extracted/dependencies/ ./
COPY --from=build /workspace/extracted/spring-boot-loader/ ./
COPY --from=build /workspace/extracted/snapshot-dependencies/ ./
COPY --from=build /workspace/extracted/application/ ./
USER spring:spring
ENV SPRING_PROFILES_ACTIVE=prod APP_STORAGE_DIR=/app/storage
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "org.springframework.boot.loader.launch.JarLauncher"]
```

| Строка | Зачем |
|---|---|
| `COPY mvnw pom.xml` до `COPY src` | пока `pom.xml` не менялся, слой с зависимостями — из кэша |
| `--mount=type=cache,target=/root/.m2` | кэш Maven переживает пересборки |
| `-DskipTests` | тесты идут отдельно (`./mvnw verify`); в Docker им нужен был бы ещё Docker для Testcontainers |
| `extract --layers --launcher` | jar раскладывается на 4 папки-слоя |
| 4 отдельных `COPY` от редкого к частому | правка класса меняет только последний слой `application` |
| `adduser … spring`, `USER spring` | процесс не root (uid 10001) |
| `ENTRYPOINT ["java", …]` (массив) | Java — процесс №1 и сам получает сигнал остановки (задание 8) |
| `-XX:MaxRAMPercentage=75` | JVM берёт 75 % памяти **контейнера**, а не всего сервера |

### Почему слои ускоряют пересборку

```mermaid
flowchart TB
    subgraph R1["Первая сборка — всё с нуля"]
        a1["зависимости 100+ МБ"] --> a2["загрузчик"] --> a3["snapshot"] --> a4["наш код"]
    end
    subgraph R2["Правка одного класса"]
        b1["зависимости — CACHED"] --> b2["загрузчик — CACHED"] --> b3["snapshot — CACHED"] --> b4["наш код — пересобран"]
    end
```

Измерено в ЛР 9: первая сборка **211 с**, после правки одного класса **12,6 с**. При обновлении на сервере скачивается только последний маленький слой.

### Почему не root

Если в приложении найдут уязвимость, взломщик получит права пользователя процесса. От `root` внутри контейнера проще выбраться на хост и навредить; от `spring` — сложнее.

### Отклонение от методички

Итоговый образ — `21-jre-alpine`, а не `21-jre`: Ubuntu-вариант сам весит 320 МБ, и предел 300 МБ недостижим. Alpine — та же Temurin 21 JRE. Решение согласовано.

### `.dockerignore`

`target/`, `.idea/`, `*.iml`, `.vscode/`, `.env`, `.git/`, `storage/`, `docs/`, `monitoring/`, `*.log`, `frontend/`. Сборка быстрее, секреты из `.env` не попадут в образ. Фронтенд собирается своим Dockerfile ([12](12_ФРОНТЕНД_В_DOCKER.md)).

## Как проверить

```bash
docker compose build app
docker images library-lab9-vue-app              # 286 МБ
docker run --rm --entrypoint id library-lab9-vue-app   # uid=10001(spring)
```

Поменять комментарий в любом классе и `time docker compose build app` — слои зависимостей `CACHED`, сборка в разы быстрее.

## Что сказать преподавателю

> «Dockerfile двухэтапный: на JDK собираю jar и раскладываю его на слои Spring Boot, в итоговый образ на JRE копирую только слои — сначала зависимости, потом код. Поэтому правка класса пересобирает только верхний слой: 12,6 с против 211. Процесс работает от пользователя `spring`, не root. Образ 286 МБ».
