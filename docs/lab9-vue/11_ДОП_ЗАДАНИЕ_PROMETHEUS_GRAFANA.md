# 11. Доп. задание. Prometheus и Grafana

[← Оглавление](00_ОГЛАВЛЕНИЕ.md)

## Что требует методичка

- `micrometer-registry-prometheus`, конечная точка `prometheus`;
- сервисы Prometheus и Grafana в `compose.yaml`; Prometheus собирает метрики каждые 15 с;
- панель Grafana: запросы в секунду, 95-й процентиль времени ответа, доля ответов 5xx, выдачи по категориям читателей.

## Теория

`/actuator/metrics` показывает только **текущее** значение. Чтобы видеть **историю** и графики, нужны:

- **Prometheus** — база временных рядов. Сам ходит к приложению за метриками раз в N секунд (модель **pull**) и хранит их с отметкой времени. Язык запросов — **PromQL**.
- **Grafana** — рисует панели с графиками по данным Prometheus.

```mermaid
flowchart LR
    APP["app:9091<br/>/actuator/prometheus"] -- "каждые 15 с забирает (pull)" --> PROM[("Prometheus<br/>история метрик")]
    PROM -- "PromQL" --> GRAF["Grafana<br/>панель «Библиотека — ЛР 9»"]
    U["Браузер"] --> GRAF
```

Почему pull, а не приложение отправляет само: Prometheus сам решает, кого и как часто опрашивать, и сразу видит, что цель недоступна; приложению не нужно знать его адрес.

## Как сделано

Формат Prometheus (`/actuator/prometheus`) — текст, точки в именах стали `_`, у счётчиков суффикс `_total`:

```
# TYPE library_loans_issued_total counter
library_loans_issued_total{category="STUDENT"} 3.0
library_loans_active 16.0
```

`monitoring/prometheus.yml`:

```yaml
global:
  scrape_interval: 15s
scrape_configs:
  - job_name: library
    metrics_path: /actuator/prometheus
    static_configs:
      - targets: ["app:9091"]          # порт управления внутри сети Compose
```

- Prometheus читает метрики **без токена**: это разрешено только для `GET /actuator/prometheus` на порту управления 9091 (правило `prometheusOnManagementServer` в `SecurityConfig`), а порт 9091 наружу не открыт. На основном порту то же требует ADMIN.
- `management.metrics.distribution.percentiles-histogram.http.server.requests=true` — время HTTP-запросов отдаётся гистограммой, по ней считаются перцентили.
- Grafana настраивается автоматически (provisioning): источник данных и панель `monitoring/grafana/dashboards/library.json` подключаются при старте.

## Панель «Библиотека — ЛР 9»

| График | PromQL | Что значит |
|---|---|---|
| Запросов в секунду | `sum(rate(http_server_requests_seconds_count{job="library"}[1m]))` | нагрузка |
| Время ответа, 95-й процентиль | `histogram_quantile(0.95, sum by (le) (rate(http_server_requests_seconds_bucket{job="library"}[5m])))` | 95 % запросов быстрее этого времени |
| Доля ответов 5xx | `sum(rate(…{status=~"5.."}[5m])) / sum(rate(…[5m]))` | какая часть ответов — ошибки сервера |
| Выдачи по категориям читателей | `sum by (category) (library_loans_issued_total{job="library"})` | студенты, преподаватели, гости |

```mermaid
flowchart LR
    R["rate(counter[1m])"] --> R1["скорость роста счётчика<br/>в секунду за минуту"]
    H["histogram_quantile(0.95, …)"] --> H1["время, быстрее которого<br/>прошли 95 % запросов"]
```

**Почему p95, а не среднее:** среднее прячет редкие медленные запросы; p95 показывает, сколько ждут почти все пользователи.

## Как проверить

- <http://localhost:9097/targets> (по умолчанию `:9090`) → цель `library` в состоянии `UP`.
- <http://localhost:3007> (по умолчанию `:3000`) → вход `GRAFANA_ADMIN_USER` / `GRAFANA_ADMIN_PASSWORD` из `.env` → Dashboards → «Библиотека — ЛР 9» → 4 графика.
- Пощёлкать по интерфейсу на `:8091` — график запросов в секунду вырастет через 15–30 с.

## Что сказать преподавателю

> «Prometheus раз в 15 секунд сам забирает метрики с порта управления приложения и хранит историю; Grafana рисует по ней панель: запросы в секунду, 95-й процентиль времени ответа, долю 5xx и выдачи по категориям. Метрики Prometheus читает без токена только на внутреннем порту, наружу он не открыт».
