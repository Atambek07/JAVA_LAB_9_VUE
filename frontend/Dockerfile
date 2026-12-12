# syntax=docker/dockerfile:1
# ЛР 9 (вариант на Vue): образ фронтенда. Как и у бэкенда — многоэтапная сборка:
# этап 1 собирает SPA на Node, этап 2 — только nginx и готовые статические файлы.

# ---------- Этап 1: сборка ----------
FROM node:24-alpine AS build
WORKDIR /app
# сначала только описание зависимостей: пока они не менялись, слой npm ci берётся из кэша
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-fund --no-audit
COPY . .
RUN npm run build

# ---------- Этап 2: раздача ----------
# nginx-unprivileged работает не от root и слушает порт 8080
FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
