import "dotenv/config";

import { neonConfig } from "@neondatabase/serverless";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import ws from "ws";

// Required for Node.js runtime
neonConfig.webSocketConstructor = ws;

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not defined");
}

const adapter =
  process.env.DATABASE_ADAPTER === "pg"
    ? new PrismaPg({ connectionString })
    : new PrismaNeon({ connectionString });

const prisma = new PrismaClient({
  adapter,
});

export default prisma;
