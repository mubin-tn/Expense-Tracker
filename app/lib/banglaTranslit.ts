/**
 * Draft Bangla pronunciation (উচ্চারণ) of an ayah, worked out by rules from
 * the Uthmani (Hafs) text, which marks what is pronounced: connecting hamza
 * (ٱ), long vowels, madd, the small silah waw/ya and silent letters.
 *
 * It follows the common Bangladeshi style — "বিসমিল্লা-হির রাহমা-নির রাহীম":
 * fatha as া, a long "a" as "া-", ‘ for ain, the article's lam moved onto the
 * word before ("রাব্বিল ‘আ-লামীন"), and a pause at the end of the ayah. It is
 * a reading aid, not a replacement for learning from the Arabic: it does not
 * show every tajweed rule and may be wrong in places.
 */

const FATHA = "\u064E", KASRA = "\u0650", DAMMA = "\u064F";
const FATHATAN = "\u064B", KASRATAN = "\u064D", DAMMATAN = "\u064C";
const SHADDA = "\u0651", SUKUN = "\u0652", SUKUN_ALT = "\u06E1";
const DAGGER_ALIF = "\u0670", MADDAH = "\u0653";
const SMALL_WAW = "\u06E5", SMALL_YA = "\u06E6";
const SILENT = "\u06DF"; // small high rounded zero: the letter before it isn't read
const IQLAB = ["\u06E2", "\u06ED"]; // small meem: n is read as m
const WASLA = "\u0671";

const CONSONANTS: Record<string, string> = {
  "\u0628": "ব", "\u062A": "ত", "\u062B": "ছ", "\u062C": "জ", "\u062D": "হ", "\u062E": "খ",
  "\u062F": "দ", "\u0630": "য", "\u0631": "র", "\u0632": "য", "\u0633": "স", "\u0634": "শ",
  "\u0635": "স", "\u0636": "দ্ব", "\u0637": "ত্ব", "\u0638": "য", "\u063A": "গ", "\u0641": "ফ",
  "\u0642": "ক", "\u0643": "ক", "\u0644": "ল", "\u0645": "ম", "\u0646": "ন", "\u0647": "হ",
  "\u0629": "ত",
};
const HAMZAS = new Set(["\u0621", "\u0623", "\u0625", "\u0624", "\u0626", "\u0622"]);
const AIN = "\u0639", WAW = "\u0648", YA = "\u064A", ALIF_MAQSURA = "\u0649", ALIF = "\u0627", TA_MARBUTA = "\u0629";

/** Letters names, for the disjoined letters that open some surahs (ালিফ লা-ম মী-ম). */
const LETTER_NAMES: Record<string, string> = {
  "\u0627": "আলিফ", "\u0644": "লা-ম", "\u0645": "মী-ম", "\u0635": "সোয়া-দ", "\u0631": "রা", "\u0643": "কা-ফ",
  "\u0647": "হা", "\u064A": "ইয়া", "\u0639": "‘আইন", "\u0637": "ত্বোয়া", "\u0633": "সী-ন", "\u062D": "হা-",
  "\u0642": "কা-ফ", "\u0646": "নূ-ন",
};

const SHORT = { a: "া", i: "ি", u: "ু" } as const;
const INDEPENDENT = { a: "আ", i: "ই", u: "উ" } as const;
type Vowel = "a" | "i" | "u";

type Letter = { char: string; marks: Set<string> };

const isLetter = (char: string) => /[\u0621-\u063F\u0641-\u064A\u0671]/.test(char); // not the tatweel (U+0640)

/** Splits a word into letters with the marks that follow each. */
function letters(word: string): Letter[] {
  const result: Letter[] = [];
  for (const char of word) {
    if (isLetter(char)) result.push({ char, marks: new Set() });
    else if (result.length) result[result.length - 1].marks.add(char);
  }
  // A letter marked silent isn't read at all.
  return result.filter((letter) => !letter.marks.has(SILENT));
}

const vowelOf = (letter: Letter): Vowel | null =>
  letter.marks.has(FATHA) || letter.marks.has(FATHATAN) ? "a"
    : letter.marks.has(KASRA) || letter.marks.has(KASRATAN) ? "i"
    : letter.marks.has(DAMMA) || letter.marks.has(DAMMATAN) ? "u"
    : null;
