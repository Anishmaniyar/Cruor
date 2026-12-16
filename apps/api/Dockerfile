FROM node:20-alpine

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm ci

COPY prisma.config.ts ./
COPY prisma ./prisma
COPY src ./src
COPY swagger.json ./

ENV DIRECT_URL=postgresql://build:build@localhost:5432/build
RUN npx prisma generate

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && node src/server.js"]
