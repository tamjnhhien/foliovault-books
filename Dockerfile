# deps and builder run on the build machine's own architecture. Their output is
# plain JavaScript, so only the small runner stage differs between platforms.
FROM --platform=$BUILDPLATFORM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma/schema.prisma prisma/
RUN --mount=type=cache,target=/root/.npm npm ci --prefer-offline --no-audit --no-fund

FROM --platform=$BUILDPLATFORM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 BUILD_STANDALONE=1
COPY --from=deps /app/node_modules node_modules
COPY . .
# sharp is the only native package Next.js would copy. The app does not use
# next/image, and a binary for the wrong platform must not ship.
RUN npx prisma generate \
  && npx next typegen \
  && npx next build \
  && rm -rf .next/standalone/node_modules/sharp .next/standalone/node_modules/@img

# One-shot helper for docker compose: applies migrations, then seeds if asked.
FROM node:24-alpine AS migrate
WORKDIR /app
COPY package.json package-lock.json prisma.config.ts tsconfig.json ./
COPY prisma prisma
RUN --mount=type=cache,target=/root/.npm npm ci --prefer-offline --no-audit --no-fund
USER node
CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$SEED\" = true ]; then npx prisma db seed; fi"]

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
RUN addgroup -S -g 1001 nodejs && adduser -S -u 1001 -G nodejs nextjs
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static .next/static
COPY --from=builder --chown=nextjs:nodejs /app/public public
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/api/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server.js"]
