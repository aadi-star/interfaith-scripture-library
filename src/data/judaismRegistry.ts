/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ScriptureBook, ReligionType } from "../types";
import { fetchHebrewBooks } from "../firebase";

export const JUDAISM_BOOKS: ScriptureBook[] = [];
export const JUDAISM_PRAYER_BOOKS: ScriptureBook[] = [];

let onJudaismRegistryUpdatedListener: ((books: { scriptureBooks: ScriptureBook[]; prayerBooks: ScriptureBook[] }) => void) | null = null;

export function registerJudaismRegistryListener(
  cb: (books: { scriptureBooks: ScriptureBook[]; prayerBooks: ScriptureBook[] }) => void
) {
  onJudaismRegistryUpdatedListener = cb;
}

function computeTalmudDivisionLabels(firstDaf: string | undefined, chapterCount: number): string[] {
  const raw = (firstDaf || "2a").trim().toLowerCase();
  const match = raw.match(/^(\d+)([ab])$/);
  const daf = match ? parseInt(match[1], 10) : 2;
  const side = match ? match[2] : "a";
  const index0 = (daf - 1) * 2 + (side === "b" ? 1 : 0);
  const labels: string[] = [];
  for (let n = 1; n <= chapterCount; n++) {
    const i = index0 + (n - 1);
    const label = `${Math.floor(i / 2) + 1}${i % 2 === 0 ? "a" : "b"}`;
    labels.push(label);
  }
  return labels;
}

function buildScriptureBook(collection: "Tanakh" | "Mishnah" | "Talmud", doc: any): ScriptureBook {
  const docId = String(doc.id || doc.docId || doc.name);
  const cleanId = docId.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const key = `judaism_${collection.toLowerCase()}_${cleanId}`;

  const title = doc.book_title || doc.name || docId;
  const originalTitle = doc.hebrew_title || "";
  const chapterCount = Number(doc.chapterCount) || 1;

  let collectionRank = 1;
  let divisionsName = "Chapter";
  let description = "";
  let featuredPortions = [
    { name: "Chapter 1", reference: "1", topicMessage: "Begin reading" }
  ];
  let imageUrl = "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=600&q=80";
  let imageCaption = "An open sacred Tanakh Bible scroll showing clean Hebrew calligraphy under warm scholarly lighting.";
  let divisionLabels: string[] | undefined = undefined;

  if (collection === "Tanakh") {
    collectionRank = 1;
    divisionsName = "Chapter";
    const srcTxt = doc.sourceVersion ? ` Hebrew text: ${doc.sourceVersion}${doc.license ? ` (${doc.license})` : ""}.` : "";
    description = `Tanakh - ${doc.group || "Torah"} division. ${chapterCount} chapters.${srcTxt}`;
    imageUrl = "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=600&q=80";
    imageCaption = "An open sacred Tanakh Bible scroll showing clean Hebrew calligraphy under warm scholarly lighting.";
  } else if (collection === "Mishnah") {
    collectionRank = 2;
    divisionsName = "Chapter";
    const srcTxt = doc.sourceVersion ? ` Hebrew text: ${doc.sourceVersion}${doc.license ? ` (${doc.license})` : ""}.` : "";
    description = `Mishnah - ${doc.group || "Seder"}. ${chapterCount} chapters.${srcTxt}`;
    imageUrl = "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=600&q=80";
    imageCaption = "A scholarly study desk filled with stacked volumes and active analysis, representing centuries of Rabbinic dialogical debates and moral guidance.";
  } else if (collection === "Talmud") {
    collectionRank = 3;
    divisionsName = "Daf side";
    const dafRange = (doc.firstDaf && doc.lastDaf) ? ` (${doc.firstDaf}-${doc.lastDaf})` : "";
    const srcTxt = doc.sourceVersion ? ` Hebrew text: ${doc.sourceVersion}${doc.license ? ` (${doc.license})` : ""}.` : "";
    description = `Talmud Bavli - ${doc.group || "Seder"}. ${chapterCount} daf sides${dafRange}.${srcTxt}`;
    featuredPortions = [
      { name: doc.firstDaf ? `Daf ${doc.firstDaf}` : "Daf 2a", reference: "1", topicMessage: "Begin reading" }
    ];
    imageUrl = "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=600&q=80";
    imageCaption = "A scholarly study desk filled with stacked volumes and active analysis, representing centuries of Rabbinic dialogical debates and moral guidance.";
    divisionLabels = computeTalmudDivisionLabels(doc.firstDaf, chapterCount);
  }

  const bookOrder = collectionRank * 1000 + (Number(doc.order) || 0);

  const book: ScriptureBook = {
    key,
    title,
    originalTitle,
    religion: "judaism" as ReligionType,
    description,
    divisionsName,
    divisionsCount: chapterCount,
    featuredPortions,
    imageUrl,
    imageCaption,
    docId,
    canonicalBook: doc.name || doc.traditionalBook || docId,
    group: doc.group || "",
    order: bookOrder,
    collection,
    textDirection: "rtl",
    credit: doc.credit || "",
    license: doc.license || "",
    hebrewSource: {
      basePath: ["Holy Scripture Books", "Judaism", collection],
      docId
    }
  };

  if (divisionLabels) {
    book.divisionLabels = divisionLabels;
  }

  return book;
}

