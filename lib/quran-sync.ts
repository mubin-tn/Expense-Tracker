/**
 * Quran Foundation Content Sync → Postgres.
 * Guide: https://api-docs.quran.foundation/docs/tutorials/content-sync/getting-started/
 *
 * First run bootstraps (downloads a full snapshot of each resource). Later runs
 * pass the stored sync token and apply only the changes since the last run.
 * The Quran Foundation terms require a sync at least every 7 days.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { BENGALI_TRANSLATIONS, QURAN_ENV, quranFetch, SYNC_RESOURCES } from "./quran";
import { BENGALI_TAFSIRS } from "@/app/lib/quran-tafsirs";

type Mutation = {
  sequence: number;
  type: "RESOURCE_CREATE" | "RESOURCE_INVALIDATE" | "RESOURCE_DELETE" | "RESOURCE_UPDATE" | "ROW_CREATE" | "ROW_UPDATE" | "ROW_DELETE";
  resource_group: string;
  resource_id: number;
  record_type: string | null;
  record_key: string | null;
  data: Record<string, unknown> | null;
  snapshot_url: string | null;
  unavailable_reason: string | null;
};

type SyncPage = {
  sync: {
    has_more: boolean;
    next_page_url: string | null;
    next_sync_token: string | null;
    mutations: Mutation[];
  };
};

type SyncRecord = Record<string, unknown> & { id: number; record_type?: string };

export type SyncSummary = {
  mode: "bootstrap" | "incremental";
  mutations: number;
  snapshots: string[];
  unchangedSnapshots: string[];
  skipped: string[];
};

const PER_PAGE = "100";
const INSERT_CHUNK = 5000;
// Tafsir rows can hold long texts, so insert fewer per statement.
const TAFSIR_CHUNK = 500;
const WORD_TEXT_GROUPS = ["word_by_word_translations", "word_by_word_transliterations"];

/**
 * Canonical resource filter; changing it forces a fresh bootstrap.
 * Each group may appear only once, with its ids comma-separated.
 */
export const RESOURCE_FILTER = [
  `quran_core:${SYNC_RESOURCES.quranCore}`,
  `word_by_word_translations:${SYNC_RESOURCES.bengaliWordByWord}`,
  `word_by_word_transliterations:${SYNC_RESOURCES.englishTransliteration}`,
  `translations:${BENGALI_TRANSLATIONS.map((t) => t.id).join(",")}`,
  `tafsirs:${BENGALI_TAFSIRS.map((t) => t.id).join(",")}`,
].join(";");

// ── Mapping API records to rows ──────────────────────────────────────

const str = (value: unknown) => (value == null ? "" : String(value));
const optionalStr = (value: unknown) => (value == null ? null : String(value));

const chapterRow = (r: SyncRecord) => ({
  id: Number(r.chapter_number ?? r.id),
  nameSimple: str(r.name_simple),
  nameArabic: str(r.name_arabic),
  versesCount: Number(r.verses_count),
});
const verseRow = (r: SyncRecord) => ({
  id: r.id,
  chapterId: Number(r.chapter_id),
  verseNumber: Number(r.verse_number),
  verseKey: str(r.verse_key),
  textUthmani: str(r.text_uthmani),
});
const wordRow = (r: SyncRecord) => ({
  id: r.id,
  verseId: Number(r.verse_id),
  chapterId: Number(r.chapter_id),
  position: Number(r.position),
  verseKey: str(r.verse_key),
  charTypeName: str(r.char_type_name),
  textIndopakNastaleeq: optionalStr(r.text_indopak_nastaleeq),
  textIndopak: optionalStr(r.text_indopak),
});
const wordTextRow = (group: string, resourceId: number, r: SyncRecord) => ({
  resourceGroup: group,
  resourceId,
  id: r.id,
  wordId: Number(r.word_id),
  text: str(r.text),
});
const translationRow = (resourceId: number, r: SyncRecord) => ({
  resourceId,
  id: r.id,
  verseKey: str(r.verse_key),
  text: str(r.text),
});

/** "2:5" → [2, 5], or null. */
function parseKey(key: unknown) {
  const match = /^(\d+):(\d+)$/.exec(str(key));
  return match ? [Number(match[1]), Number(match[2])] : null;
}

/** A tafsir row covers verse_key, or the group_verse_key_from..to range when it explains several ayahs. */
const tafsirRow = (resourceId: number, r: SyncRecord) => {
  const own = parseKey(r.verse_key) ?? [Number(r.chapter_id), Number(r.verse_number)];
  const from = parseKey(r.group_verse_key_from);
  const to = parseKey(r.group_verse_key_to);
  // Ranges stay inside one surah; anything else is treated as a single-ayah row.
  const ranged = from && to && from[0] === own[0] && to[0] === own[0] && from[1] <= to[1];
  return {
    resourceId,
    id: r.id,
    verseKey: `${own[0]}:${own[1]}`,
    chapterId: own[0],
    fromVerse: ranged ? from[1] : own[1],
    toVerse: ranged ? to[1] : own[1],
    text: str(r.text),
  };
};