const tanween = (letter: Letter) => letter.marks.has(FATHATAN) || letter.marks.has(KASRATAN) || letter.marks.has(DAMMATAN);
const hasSukun = (letter: Letter) => letter.marks.has(SUKUN) || letter.marks.has(SUKUN_ALT);
const isBare = (letter: Letter) => !vowelOf(letter) && !hasSukun(letter) && !letter.marks.has(SHADDA);

/** Ends with a vowel sound (so a following ya/waw is written য়/ওয় rather than ইয়). */
const endsWithVowel = (text: string) => /[ািীুূেোৈৌআইঈউঊএও\-]$/.test(text);

function lengthen(out: string, vowel: Vowel) {
  if (vowel === "a") return out.endsWith("-") ? out : out.endsWith("আ") || out.endsWith("া") ? `${out}-` : `${out}া-`;
  if (vowel === "i") return out.endsWith("ই") ? `${out.slice(0, -1)}ঈ` : out.endsWith("ি") ? `${out.slice(0, -1)}ী` : `${out}ী`;
  if (out.endsWith("ইউ")) return out; // يُو → ইউ
  return out.endsWith("উ") ? `${out.slice(0, -1)}ঊ` : out.endsWith("ু") ? `${out.slice(0, -1)}ূ` : `${out}ূ`;
}

/** A consonant sound followed by its vowel. */
function syllable(out: string, consonant: string, vowel: Vowel | null) {
  if (!vowel) return out + consonant;
  return out + consonant + SHORT[vowel];
}

type WordResult = { text: string; carry: string; endsSukun: boolean; joinPrev: boolean; mergeN: string };

/**
 * One word. `first`: the ayah's first word (a connecting hamza is read).
 * `last`: the ayah's last word (read with a pause). `carry` is what a
 * connecting hamza hands to the word before ("…বি" + "ল" → "…বিল").
 */
