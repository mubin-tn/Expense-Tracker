/**
 * Server-only client for the Quran Foundation Content API v4.
 * Docs: https://api-docs.quran.foundation/
 *
 * Env:
 *   QURAN_CLIENT_ID / QURAN_CLIENT_SECRET  credentials from the Quran Foundation developer console
 *   QURAN_ENV      "production" (default) or "prelive" (prelive only has surahs 1–2)
 *   QURAN_SCOPE    OAuth scopes, default "content.quran.read content.translations.read content.sync.read"
 *
 * Without credentials, live reads fall back to the public api.quran.com v4 API,
 * which is deprecated (still online, no sunset date yet). Content Sync always
 * needs credentials.
 */

const ENVIRONMENTS = {
  production: {
    token: "https://oauth2.quran.foundation/oauth2/token",
    origin: "https://apis.quran.foundation/content",
  },
  prelive: {
    token: "https://prelive-oauth2.quran.foundation/oauth2/token",
    origin: "https://apis-prelive.quran.foundation/content",
  },
};
const PUBLIC_FALLBACK = "https://api.quran.com/api/v4";
const DEFAULT_SCOPE = "content.quran.read content.translations.read content.tafsirs.read content.sync.read";
/** Terms allow caching API responses for at most 1 week. */
const CACHE_SECONDS = 60 * 60 * 24;

export const QURAN_ENV = process.env.QURAN_ENV === "prelive" ? "prelive" : "production";
const env = ENVIRONMENTS[QURAN_ENV];
const clientId = process.env.QURAN_CLIENT_ID;
const clientSecret = process.env.QURAN_CLIENT_SECRET;

export const hasQuranCredentials = () => Boolean(clientId && clientSecret);

let cachedToken: { value: string; expiresAt: number } | null = null;

async function requestToken(scope: string) {
  return fetch(env.token, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "client_credentials", scope }),
    cache: "no-store",
  });
}

async function getToken() {
  // Tokens last 1 hour; renew a minute early.
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;

  let response = await requestToken(process.env.QURAN_SCOPE || DEFAULT_SCOPE);
  // Older credentials only hold the broad "content" scope.
  if (response.status === 400 && !process.env.QURAN_SCOPE) response = await requestToken("content");
  if (!response.ok) throw new Error(`Quran token request failed (${response.status}): ${await response.text()}`);

  const data = (await response.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return cachedToken.value;
}

/**
 * Authenticated request to the Content API. `path` is either "/api/v4/..."
 * (as returned in sync responses) or a v4 path such as "/chapters".
 * Renews the token and retries once on 401.
 */
export async function quranFetch(path: string, init: RequestInit & { next?: { revalidate: number } } = {}) {
  if (!hasQuranCredentials()) throw new Error("QURAN_CLIENT_ID / QURAN_CLIENT_SECRET are not set");
  const url = `${env.origin}${path.startsWith("/api/v4") ? path : `/api/v4${path}`}`;

  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, {
      ...init,
      headers: { ...init.headers, "x-auth-token": await getToken(), "x-client-id": clientId! },
    });
    if (response.status === 401 && attempt === 0) {
      cachedToken = null; // expired or revoked: get a new token and retry once
      continue;
    }
    // No fixed rate limits today; back off politely if one appears.
    if (response.status === 429 && attempt < 4) {
      const retryAfter = Number(response.headers.get("retry-after")) || 2 ** attempt;
      await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000 + Math.random() * 500));
      continue;
    }
    return response;
  }
}

/** Cached GET of a Content API path such as "/chapters" (live reads, not stored). */
export async function quranGet<T>(
  path: string,
  params: Record<string, string> = {},
  /** Returns true when a prelive response is missing data and the public API should be used instead. */
  isIncomplete?: (data: T) => boolean,
): Promise<T> {
  const query = new URLSearchParams(params).toString();
  const publicGet = async (reason?: string) => {
    if (reason) console.warn(`Quran ${reason} for ${path}; using public API`);
    const response = await fetch(`${PUBLIC_FALLBACK}${path}?${query}`, { next: { revalidate: CACHE_SECONDS } });
    if (!response.ok) throw new Error(`Quran API error (${response.status})`);
    return response.json() as Promise<T>;
  };

  if (!hasQuranCredentials()) return publicGet();

  const response = await quranFetch(`${path}?${query}`, { next: { revalidate: CACHE_SECONDS } });
  // Pre-production only has surahs 1–2; use the public API for the rest while testing.
  if (QURAN_ENV === "prelive" && response.status === 404) return publicGet("prelive has no data");
  if (!response.ok) throw new Error(`Quran API error (${response.status})`);
  const data = (await response.json()) as T;
  if (QURAN_ENV === "prelive" && isIncomplete?.(data)) return publicGet("prelive data is incomplete");
  return data;
}

/** Bengali full-verse translations (Content API / Content Sync resource ids). */
export const BENGALI_TRANSLATIONS = [
  { id: 161, name: "তাইসীরুল কুরআন", source: "Taisirul Quran · Tawheed Publication" },
  { id: 163, name: "শেখ মুজিবুর রহমান", source: "Sheikh Mujibur Rahman · Darussalaam Publication" },
  { id: 162, name: "রাওয়াইউল বায়ান", source: "Rawai Al-bayan · Bayaan Foundation" },
  { id: 213, name: "ড. আবু বকর মুহাম্মাদ যাকারিয়া", source: "Dr. Abu Bakr Muhammad Zakaria" },
];

/** Content Sync resources stored in the database. */
export const SYNC_RESOURCES = {
  quranCore: 1,
  bengaliWordByWord: 99,
  englishTransliteration: 60,
};

/** Translation text is HTML with <sup> footnote markers: keep plain text only. */
export const stripHtml = (html: string) =>
  html.replace(/<sup[^>]*>.*?<\/sup>/g, "").replace(/<[^>]+>/g, "").trim();
