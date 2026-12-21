import { describe, expect, it } from "vitest";
import { appDatabaseUrl } from "../../../lib/db-url";

const session = "postgresql://postgres.abcd:p%40ss@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres";

describe("app database URL", () => {
  it("switches a Supabase session-pooler URL to the transaction pooler on Vercel", () => {
    const url = new URL(appDatabaseUrl(session, true)!);
    expect(url.port).toBe("6543");
    expect(url.hostname).toBe("aws-1-ap-northeast-1.pooler.supabase.com");
    expect(url.username).toBe("postgres.abcd");
    expect(url.password).toBe("p%40ss");
    expect(url.pathname).toBe("/postgres");
    expect(url.searchParams.get("pgbouncer")).toBe("true");
    expect(url.searchParams.get("connection_limit")).toBe("1");
  });

  it("keeps other query options and an explicit connection limit", () => {
    const url = new URL(appDatabaseUrl(`${session}?schema=public&connection_limit=3`, true)!);
    expect(url.searchParams.get("schema")).toBe("public");
    expect(url.searchParams.get("connection_limit")).toBe("3");
  });

  it("leaves everything else alone", () => {
    expect(appDatabaseUrl(session, false)).toBe(session); // not on Vercel
    expect(appDatabaseUrl("postgresql://postgres:x@localhost:5432/postgres", true)).toBe("postgresql://postgres:x@localhost:5432/postgres");
    const transaction = session.replace(":5432", ":6543") + "?pgbouncer=true";
    expect(appDatabaseUrl(transaction, true)).toBe(transaction);
    expect(appDatabaseUrl("postgresql://u:p@db.abcd.supabase.co:5432/postgres", true)).toBe("postgresql://u:p@db.abcd.supabase.co:5432/postgres");
    expect(appDatabaseUrl(undefined, true)).toBeUndefined();
    expect(appDatabaseUrl("not a url", true)).toBe("not a url");
  });
});