function convertWord(word: string, first: boolean, last: boolean): WordResult {
  const list = letters(word);
  let out = "";
  let carry = "";
  let skipShadda = -1; // a sun letter whose doubling went onto the word before
  let prevVowel: Vowel | null = null; // vowel of the letter before
  let endsSukun = false;
  let joinPrev = false; // "ল্লা…" joins the word before: বিসমিল্লা-হি
  let mergeN = ""; // a doubled first letter after -n: the n becomes it (সিরা-ত্বিম মুসতাকীম)

  for (let index = 0; index < list.length; index += 1) {
    const letter = list[index];
    const next = list[index + 1];
    const { char, marks } = letter;
    let vowel = vowelOf(letter);
    const isLast = index === list.length - 1;
    const shadda = marks.has(SHADDA) && index !== skipShadda;

    // Pause at the end of the ayah: no final short vowel, -an becomes -া, ة becomes হ.
    let pauseLong = false;
    if (last && (isLast || (index === list.length - 2 && next && (next.char === ALIF || next.char === ALIF_MAQSURA) && isBare(next)))) {
      if (marks.has(FATHATAN)) pauseLong = true;
      if (char === TA_MARBUTA) { out += "হ"; break; }
      if (isLast || marks.has(FATHATAN)) vowel = pauseLong ? "a" : null;
    }

    // Connecting hamza.
    if (char === WASLA) {
      if (first && index === 0) {
        const isArticle = next?.char === "\u0644";
        // ٱلرَّحْمَـٰن at the start → "আর রাহমা-ন" (a sun letter other than lam).
        const sun = isArticle && isBare(next) && list[index + 2]?.marks.has(SHADDA) && list[index + 2].char !== "\u0644" ? list[index + 2] : null;
        if (sun) {
          out += `আ${CONSONANTS[sun.char]?.[0] ?? ""} `;
          skipShadda = index + 2;
          index += 1;
          prevVowel = null;
          continue;
        }
        const third = list[index + 2];
        out += isArticle ? "আ" : third && vowelOf(third) === "u" ? "উ" : "ই";
        prevVowel = isArticle ? "a" : "i";
      } else if (index === 0) {
        // Silent: the sound joins the word before.
        const sunIndex = next?.marks.has(SHADDA) ? index + 1 : next?.char === "\u0644" && isBare(next) && list[index + 2]?.marks.has(SHADDA) ? index + 2 : -1;
        if (sunIndex > 0) {
          if (list[sunIndex].char === "\u0644") joinPrev = true; // ল্লা joins on
          else {
            carry = CONSONANTS[list[sunIndex].char]?.[0] ?? "";
            skipShadda = sunIndex;
          }
          index = sunIndex - 1; // continue at the doubled letter
        } else if (next?.char === "\u0644" && hasSukun(next)) {
          carry = "ল"; // the article: রাব্বিল ‘আ-লামীন
          index += 1;
        } else {
          joinPrev = true; // a verb or noun: মা + ক্তাসাবাত → মাকতাসাবাত
        }
      }
      continue;
    }
    // A lam with no vowel before a doubled letter (sun letter) isn't read.
    if (char === "\u0644" && isBare(letter) && next?.marks.has(SHADDA) && list[index - 1]?.char === WASLA) continue;

    // Long vowels and diphthongs: a bare alif / ya / waw after a vowel.
    if ((char === YA || char === ALIF_MAQSURA) && isBare(letter) && prevVowel === "i") { out = lengthen(out, "i"); prevVowel = null; continue; }
    if (char === WAW && isBare(letter) && marks.has(DAGGER_ALIF)) { out = lengthen(out, "a"); prevVowel = null; continue; } // صلوٰة
    if ((char === ALIF || char === ALIF_MAQSURA) && isBare(letter) && !marks.has(MADDAH) && index > 0) {
      if (prevVowel === "a" && !tanween(list[index - 1])) out = lengthen(out, "a");
      prevVowel = null;
      continue;
    }
    if ((char === ALIF || char === ALIF_MAQSURA) && isBare(letter) && marks.has(MADDAH) && index > 0) {
      out = lengthen(out, "a");
      continue;
    }
    if (char === WAW && isBare(letter) && prevVowel === "u") { out = lengthen(out, "u"); prevVowel = null; continue; }
    if ((char === YA || char === ALIF_MAQSURA) && hasSukun(letter) && prevVowel === "a") { out += "ই"; prevVowel = null; continue; }
    if (char === WAW && hasSukun(letter) && prevVowel === "a") { out += "ও"; prevVowel = null; continue; }
    if ((char === YA || char === ALIF_MAQSURA) && isBare(letter) && prevVowel === "a" && marks.has(DAGGER_ALIF)) { out = lengthen(out, "a"); continue; }

    // Hamza and ain: an apostrophe or an independent vowel.
    if (HAMZAS.has(char) || char === AIN) {
      const mark = char === AIN ? "‘" : "";
      if (char === "\u0622") { out += `${mark}আ-`; prevVowel = null; continue; } // آ
      if (vowel) {
        const head = out === "" || !endsWithVowel(out) ? INDEPENDENT[vowel] : INDEPENDENT[vowel];
        out += (char === AIN ? mark : out && HAMZAS.has(char) && !endsWithVowel(out) ? "" : "") + head;
        if (tanween(letter) && !(last && isLast)) out += "ন";
      } else {
        out += char === AIN ? mark : "'";
        endsSukun = true;
      }
      prevVowel = vowel;
      if (shadda && vowel) { /* doubled hamza/ain: rare, read once */ }
      if (marks.has(DAGGER_ALIF)) out = lengthen(out, "a");
      continue;
    }

    // Ya and waw as consonants.
    let consonant = CONSONANTS[char];
    if (char === YA || char === ALIF_MAQSURA) consonant = endsWithVowel(out) && !shadda ? "য়" : out === "" || !endsWithVowel(out) ? "ইয়" : "য়";
    if (char === WAW) consonant = "ওয়";
    if (!consonant) continue;

    let text = consonant;
    // A doubled first letter (after another word): assimilation, written on the word before.
    if (shadda && index === 0 && !first) {
      mergeN = CONSONANTS[char]?.[0] ?? (char === WAW ? "ও" : char === YA || char === ALIF_MAQSURA ? "ই" : "");
    } else if (shadda) {
      if (char === YA || char === ALIF_MAQSURA) text = `${endsWithVowel(out) ? "" : "ই"}য়্য`;
      else if (char !== WAW) text = `${consonant[0]}্${consonant}`;
    }
    // Iqlab: n read as m before b.
    if (char === "\u0646" && IQLAB.some((mark) => marks.has(mark))) text = "ম";

    if (char === WAW && vowel === "u") out += "উ";
    else if ((char === YA || char === ALIF_MAQSURA) && vowel === "u" && !shadda) out += "ইউ";
    else out = syllable(out, text, vowel);

    // Tanween: an extra n (m before b), not at a pause.
    if (tanween(letter) && !(last && isLast) && !pauseLong) out += IQLAB.some((mark) => marks.has(mark)) ? "ম" : "ন";
    // Dagger alif / silah lengthen the vowel.
    if (marks.has(DAGGER_ALIF) && vowel === "a") out = lengthen(out, "a");
    if (marks.has(SMALL_WAW) && vowel === "u" && !(last && isLast)) out = lengthen(out, "u");
    if (marks.has(SMALL_YA) && vowel === "i" && !(last && isLast)) out = lengthen(out, "i");

    prevVowel = tanween(letter) ? null : vowel;
    endsSukun = !vowel;
  }
  return { text: out, carry, endsSukun, joinPrev, mergeN };
}

