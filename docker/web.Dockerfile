# Builds one Vue app (APP=web|admin) and serves it with nginx.
FROM node:24-slim AS build
ARG APP
WORKDIR /app
# pnpm's native binary verifies TLS with the system CA store, which slim images lack.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm build:packages && pnpm --filter "@encore/${APP}" build

FROM nginx:1.29-alpine
ARG APP
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/${APP}/dist /usr/share/nginx/html
EXPOSE 80
