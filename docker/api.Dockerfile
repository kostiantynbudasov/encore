# Builds the API from the monorepo root in two stages.
FROM node:24-slim AS build
WORKDIR /app
# pnpm's native binary verifies TLS with the system CA store, which slim images lack.
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl && rm -rf /var/lib/apt/lists/*
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm build:packages && pnpm --filter @encore/api build
# A self-contained copy of the API with production dependencies only.
RUN pnpm --filter @encore/api deploy --legacy --prod /out

FROM node:24-slim
WORKDIR /app
# Prisma's schema engine (migrations) links against OpenSSL.
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
COPY --from=build /out /app
EXPOSE 3000
# Migrations and the (idempotent) seed run on every start, then the server.
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && node dist/main.js"]