/** The opening disjoined letters, e.g. الٓمٓ → আলিফ লা-ম মী-ম. */
function disjoined(word: string) {
  return letters(word).map((letter) => LETTER_NAMES[letter.char] ?? "").filter(Boolean).join(" ");
}
const isDisjoined = (word: string) => /[\u0621-\u064A]/.test(word) && !/[\u064B-\u0652\u06E1\u0670]/.test(word);

/** Draft Bangla pronunciation of one ayah (Uthmani text). */
export function banglaTranslit(uthmani: string, ayah = 0): string {
  // "Allah": the long a after the doubled lam isn't written.
  const text = uthmani
    .replace(/((?:\u0644\u0650?|\u0671\u0644)\u0644)(\u0651\u064E|\u064E\u0651)(\u0647)/g, "$1$2\u0670$3")
    // A hamza written over a tatweel (ٱلْـَٔاخِرَة) is a hamza letter.
    .replace(/\u0640([\u064B-\u0652]*)\u0654/g, "\u0621$1");
  const words = text.split(/\s+/).filter((word) => /[\u0621-\u064A\u0671]/.test(word));
  const out: string[] = [];
  let previousSukun = false;
  words.forEach((word, index) => {
    if (ayah <= 2 && index <= 1 && isDisjoined(word)) {
      out.push(disjoined(word));
      previousSukun = false;
      return;
    }
    const result = convertWord(word, index === 0, index === words.length - 1);
    const shorten = (text: string) => text.replace(/া-$/, "া").replace(/ী$/, "ি").replace(/ূ$/, "ু");
    if (result.joinPrev && out.length) {
      out[out.length - 1] = shorten(out[out.length - 1]) + (previousSukun ? "ি" : "") + result.text;
      previousSukun = result.endsSukun;
      return;
    }
    if (result.mergeN && out.length && /ন$/.test(out[out.length - 1])) {
      out[out.length - 1] = out[out.length - 1].replace(/ন$/, result.mergeN);
    }
    if (result.carry && out.length) {
      let before = out[out.length - 1];
      // A long vowel shortens before the joined sound; a tanween or a silent ending takes "ি".
      before = before.replace(/া-$/, "া").replace(/ী$/, "ি").replace(/ূ$/, "ু");
      if (/[ািু]ন$/.test(before) || previousSukun) before += "ি";
      out[out.length - 1] = before + result.carry;
    }
    out.push(result.text);
    previousSukun = result.endsSukun;
  });
  return out
    .filter(Boolean)
    .join(" ")
    .replace(/-(?=\s|$)/g, "") // no dash at the end of a word
    .replace(/\s+/g, " ")
    .trim();
}
