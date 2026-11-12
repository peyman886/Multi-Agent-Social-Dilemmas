# Next.js dashboard. Built from the repository root so the docs pages can embed the real source
# files at build time; every page is prerendered, so the runtime image only needs the standalone server.
FROM node:24-slim AS build
WORKDIR /repo
RUN corepack enable
COPY web/package.json web/pnpm-lock.yaml web/pnpm-workspace.yaml ./web/
RUN --mount=type=cache,target=/root/.local/share/pnpm/store cd web && pnpm install --frozen-lockfile
COPY src ./src
COPY configs ./configs
COPY prompts ./prompts
COPY tests ./tests
COPY docker-compose.yml ./
COPY web ./web
WORKDIR /repo/web
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

FROM node:24-slim AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /repo/web/.next/standalone ./
COPY --from=build /repo/web/.next/static ./web/.next/static
COPY --from=build /repo/web/public ./web/public
EXPOSE 3000
CMD ["node", "web/server.js"]
