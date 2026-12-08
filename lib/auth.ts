/**
 * Better Auth: email + password accounts stored in our own Postgres (via Prisma).
 * Docs: https://better-auth.com/docs
 *
 * Env:
 *   BETTER_AUTH_SECRET  random secret used to sign sessions (openssl rand -base64 32)
 *   BETTER_AUTH_URL     app URL, e.g. http://localhost:5000 (production: your domain;
 *                       leave unset on Vercel Preview so it uses the request URL)
 */
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { prisma } from "./prisma";

/**
 * Data created before accounts existed has no owner. The first account to sign
 * up takes it over, so the original data appears under that account.
 */
async function claimUnownedData(userId: string) {
  if ((await prisma.user.count()) !== 1) return;
  const where = { userId: null };
  await prisma.$transaction([
    prisma.expense.updateMany({ where, data: { userId } }),
    prisma.bankAccount.updateMany({ where, data: { userId } }),
    prisma.loanPerson.updateMany({ where, data: { userId } }),
    prisma.prayerRecord.updateMany({ where, data: { userId } }),
  ]);
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // stay signed in for 30 days
    // Signed cookie cache: most session checks skip the database.
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  databaseHooks: {
    user: { create: { after: async (user) => claimUnownedData(user.id) } },
  },
  plugins: [nextCookies()], // keep last
});

/** The signed-in user's id, or null. For route handlers and server components. */
export async function currentUserId() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.id ?? null;
}
