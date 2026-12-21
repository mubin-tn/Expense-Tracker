/**
 * The connection URL the app's Prisma Client uses.
 *
 * On Vercel the app runs as many short-lived functions. Through Supabase's
 * session pooler (port 5432) each connection holds one of a few slots for as
 * long as it stays open, so a handful of warm functions can use them all up
 * ("max clients reached"). Supabase serves the transaction pooler on the same
 * host and login at port 6543, which lends a slot only for each query.
 *
 * So on Vercel a Supabase session-pooler URL is switched to the transaction
 * pooler, with `pgbouncer=true` (no prepared statements, which that mode can't
 * keep) and one connection per function. Migrations don't use this: they keep
 * DATABASE_URL as it is (see prisma/schema.prisma directUrl and vercel-build).
 *
 * Anything else — a local database, a URL already on 6543, any other host —
 * is used unchanged.
 */
export function appDatabaseUrl(url: string | undefined, onVercel: boolean): string | undefined {
  if (!url || !onVercel) return url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (!parsed.hostname.endsWith(".pooler.supabase.com") || parsed.port !== "5432") return url;
  parsed.port = "6543";
  parsed.searchParams.set("pgbouncer", "true");
  if (!parsed.searchParams.has("connection_limit")) parsed.searchParams.set("connection_limit", "1");
  return parsed.toString();
}