// ── Applying changes ────────────────────────────────────────────────

type Tx = Prisma.TransactionClient;

async function insertChunks<T>(rows: T[], insert: (chunk: T[]) => Promise<unknown>, size = INSERT_CHUNK) {
  for (let i = 0; i < rows.length; i += size) await insert(rows.slice(i, i + size));
}

async function deleteResource(tx: Tx, group: string, resourceId: number) {
  if (group === "quran_core") {
    await tx.quranWord.deleteMany();
    await tx.quranVerse.deleteMany();
    await tx.quranChapter.deleteMany();
  } else if (WORD_TEXT_GROUPS.includes(group)) {
    await tx.quranWordText.deleteMany({ where: { resourceGroup: group, resourceId } });
  } else if (group === "translations") {
    await tx.quranTranslation.deleteMany({ where: { resourceId } });
  } else if (group === "tafsirs") {
    await tx.quranTafsirEntry.deleteMany({ where: { resourceId } });
  }
}

/** Replaces every stored row of one resource with the snapshot's records. */
async function replaceResource(group: string, resourceId: number, records: SyncRecord[]) {
  await prisma.$transaction(async (tx) => {
    await deleteResource(tx, group, resourceId);
    if (group === "quran_core") {
      const byType = (type: string) => records.filter((r) => r.record_type === type);
      await insertChunks(byType("chapter").map(chapterRow), (data) => tx.quranChapter.createMany({ data }));
      await insertChunks(byType("verse").map(verseRow), (data) => tx.quranVerse.createMany({ data }));
      await insertChunks(byType("word").map(wordRow), (data) => tx.quranWord.createMany({ data }));
      // juz / hizb / rub_el_hizb records are not used by the app.
    } else if (WORD_TEXT_GROUPS.includes(group)) {
      await insertChunks(records.map((r) => wordTextRow(group, resourceId, r)), (data) => tx.quranWordText.createMany({ data }));
    } else if (group === "translations") {
      await insertChunks(records.map((r) => translationRow(resourceId, r)), (data) => tx.quranTranslation.createMany({ data }));
    } else if (group === "tafsirs") {
      const rows = records.map((r) => tafsirRow(resourceId, r));
      await insertChunks(rows, (data) => tx.quranTafsirEntry.createMany({ data }), TAFSIR_CHUNK);
    }
  }, { timeout: 280_000, maxWait: 20_000 });
}

/** Applies one ROW_* mutation. `data` is always the complete row. */
async function applyRowChange(m: Mutation) {
  const remove = m.type === "ROW_DELETE";
  const id = Number(m.record_key ?? m.data?.id);
  const r = { ...(m.data ?? {}), id } as SyncRecord;

  if (m.resource_group === "quran_core") {
    if (m.record_type === "chapter") {
      const row = remove ? null : chapterRow(r);
      if (row) await prisma.quranChapter.upsert({ where: { id: row.id }, create: row, update: row });
      else await prisma.quranChapter.deleteMany({ where: { id } });
    } else if (m.record_type === "verse") {
      if (remove) await prisma.quranVerse.deleteMany({ where: { id } });
      else await prisma.quranVerse.upsert({ where: { id }, create: verseRow(r), update: verseRow(r) });
    } else if (m.record_type === "word") {
      if (remove) await prisma.quranWord.deleteMany({ where: { id } });
      else await prisma.quranWord.upsert({ where: { id }, create: wordRow(r), update: wordRow(r) });
    }
  } else if (WORD_TEXT_GROUPS.includes(m.resource_group)) {
    const key = { resourceGroup: m.resource_group, resourceId: m.resource_id, id };
    if (remove) await prisma.quranWordText.deleteMany({ where: key });
    else {
      const row = wordTextRow(m.resource_group, m.resource_id, r);
      await prisma.quranWordText.upsert({ where: { resourceGroup_resourceId_id: key }, create: row, update: row });
    }
  } else if (m.resource_group === "translations") {
    const key = { resourceId: m.resource_id, id };
    if (remove) await prisma.quranTranslation.deleteMany({ where: key });
    else {
      const row = translationRow(m.resource_id, r);
      await prisma.quranTranslation.upsert({ where: { resourceId_id: key }, create: row, update: row });
    }
  } else if (m.resource_group === "tafsirs") {
    const key = { resourceId: m.resource_id, id };
    if (remove) await prisma.quranTafsirEntry.deleteMany({ where: key });
    else {
      const row = tafsirRow(m.resource_id, r);
      await prisma.quranTafsirEntry.upsert({ where: { resourceId_id: key }, create: row, update: row });
    }
  }
}

