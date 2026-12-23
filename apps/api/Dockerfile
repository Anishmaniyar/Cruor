# Production image for the API. Development tools stay out of the final stage.
FROM node:22-alpine AS base
RUN apk add --no-cache openssl
WORKDIR /usr/src/app

FROM base AS deps
COPY package*.json ./
# Only runtime dependencies. The lockfile must match package.json.
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

FROM base AS development
ENV NODE_ENV=development
COPY package*.json ./
# Local Compose needs test tools, the TypeScript runner, and pretty logs.
RUN npm ci --no-audit --no-fund
COPY prisma.config.ts ./
COPY prisma ./prisma
ENV DIRECT_URL=postgresql://build:build@localhost:5432/build
RUN npx prisma generate
CMD ["npm", "run", "dev"]

FROM base AS build
COPY --from=deps /usr/src/app/node_modules ./node_modules
COPY package*.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma
COPY src ./src
COPY swagger.json ./
# Prisma reads this value while it generates the client. It is not copied into
# the final image, so the real database URL is only supplied at runtime.
ENV DIRECT_URL=postgresql://build:build@localhost:5432/build
RUN npx prisma generate

FROM base AS runner
ENV NODE_ENV=production
COPY --from=build --chown=node:node /usr/src/app ./
USER node
EXPOSE 3000
# Apply migrations, then replace the shell with Node. Replacing the shell lets
# Render send SIGTERM straight to the server for graceful shutdown.
CMD ["sh", "-c", "npx --no-install prisma migrate deploy && exec node src/server.js"]
