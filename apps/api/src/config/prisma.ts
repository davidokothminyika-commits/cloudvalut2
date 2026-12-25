import { PrismaClient } from "@prisma/client";

import { env } from "./env";

/**
 * Single Prisma client per process. In development the client is cached on the
 * global object so `tsx watch` reloads do not open a new connection pool.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env.isDevelopment ? ["warn", "error"] : ["error"],
  });

if (!env.isProduction) {
  globalForPrisma.prisma = prisma;
}