// ── Sync run ────────────────────────────────────────────────────────

class ResyncRequired extends Error {}

/** A bootstrap starts from empty tables so nothing from an older copy (or another environment) lingers. */
async function clearAllContent() {
  await prisma.$transaction([
    prisma.quranWord.deleteMany(),
    prisma.quranVerse.deleteMany(),
    prisma.quranChapter.deleteMany(),
    prisma.quranWordText.deleteMany(),
    prisma.quranTranslation.deleteMany(),
    prisma.quranTafsirEntry.deleteMany(),
  ]);
}

async function fetchSyncPage(url: string): Promise<SyncPage> {
  const response = await quranFetch(url, { cache: "no-store" });
  const body = await response.text();
  if (!response.ok) {
    if (body.includes("resync_required")) throw new ResyncRequired(body);
    throw new Error(`Content Sync request failed (${response.status}): ${body.slice(0, 300)}`);
  }
  return JSON.parse(body);
}

async function runSync(syncToken: string | null, etags: Record<string, string>, summary: SyncSummary) {
  const params = new URLSearchParams({ resources: RESOURCE_FILTER, per_page: PER_PAGE });
  if (syncToken) params.set("sync_token", syncToken);
  else {
    params.set("bootstrap", "true");
    await clearAllContent();
  }

  let url: string | null = `/resources/sync?${params}`;
  let nextToken: string | null = null;

  while (url) {
    const { sync } = await fetchSyncPage(url);
    // Mutations arrive in ascending sequence order; apply them in that order.
    for (const m of sync.mutations) {
      summary.mutations++;
      const resource = `${m.resource_group}:${m.resource_id}`;

      if (m.type === "RESOURCE_CREATE" || m.type === "RESOURCE_INVALIDATE") {
        if (!m.snapshot_url) {
          summary.skipped.push(`${resource} (${m.unavailable_reason ?? "no snapshot"})`);
          continue;
        }
        const response = await quranFetch(m.snapshot_url, {
          cache: "no-store",
          headers: etags[resource] ? { "If-None-Match": etags[resource] } : {},
        });
        if (response.status === 304) {
          summary.unchangedSnapshots.push(resource);
          continue;
        }
        if (!response.ok) throw new Error(`Snapshot ${resource} failed (${response.status})`);
        const snapshot = (await response.json()) as { records: SyncRecord[] };
        await replaceResource(m.resource_group, m.resource_id, snapshot.records);
        const etag = response.headers.get("etag");
        if (etag) etags[resource] = etag;
        summary.snapshots.push(`${resource} (${snapshot.records.length} records)`);
      } else if (m.type === "RESOURCE_DELETE") {
        await prisma.$transaction((tx) => deleteResource(tx, m.resource_group, m.resource_id));
        delete etags[resource];
      } else if (m.type.startsWith("ROW_")) {
        await applyRowChange(m);
      }
      // RESOURCE_UPDATE is only a freshness marker.
    }

    if (sync.has_more) {
      url = sync.next_page_url; // follow unchanged
    } else {
      nextToken = sync.next_sync_token;
      url = null;
    }
  }
  return nextToken;
}

/** Runs one sync (bootstrap if needed) and stores the new sync token. */
export async function syncQuranContent(): Promise<SyncSummary> {
  const state = await prisma.quranSyncState.findUnique({ where: { id: QURAN_ENV } });
  // A token is only valid for the same resource filter.
  let token = state?.resources === RESOURCE_FILTER ? state.syncToken : null;
  // ETags only skip unchanged snapshots during incremental runs; a bootstrap
  // always downloads everything so local tables start from a clean copy.
  let etags: Record<string, string> = token ? { ...((state?.etags as Record<string, string> | null) ?? {}) } : {};
  const summary: SyncSummary = { mode: token ? "incremental" : "bootstrap", mutations: 0, snapshots: [], unchangedSnapshots: [], skipped: [] };

  try {
    let nextToken: string | null;
    try {
      nextToken = await runSync(token, etags, summary);
    } catch (error) {
      if (!(error instanceof ResyncRequired)) throw error;
      // Server says our token is too old: start over with a bootstrap.
      token = null;
      etags = {};
      summary.mode = "bootstrap";
      nextToken = await runSync(null, etags, summary);
    }

    const saved = { resources: RESOURCE_FILTER, syncToken: nextToken, etags, lastSyncedAt: new Date(), lastError: null };
    await prisma.quranSyncState.upsert({ where: { id: QURAN_ENV }, create: { id: QURAN_ENV, ...saved }, update: saved });
    return summary;
  } catch (error) {
    const lastError = error instanceof Error ? error.message : String(error);
    await prisma.quranSyncState.upsert({
      where: { id: QURAN_ENV },
      create: { id: QURAN_ENV, resources: RESOURCE_FILTER, lastError },
      update: { lastError },
    });
    throw error;
  }
}
