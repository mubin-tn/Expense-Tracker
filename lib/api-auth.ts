import { NextResponse } from "next/server";
import { currentUserId } from "./auth";

/**
 * For data route handlers: the signed-in user's id, or a 401 response.
 *   const user = await requireUser();
 *   if (user instanceof NextResponse) return user;
 */
export async function requireUser(): Promise<string | NextResponse> {
  const userId = await currentUserId();
  return userId ?? NextResponse.json({ error: "Please sign in" }, { status: 401 });
}
