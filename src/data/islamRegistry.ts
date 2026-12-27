/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Islam registry: builds Sunni Hadith and Shia supplication books from Firestore
 * (Holy Scripture Books / Islam / <collection> / <book> / chapters / <n>) and swaps them
 * into SCRIPTURE_BOOKS. Labels come from each book's own `chapterTitles` (the source's real
 * book numbers and names); nothing here depends on hadithBooks.ts or quranSurahs.ts.
 */

import { ScriptureBook, ReligionType } from "../types";
import { fetchHebrewBooks } from "../firebase";

export const ISLAM_DYNAMIC_BOOKS: ScriptureBook[] = [];

let onIslamRegistryUpdatedListener: ((books: ScriptureBook[]) => void) | null = null;

export function registerIslamRegistryListener(cb: (books: ScriptureBook[]) => void) {
  onIslamRegistryUpdatedListener = cb;
}

const ROOT = ["Holy Scripture Books", "Islam"];

// Keep the existing static card keys so bookmarks and other logic keyed on them keep working.
const STATIC_KEY_BY_DOC_ID: Record<string, string> = {
  "Sahih al-Bukhari": "hadith_bukhari",
  "Sahih Muslim": "hadith_muslim",
  "Sunan Abi Dawud": "hadith_abudawood",
  "Jami' al-Tirmidhi": "hadith_tirmidhi",
  "Sunan al-Nasa'i": "hadith_nasai",
  "Sunan al-Nasa'i (al-Sunan al-Sughra)": "hadith_nasai", // document ID used by the first upload
  "Sunan Ibn Majah": "hadith_ibnmajah"
};

function cleanId(docId: string): string {
  return docId.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function labelsFrom(doc: any, chapterCount: number): string[] {
  const titles = Array.isArray(doc.chapterTitles) ? doc.chapterTitles : [];
  const labels: string[] = [];
  for (let n = 1; n <= chapterCount; n++) {
    const item = titles[n - 1];
    labels.push(item && item.title ? item.title : String(n));
  }
  return labels;
}

function srcText(doc: any, label: string): string {
  return doc.sourceVersion
    ? ` ${label}: ${doc.sourceVersion}${doc.license ? ` (${doc.license})` : ""}.`
    : "";
}

// The Quran: the Arabic book keeps the static "quran" key; each English translation is its own card with its own key.
function buildQuranBook(doc: any): ScriptureBook {
  const basePath = [...ROOT, "Quran"];
  const docId = String(doc.id || doc.docId || doc.name);
  const chapterCount = Number(doc.chapterCount) || 114;
  const english = String(doc.language || "").toLowerCase() === "english";
  return {
    key: english ? `islam_quran_${cleanId(docId)}` : "quran",
    title: doc.book_title || doc.name || docId,
    originalTitle: doc.title_ar || "",
    religion: "islam" as ReligionType,
    description: english
      ? `The Holy Quran, English translation - ${chapterCount} surahs.${srcText(doc, "English text")}`
      : `The Holy Quran - ${chapterCount} surahs.${srcText(doc, "Arabic text")}`,
    divisionsName: "Surah (Chapter)",
    divisionsCount: chapterCount,
    featuredPortions: [
      { name: "Surah 1: Al-Fatiha", reference: "1", topicMessage: "The Opening Surah, reciting praise, guidance, and the path of the upright." },
      { name: "Surah 2: Al-Baqarah", reference: "2", topicMessage: "The largest Surah, containing the famous Kursi verse (Ayat al-Kursi) outlining divine majesty." },
      { name: "Surah 36: Ya-Sin", reference: "36", topicMessage: "Considered the heart of the Quran, delivering profound reflections on life, death, and resurrection." }
    ],
    imageUrl: "https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=600&q=80",
    imageCaption: "Prismatic light casting beautiful shadows through classic arches, representing monotheistic beauty and structural wisdom.",
    docId,
    canonicalBook: doc.name || docId,
    group: doc.group || "Quran",
    order: 500 + (Number(doc.order) || 0),
    collection: "Quran",
    textDirection: english ? "ltr" : "rtl",
    credit: doc.credit || "",
    license: doc.license || "",
    divisionLabels: labelsFrom(doc, chapterCount),
    hebrewSource: { basePath, docId }
  };
}

function buildSunniBook(doc: any): ScriptureBook {
  const basePath = [...ROOT, "Sunni Hadith"];
  const docId = String(doc.id || doc.docId || doc.name);
  const key = STATIC_KEY_BY_DOC_ID[docId] || `islam_sunni_${cleanId(docId)}`;
  const chapterCount = Number(doc.chapterCount) || 1;
  return {
    key,
    title: doc.book_title || doc.name || docId,
    originalTitle: doc.title_ar || "",
    religion: "islam" as ReligionType,
    description: `Sunni Hadith - ${doc.group || "Al-Kutub al-Sittah"}. ${chapterCount} sections.${srcText(doc, "Arabic text")}`,
    divisionsName: "Book",
    divisionsCount: chapterCount,
    featuredPortions: [{ name: "Section 1", reference: "1", topicMessage: "Begin reading" }],
    imageUrl: "https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=600&q=80",
    imageCaption: "Classical calligraphic lines and Islamic structural arches, representing the scholarly preservation and validation of Sunni prophetic traditions.",
    docId,
    canonicalBook: doc.name || docId,
    group: doc.group || "",
    order: 1000 + (Number(doc.order) || 0),
    collection: "Sunni Hadith",
    textDirection: "rtl",
    credit: doc.credit || "",
    license: doc.license || "",
    divisionLabels: labelsFrom(doc, chapterCount),
    hebrewSource: { basePath, docId }
  };
}

// Shia supplications (e.g. Al-Sahifa al-Sajjadiyya). Uses its OWN key so a partial text never replaces the full static card.
function buildSupplicationBook(doc: any): ScriptureBook {
  const basePath = [...ROOT, "Shia Nahj and Supplications"];
  const docId = String(doc.id || doc.docId || doc.name);
  const chapterCount = Number(doc.chapterCount) || 1;
  const english = String(doc.language || "").toLowerCase() === "english";
  return {
    key: `islam_shia_${cleanId(docId)}`,
    title: doc.book_title || doc.name || docId,
    originalTitle: doc.title_ar || "",
    religion: "islam" as ReligionType,
    description: `Shia Supplications - ${chapterCount} supplications.${srcText(doc, english ? "English text" : "Text")}`,
    divisionsName: "Supplication",
    divisionsCount: chapterCount,
    featuredPortions: [{ name: "Supplication 1", reference: "1", topicMessage: "Begin reading" }],
    imageUrl: "https://images.unsplash.com/photo-1519817650390-64a93db51149?auto=format&fit=crop&w=600&q=80",
    imageCaption: "Dusk falling over a silent desert sky, evoking spiritual intimacy and emotional supplication.",
    docId,
    canonicalBook: doc.name || docId,
    group: doc.group || "",
    order: 2000 + (Number(doc.order) || 0),
    collection: "Shia Nahj and Supplications",
    textDirection: english ? "ltr" : "rtl",
    credit: doc.credit || "",
    license: doc.license || "",
    divisionLabels: labelsFrom(doc, chapterCount),
    hebrewSource: { basePath, docId }
  };
}

// To add a collection later (e.g. "Quran", "Shia Hadith"): add one entry here and one build function above.
const COLLECTIONS: { basePath: string[]; build: (doc: any) => ScriptureBook }[] = [
  { basePath: [...ROOT, "Quran"], build: buildQuranBook },
  { basePath: [...ROOT, "Sunni Hadith"], build: buildSunniBook },
  { basePath: [...ROOT, "Shia Nahj and Supplications"], build: buildSupplicationBook }
];

export async function loadIslamRegistry(): Promise<ScriptureBook[]> {
  try {
    const results = await Promise.all(COLLECTIONS.map(async c => (await fetchHebrewBooks(c.basePath)).map(c.build)));
    const books = results.flat().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    ISLAM_DYNAMIC_BOOKS.length = 0;
    ISLAM_DYNAMIC_BOOKS.push(...books);

    if (onIslamRegistryUpdatedListener) onIslamRegistryUpdatedListener(ISLAM_DYNAMIC_BOOKS);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("scriptures-registry-updated", {
        detail: { islamDynamicCount: ISLAM_DYNAMIC_BOOKS.length }
      }));
    }
    return ISLAM_DYNAMIC_BOOKS;
  } catch (err) {
    console.warn("Could not load Islam registry from Firestore:", err);
    return ISLAM_DYNAMIC_BOOKS;
  }
}

