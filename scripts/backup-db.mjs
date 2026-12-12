/**
 * Saves every table of the database in DATABASE_URL to backups/<time>.json.
 *
 *   npm run db:backup                       # the database in .env
 *   DATABASE_URL="postgres://…" npm run db:backup   # e.g. production
 *
 * Quran tables are skipped (they can be synced again); pass --all to include
 * them. Sessions are skipped. The file holds login data (password hashes):
 * keep it private. backups/ is git-ignored.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { PrismaClient, Prisma } from "@prisma/client";

const includeAll = process.argv.includes("--all");
const skip = (name) => name === "Session" || name === "Verification" || (!includeAll && name.startsWith("Quran"));

const prisma = new PrismaClient();
const data = {};
try {
  for (const model of Prisma.dmmf.datamodel.models) {
    if (skip(model.name)) continue;
    const key = model.name.charAt(0).toLowerCase() + model.name.slice(1);
    data[model.name] = await prisma[key].findMany();
    console.log(`${model.name.padEnd(22)} ${data[model.name].length} rows`);
  }
} finally {
  await prisma.$disconnect();
}

mkdirSync("backups", { recursive: true });
const host = (() => { try { return new URL(process.env.DATABASE_URL ?? "").hostname || "db"; } catch { return "db"; } })();
const file = `backups/${new Date().toISOString().replace(/[:.]/g, "-")}-${host}.json`;
writeFileSync(file, JSON.stringify({ createdAt: new Date().toISOString(), host, data }, null, 1));
console.log(`\nSaved ${file}`);
