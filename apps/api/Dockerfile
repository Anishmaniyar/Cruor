FROM node:20-alpine

WORKDIR /usr/src/app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm install

# Generate Prisma client and run migrations
RUN npx prisma generate && npx prisma migrate deploy --accept-data-loss

# Copy source code
COPY src ./src

# Expose port
EXPOSE 3000

# Start the server
CMD ["node", "src/server.js"]