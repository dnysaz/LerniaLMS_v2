# syntax=docker/dockerfile:1

FROM node:22-alpine AS build

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable

WORKDIR /app

# Install dependencies first so Docker can cache this layer.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @lernialms/api prisma:generate \
  && pnpm --filter @lernialms/shared build \
  && pnpm --filter @lernialms/api build

FROM node:22-alpine AS runtime

ENV NODE_ENV=production
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable

WORKDIR /app

# Runtime keeps the workspace install; this is simple and reliable for a
# single-school VPS deployment. Prune later if image size becomes an issue.
COPY --from=build /app ./

WORKDIR /app/apps/api
EXPOSE 4000

# Apply pending migrations before starting. Run this as a separate deploy step
# if you scale the API to more than one replica.
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/main.js"]