function buildPrayerBook(doc: any): ScriptureBook {
  const docId = String(doc.id || doc.docId || doc.name);
  const cleanId = docId.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const key = `prayers_judaism_${cleanId}`;

  const title = doc.book_title || doc.name || docId;
  const originalTitle = doc.hebrew_title || "";
  const chapterCount = Number(doc.chapterCount) || 1;

  const groupRankMap: Record<string, number> = {
    "Siddur Ashkenaz": 1,
    "Haggadah": 2,
    "High Holidays": 3,
    "Other Prayers": 4,
    "Piyutim": 5
  };
  const groupRank = groupRankMap[doc.group] || 6;
  const bookOrder = groupRank * 1000 + (Number(doc.order) || 0);

  const srcTxt = doc.sourceVersion ? ` Hebrew text: ${doc.sourceVersion}${doc.license ? ` (${doc.license})` : ""}.` : "";
  const description = `${doc.group || "Prayer"} - ${chapterCount} prayers.${srcTxt}`;

  const divisionLabels: string[] = [];
  const titles = Array.isArray(doc.chapterTitles) ? doc.chapterTitles : [];
  for (let n = 1; n <= chapterCount; n++) {
    const item = titles[n - 1];
    if (item && (item.titleHebrew || item.title)) {
      divisionLabels.push(item.titleHebrew || item.title);
    } else {
      divisionLabels.push(String(n));
    }
  }

  const book: ScriptureBook = {
    key,
    title,
    originalTitle,
    religion: "prayers" as ReligionType,
    faith: "Judaism",
    description,
    divisionsName: "Prayer",
    divisionsCount: chapterCount,
    featuredPortions: [
      { name: "Prayer 1", reference: "1", topicMessage: "Begin reading" }
    ],
    imageUrl: "https://image.shutterstock.com/image-photo/western-wall-wailing-jerusalem-israel-260nw-1913988229.jpg",
    imageCaption: "The limestone courses of the Western Wall in Jerusalem, representing centuries of prayer and covenant.",
    group: doc.group || "",
    order: bookOrder,
    divisionLabels,
    hebrewSource: {
      basePath: ["Holy Scripture Books", "Prayers", "Judaism"],
      docId
    },
    textDirection: "rtl",
    docId,
    canonicalBook: doc.name || docId,
    credit: doc.credit || "",
    license: doc.license || ""
  };

  return book;
}

/**
 * Loads dynamic Tanakh, Mishnah, Talmud, and Jewish Prayers from Firestore (interfaith-108).
 * Clears and refills JUDAISM_BOOKS and JUDAISM_PRAYER_BOOKS in place,
 * triggers listeners, and dispatches a window event.
 */
export async function loadJudaismRegistry(): Promise<{
  scriptureBooks: ScriptureBook[];
  prayerBooks: ScriptureBook[];
}> {
  try {
    const [tanakhDocs, mishnahDocs, talmudDocs, prayerDocs] = await Promise.all([
      fetchHebrewBooks(["Holy Scripture Books", "Judaism", "Tanakh"]),
      fetchHebrewBooks(["Holy Scripture Books", "Judaism", "Mishnah"]),
      fetchHebrewBooks(["Holy Scripture Books", "Judaism", "Talmud"]),
      fetchHebrewBooks(["Holy Scripture Books", "Prayers", "Judaism"])
    ]);

    const scriptureBooks: ScriptureBook[] = [
      ...tanakhDocs.map((d) => buildScriptureBook("Tanakh", d)),
      ...mishnahDocs.map((d) => buildScriptureBook("Mishnah", d)),
      ...talmudDocs.map((d) => buildScriptureBook("Talmud", d))
    ];

    const prayerBooks: ScriptureBook[] = prayerDocs.map(buildPrayerBook);

    JUDAISM_BOOKS.length = 0;
    JUDAISM_BOOKS.push(...scriptureBooks);

    JUDAISM_PRAYER_BOOKS.length = 0;
    JUDAISM_PRAYER_BOOKS.push(...prayerBooks);

    if (onJudaismRegistryUpdatedListener) {
      onJudaismRegistryUpdatedListener({ scriptureBooks: JUDAISM_BOOKS, prayerBooks: JUDAISM_PRAYER_BOOKS });
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("scriptures-registry-updated", {
          detail: {
            judaismScriptureCount: JUDAISM_BOOKS.length,
            judaismPrayerCount: JUDAISM_PRAYER_BOOKS.length
          }
        })
      );
    }

    return { scriptureBooks: JUDAISM_BOOKS, prayerBooks: JUDAISM_PRAYER_BOOKS };
  } catch (err) {
    console.warn("Could not load Judaism registry from Firestore:", err);
    return { scriptureBooks: JUDAISM_BOOKS, prayerBooks: JUDAISM_PRAYER_BOOKS };
  }
}
