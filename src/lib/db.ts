import { PrismaClient } from "@prisma/client";

// Next.js dev hot-reload creates a fresh module graph per change; without this
// singleton each reload would open a new SQLite connection pool.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