/**
 * Swap Firestore-backed books into the master list IN PLACE (pass SCRIPTURE_BOOKS).
 * Books whose key matches a static card replace it at the same position; the rest are inserted after the last Islam card.
 * If Firestore returned nothing, the static cards are left untouched.
 */
export function syncIslamIntoBooks(target: ScriptureBook[]): void {
  if (ISLAM_DYNAMIC_BOOKS.length === 0) return;
  const dynamicByKey = new Map(ISLAM_DYNAMIC_BOOKS.map(b => [b.key, b]));
  const used = new Set<string>();
  const result = target.map(b => {
    const repl = dynamicByKey.get(b.key);
    if (repl) { used.add(b.key); return repl; }
    return b;
  });
  const extras = ISLAM_DYNAMIC_BOOKS.filter(b => !used.has(b.key));
  if (extras.length) {
    const quranExtras = extras
      .filter(b => b.collection === "Quran")
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const otherExtras = extras.filter(b => b.collection !== "Quran");

    if (quranExtras.length) {
      const quranIdx = result.findIndex(b => b.key === "quran");
      if (quranIdx !== -1) {
        result.splice(quranIdx + 1, 0, ...quranExtras);
      } else {
        let last = -1;
        result.forEach((b, i) => { if (b.religion === "islam") last = i; });
        result.splice(last === -1 ? result.length : last + 1, 0, ...quranExtras);
      }
    }

    if (otherExtras.length) {
      let last = -1;
      result.forEach((b, i) => { if (b.religion === "islam") last = i; });
      result.splice(last === -1 ? result.length : last + 1, 0, ...otherExtras);
    }
  }
  target.length = 0;
  target.push(...result);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("scriptures-registry-updated"));
  }
}