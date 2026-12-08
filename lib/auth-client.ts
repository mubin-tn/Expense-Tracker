import { createAuthClient } from "better-auth/react";

/** Browser-side auth: signIn / signUp / signOut / useSession. Talks to /api/auth/*. */
export const authClient = createAuthClient();
