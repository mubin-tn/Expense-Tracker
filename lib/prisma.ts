import { PrismaClient } from "@prisma/client";
import { appDatabaseUrl } from "./db-url";

const g = globalThis as unknown as { prisma?: PrismaClient };
// On Vercel, Supabase's transaction pooler (see lib/db-url.ts); elsewhere DATABASE_URL as is.
export const prisma = g.prisma ?? new PrismaClient({ datasourceUrl: appDatabaseUrl(process.env.DATABASE_URL, Boolean(process.env.VERCEL)) });
if (process.env.NODE_ENV !== "production") g.prisma = prisma;
