"use client";

import { useEffect, useRef, useState } from "react";
import { CloseOnBack } from "../components/Modal";
import { useBodyScrollLock } from "../components/Modal";
import { BENGALI_TAFSIRS, type QuranTafsir } from "../lib/quran-tafsirs";
import { useQuran } from "./QuranProvider";
import { banglaNumber } from "./QuranParts";

const banglaKey = (key: string) => key.split(":").map((part) => banglaNumber(Number(part))).join(":");

/**
 * Bangla tafsir of one ayah, opened from the ayah's left bar. A side panel on
 * wide screens, a bottom sheet on phones. ‹ › move to the previous/next ayah
 * (skipping ayahs the tafsir explains together). Esc or the backdrop closes it.
 */
export default function TafsirPanel({ verseKey, onChange, onClose }: {
  verseKey: string;
  onChange: (key: string) => void;
  onClose: () => void;
}) {
  useBodyScrollLock();
  const { settings, chapter } = useQuran();
  const tafsirId = settings.tafsir;
  const info = BENGALI_TAFSIRS.find((t) => t.id === tafsirId) ?? BENGALI_TAFSIRS[0];
  const [data, setData] = useState<QuranTafsir | null>(null);
  const [error, setError] = useState("");
  const cache = useRef(new Map<string, QuranTafsir>());
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const id = `${info.id}:${verseKey}`;
    bodyRef.current?.scrollTo({ top: 0 });
    setError("");
    const cached = cache.current.get(id);
    if (cached) return setData(cached);
    setData(null);
    let cancelled = false;
    fetch(`/api/quran/tafsir?tafsir=${info.id}&key=${verseKey}`)
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const result = (await response.json()) as QuranTafsir;
        cache.current.set(id, result);
        if (!cancelled) setData(result);
      })
      .catch(() => !cancelled && setError("তাফসীর লোড করা যায়নি। আবার চেষ্টা করুন।"));
    return () => { cancelled = true; };
  }, [info.id, verseKey]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Ayahs covered by this explanation (in this surah), to step past the group.
  const [surah, ayah] = verseKey.split(":").map(Number);
  const covered = (data?.verses ?? [verseKey])
    .filter((key) => key.startsWith(`${surah}:`))
    .map((key) => Number(key.split(":")[1]));
  const first = Math.min(ayah, ...covered);
  const last = Math.max(ayah, ...covered);
  const total = chapter?.versesCount ?? last;

  return (
    <>
      <div className="tafsirBackdrop" onClick={onClose} />
      <CloseOnBack onClose={onClose} />
      <aside className="tafsirPanel" role="dialog" aria-label={`তাফসীর ${verseKey}`}>
        <header className="tafsirHead">
          <div>
            <strong>তাফসীর · {banglaKey(verseKey)}</strong>
            <span>{info.name}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close tafsir">✕</button>
        </header>

        <div className="tafsirBody" ref={bodyRef}>
          {error && <p className="quranError">{error}</p>}
          {!data && !error && <p className="tafsirMuted">লোড হচ্ছে…</p>}
          {data && first !== last && (
            <p className="tafsirGroup">
              এই তাফসীরে আয়াত {banglaNumber(first)}–{banglaNumber(last)} একসাথে ব্যাখ্যা করা হয়েছে।
            </p>
          )}
          {data && data.paragraphs.length === 0 && (
            <p className="tafsirMuted">এই তাফসীরে এই আয়াতের ব্যাখ্যা নেই। ⚙ সেটিংস থেকে অন্য তাফসীর বেছে নিন।</p>
          )}
          {data?.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </div>

        <footer className="tafsirFoot">
          <button type="button" onClick={() => onChange(`${surah}:${first - 1}`)} disabled={first <= 1}>‹ আগের আয়াত</button>
          <small>{info.source} · Quran Foundation</small>
          <button type="button" onClick={() => onChange(`${surah}:${last + 1}`)} disabled={last >= total}>পরের আয়াত ›</button>
        </footer>
      </aside>
    </>
  );
}
