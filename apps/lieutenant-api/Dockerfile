# syntax=docker/dockerfile:1
# Build context must be the monorepo root:
#   docker build --platform linux/amd64 -f apps/lieutenant-api/Dockerfile -t lieutenant-api .

# ── Stage 1: base ─────────────────────────────────────────────────────────────
# Shared Node + pnpm setup. Pinning the platform to linux/amd64 ensures
# @duckdb/node-api downloads the correct linux-x64 prebuilt binary even when
# building on Apple Silicon with Docker Desktop / Rosetta.
FROM --platform=linux/amd64 node:20-slim AS base
RUN corepack enable && corepack prepare pnpm@10 --activate
WORKDIR /build

# ── Stage 2: deps ─────────────────────────────────────────────────────────────
# Copy only package manifests first to maximise layer caching.
# This layer is only invalidated when a package.json or the lockfile changes,
# not on every source-code edit.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/lieutenant-api/package.json ./apps/lieutenant-api/
COPY packages/types/package.json      ./packages/types/
COPY packages/scryfall/package.json   ./packages/scryfall/
# --frozen-lockfile: fail fast if the lockfile is out of sync
RUN pnpm install --frozen-lockfile

# ── Stage 3: builder ──────────────────────────────────────────────────────────
# Compile shared packages then the NestJS app.
# Build order: types (no internal deps) → scryfall (depends on types) → lieutenant-api
FROM deps AS builder
COPY tsconfig.base.json       ./
COPY packages/types/          ./packages/types/
COPY packages/scryfall/       ./packages/scryfall/
RUN pnpm --filter @mtg-apps/types    build
RUN pnpm --filter @mtg-apps/scryfall build

COPY apps/lieutenant-api/     ./apps/lieutenant-api/
RUN pnpm --filter lieutenant-api build

# ── Stage 4: deploy-prep ──────────────────────────────────────────────────────
# `pnpm deploy --prod` creates a self-contained directory with:
#   - Flattened node_modules (no symlinks, no devDependencies)
#   - Workspace packages (@mtg-apps/types, @mtg-apps/scryfall) copied in-place
#     including their compiled dist/ directories
# This is the canonical pnpm approach for containerising one app from a workspace.
FROM builder AS deploy-prep
RUN pnpm --filter lieutenant-api deploy --prod /deploy
# pnpm deploy does not copy the app's own dist/ — copy it explicitly
COPY --from=builder /build/apps/lieutenant-api/dist /deploy/dist

# ── Stage 5: runtime ──────────────────────────────────────────────────────────
# Minimal production image — only what is needed to run the server.
FROM --platform=linux/amd64 node:20-slim AS runtime

# Non-root user for security
RUN groupadd --gid 1001 nodejs \
 && useradd  --uid 1001 --gid nodejs --shell /bin/bash --create-home nestjs

WORKDIR /app

# Copy the self-contained bundle from deploy-prep
COPY --from=deploy-prep --chown=nestjs:nodejs /deploy ./

# /app/data is the GCS FUSE mount point at runtime (see infra/cloud-run.yaml).
# Creating it here allows graceful start even if the volume is not mounted
# (TagGraphService logs a warning and runs without the index in that case).
RUN mkdir -p /app/data && chown nestjs:nodejs /app/data

USER nestjs

ENV PORT=3001 \
    NODE_ENV=production

EXPOSE 3001

CMD ["node", "dist/main"]
