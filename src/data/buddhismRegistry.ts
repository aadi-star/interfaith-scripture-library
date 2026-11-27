/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ScriptureBook, ReligionType } from "../types";
import { fetchPaliBooks, fetchMahayanaBooks } from "../firebase";

export const BUDDHISM_BOOKS: ScriptureBook[] = [];

let onBuddhismRegistryUpdatedListener: ((books: ScriptureBook[]) => void) | null = null;

export function registerBuddhismRegistryListener(cb: (books: ScriptureBook[]) => void) {
  onBuddhismRegistryUpdatedListener = cb;
}

export function normalizeBuddhismString(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip diacritics
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Checks whether a book matches a query string or candidate object using:
 * - Exact key or docId
 * - Parenthesized title components (e.g. "Digha Nikaya (Long Discourses)", "Digha Nikaya", "Long Discourses")
 * - Normalized slugs (e.g. "digha_nikaya", "dighanikaya", "longdiscourses")
 */
export function isBuddhismMatch(
  book: ScriptureBook,
  candidate: { key?: string; docId?: string; title?: string; canonicalBook?: string } | string
): boolean {
  const query = typeof candidate === "string" ? candidate : (candidate.docId || candidate.key || candidate.title || candidate.canonicalBook || "");
  if (!query) return false;

  const targetDocId = book.docId || book.key;
  if (query === targetDocId || query === book.key || query === book.title) {
    return true;
  }

  const normQuery = normalizeBuddhismString(query);
  const normKey = normalizeBuddhismString(book.key);
  const normDocId = normalizeBuddhismString(targetDocId);
  const normTitle = normalizeBuddhismString(book.title);

  if (normQuery === normKey || normQuery === normDocId || normQuery === normTitle) {
    return true;
  }

  // Handle parenthesized title: e.g. "Digha Nikaya (Long Discourses)"
  const parenMatch = book.title.match(/^(.*?)\s*\((.*?)\)$/);
  if (parenMatch) {
    const mainTitle = parenMatch[1].trim();
    const subTitle = parenMatch[2].trim();

    const normMain = normalizeBuddhismString(mainTitle);
    const normSub = normalizeBuddhismString(subTitle);

    if (normQuery === normMain || normQuery === normSub) {
      return true;
    }
    if (normQuery.includes(normMain) || normMain.includes(normQuery)) {
      return true;
    }
  }

  return false;
}

export function findBuddhismBook(query: string): ScriptureBook | undefined {
  return BUDDHISM_BOOKS.find(b => isBuddhismMatch(b, query));
}

const BUDDHISM_BOOK_METADATA: Record<string, { image: string; caption: string; desc: string }> = {
  "Digha Nikaya (Long Discourses)": {
    image: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80",
    caption: "A serene hand-carved golden Buddha statue meditating deeply, representing mindfulness and the path to ending sorrow.",
    desc: "The collection of 34 long discourses outlining statecraft, morality, the monastic path, and the Buddha's final journey (Mahāparinibbāna Sutta)."
  },
  "Majjhima Nikaya (Middle Discourses)": {
    image: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=600&q=80",
    caption: "A tranquil woodland path framed by ancient trees, illustrating walking meditation and mindfulness of breathing.",
    desc: "The 152 middle-length discourses presenting profound instructions on meditation, mindfulness of breathing (Ānāpānasati), the nature of self, and core Dhamma dialogues."
  },
  "Samyutta Nikaya (Linked Discourses)": {
    image: "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?auto=format&fit=crop&w=600&q=80",
    caption: "Symmetrical natural forest canopy reflecting the interconnected cosmic laws of dependent origination.",
    desc: "The collection of interconnected suttas organized topically into 56 Samyuttas covering dependent origination (Paṭiccasamuppāda), the Five Aggregates, and the Noble Eightfold Path."
  },
  "Anguttara Nikaya (Numbered Discourses)": {
    image: "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=600&q=80",
    caption: "Classical manuscript scrolls preserving the sequential numbered teachings of the Buddha from the Ones to the Elevens.",
    desc: "Numerical discourses arranged sequentially from the Book of the Ones up to the Book of the Elevens, illuminating practical wisdom for daily life and spiritual development."
  },
  "Khuddakapatha": {
    image: "https://images.unsplash.com/photo-1545665277-5937489579f2?auto=format&fit=crop&w=600&q=80",
    caption: "Morning monastery bells and chanting halls where the short passages of refuge and blessings are recited.",
    desc: "Short Passages — the foundational handbook of daily recitations, refuge prayers, precepts, and blessings (Mangala Sutta, Ratana Sutta, Metta Sutta)."
  },
  "Dhammapada": {
    image: "https://images.unsplash.com/photo-1501854140801-50d01698950b?auto=format&fit=crop&w=600&q=80",
    caption: "Pristine mountain peaks and tranquil waters reflecting the 423 immortal verses of wisdom and non-violence.",
    desc: "A treasured scripture of Theravada Buddhism, compiling 423 verses spoken by Gautama Buddha across 26 chapters on mindfulness, mental mastery, non-violence, and nirvana."
  },
  "Udana": {
    image: "https://images.unsplash.com/photo-1519817650390-64a93db51149?auto=format&fit=crop&w=600&q=80",
    caption: "Golden twilight over silent waters, symbolizing profound spiritual utterances and moments of joy.",
    desc: "Eighty inspired utterances (udāna) in prose and verse spoken by the Buddha upon significant occasions of profound spiritual awakening and realization."
  },
  "Itivuttaka": {
    image: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=600&q=80",
    caption: "Starry celestial stillness over ancient shrines, evoking early oral transmissions of the Buddha's words.",
    desc: "112 short ethical discourses ('Thus it was said') preserving early oral teachings on generosity, loving-kindness, mental vigilance, and liberation."
  },
  "Sutta Nipata": {
    image: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=600&q=80",
    caption: "A solitary wanderer's path through misty mountain ridges, representing the Rhinoceros Horn Sutta and solitary contemplation.",
    desc: "An ancient poetic treasure of early Buddhism featuring the Rhinoceros Horn Sutta (Khaggavisāṇa), Muni Sutta, and profound discourses on detachment."
  },
  "Theragatha": {
    image: "https://images.unsplash.com/photo-1604881991720-f91add269bed?auto=format&fit=crop&w=600&q=80",
    caption: "Ancient stone carving of an elder monk meditating in deep peace, having crossed beyond the shores of sorrow.",
    desc: "Verses of the Senior Monks — inspiring poetic testimonies of enlightenment, liberation, and solitary joy composed by 264 enlightened male disciples."
  },
  "Therigatha": {
    image: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=600&q=80",
    caption: "A serene lotus flower opening in crystalline morning water, representing the triumphant awakening of the senior Buddhist nuns.",
    desc: "Verses of the Senior Nuns — the historic and poignant poems of ultimate spiritual liberation and awakening composed by enlightened women disciples of the Buddha."
  },
  "Dhammasangani": {
    image: "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=600&q=80",
    caption: "Intricate mandala patterns symbolizing the microscopic classification of consciousness and mental factors.",
    desc: "Enumeration of Phenomena — the foundational treatise of the Abhidhamma Pitaka, classifying all states of consciousness (citta), mental factors (cetasika), and materiality (rūpa)."
  },
  "Vibhanga": {
    image: "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?auto=format&fit=crop&w=600&q=80",
    caption: "Symmetrical natural forest canopy reflecting the eighteen exhaustive analytical frameworks of Dhamma.",
    desc: "Book of Analysis — systematic expositions dissecting fundamental doctrines across 18 treatises including aggregates (khandha), sense bases (āyatana), elements (dhātu), and the Four Truths."
  },
  "Dhatukatha": {
    image: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=600&q=80",
    caption: "Clear waters reflecting geometric stones, illustrating the categorization of phenomena into elemental matrices.",
    desc: "Discourse on Elements — a rigorous analytical catechism mapping all psychological and physical phenomena into aggregates, sense bases, and elements."
  },
  "Puggalapannatti": {
    image: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80",
    caption: "Serene carved portraits of seekers along the sacred spiritual path.",
    desc: "Designation of Human Types — classification of individuals along ethical and spiritual trajectories, categorizing seekers from the worldly person to the perfected Arahant."
  },
  "Kathavatthu": {
    image: "https://images.unsplash.com/photo-1519817650390-64a93db51149?auto=format&fit=crop&w=600&q=80",
    caption: "Ancient council debate hall illuminated by lanterns, symbolizing intellectual defense of Dhamma orthodoxy.",
    desc: "Points of Controversy — 217 logical debates compiled by Elder Moggaliputta Tissa at the Third Buddhist Council defending Theravada orthodoxy against dissenting views."
  },
  "Yamaka": {
    image: "https://images.unsplash.com/photo-1501854140801-50d01698950b?auto=format&fit=crop&w=600&q=80",
    caption: "Twin mountain peaks mirrored in stillness, representing reciprocal pairs of dialectical questions.",
    desc: "Book of Pairs — ten chapters of refined dialectical logic applying paired affirmative and negative questions to eliminate conceptual confusion regarding mental phenomena."
  },
  "Patthana": {
    image: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=600&q=80",
    caption: "Vast celestial web of stars symbolizing the 24 universal causal relations that uphold reality.",
    desc: "Book of Causal Conditions — the Great Book (Mahāpakaraṇa) of the Abhidhamma, exhaustively expounding the 24 universal causal relations (paccaya) governing all conditioned phenomena."
  },
  "The Lotus Sutra": {
    image: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=600&q=80",
    caption: "Serene blooming lotus flower symbolizing purity, spiritual illumination, and universal Buddhahood.",
    desc: "The Saddharma Puṇḍarīka Sūtra (The Lotus of the True Dharma), revered throughout East Asia as the supreme proclamation of universal Buddhahood, Skillful Means (Upāya), and the eternal life of the Buddha. Translated by H. Kern (Sacred Books of the East)."
  },
  "The Heart Sutra": {
    image: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=600&q=80",
    caption: "Tranquil waters reflecting emptiness and form as inseparable aspects of ultimate reality.",
    desc: "The Prajñāpāramitā Hṛdaya (Heart of the Perfection of Wisdom), delivering the quintessential teaching: 'Form is emptiness, emptiness is form.' Translated by F. Max Müller (Sacred Books of the East)."
  },
  "Lalitavistara Sutra": {
    image: "https://images.unsplash.com/photo-1604881991720-f91add269bed?auto=format&fit=crop&w=600&q=80",
    caption: "A serene carved stone statue of Gautama Buddha in meditation, evoking the Sanskrit biography of his awakening.",
    desc: "Classical Sanskrit Mahayana biography of Gautama Buddha (S. Lefmann edition, Halle 1902) in Devanagari script, recounting his descent from Tuṣita heaven through his Great Awakening and first turning of the Dharma wheel."
  }
};

function buildPaliBook(doc: any): ScriptureBook {
  const docId = String(doc.id || doc.docId || doc.name);
  const cleanId = docId.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const key = `buddhism_pali_${cleanId}`;

  const title = doc.book_title || doc.title || doc.name || docId;
  const originalTitle = doc.pali_title || doc.title_pali || "पाळि सुत्त";
  const chapterCount = Number(doc.chapterCount || doc.chapter_count) || 1;
  const group = doc.group || (Number(doc.order) < 9 ? "Sutta Pitaka" : "Khuddaka Nikaya");
  const order = Number(doc.order) || 99;

  // Extract division labels from chapterTitles array
  let divisionLabels: string[] | undefined = undefined;
  if (Array.isArray(doc.chapterTitles) && doc.chapterTitles.length > 0) {
    divisionLabels = doc.chapterTitles.map((t: any) => {
      if (typeof t === "string") return t;
      return t.title || t.name || t.chapter_title || JSON.stringify(t);
    });
  }

  // Fallback division labels if not present in doc
  if (!divisionLabels || divisionLabels.length === 0) {
    divisionLabels = Array.from({ length: chapterCount }, (_, i) => `Chapter ${i + 1}`);
  }

  // Create 2 featured portions from the first two chapter labels
  const featuredPortions = divisionLabels.slice(0, 2).map((label, idx) => ({
    name: label,
    reference: String(idx + 1),
    topicMessage: `Discourse portion ${idx + 1} from ${title}.`
  }));

  const meta = BUDDHISM_BOOK_METADATA[title] ||
    BUDDHISM_BOOK_METADATA[docId] || {
      image: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80",
      caption: "Sacred Buddhist iconography and meditation groves reflecting the teachings of the Pali Canon.",
      desc: doc.description || `${group} discourse collection from the Pali Canon comprising ${chapterCount} chapters.`
    };

  return {
    key,
    docId,
    title,
    originalTitle,
    religion: "buddhism" as ReligionType,
    description: meta.desc,
    divisionsName: group === "Sutta Pitaka" ? "Discourse" : (group === "Abhidhamma Pitaka" ? "Book" : "Chapter"),
    divisionsCount: chapterCount,
    chapterCount,
    group,
    order,
    divisionLabels,
    paliSource: {
      basePath: ["Holy Scripture Books", "Buddhism", "Pali Canon"],
      docId
    },
    featuredPortions,
    imageUrl: meta.image,
    imageCaption: meta.caption,
    credit: doc.credit || "SuttaCentral (Pali Text Society)",
    license: doc.license || "CC0 1.0 (public domain dedication)"
  };
}

function buildMahayanaBook(doc: any): ScriptureBook {
  const docId = String(doc.id || doc.docId || doc.name);
  const cleanId = docId.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const key = `buddhism_mahayana_${cleanId}`;

  const title = doc.book_title || doc.title || doc.name || docId;
  const originalTitle =
    doc.title_original ||
    doc.sanskrit_title ||
    doc.original_title ||
    doc.title_sanskrit ||
    (docId.includes("Lotus")
      ? "सद्धर्मपुण्डरीक सूत्र"
      : docId.includes("Lalitavistara")
      ? "ललितविस्तर"
      : "प्रज्ञापारमिताहृदय");
  const chapterCount = Number(doc.chapterCount || doc.chapter_count) || 1;
  const group = doc.group || "Mahayana Sutras";
  const order = Number(doc.order) || 99;

  // Extract division labels from chapterTitles array
  let divisionLabels: string[] | undefined = undefined;
  if (Array.isArray(doc.chapterTitles) && doc.chapterTitles.length > 0) {
    divisionLabels = doc.chapterTitles.map((t: any) => {
      if (typeof t === "string") return t;
      return t.title || t.name || t.chapter_title || JSON.stringify(t);
    });
  }

  // Fallback division labels if not present in doc
  if (!divisionLabels || divisionLabels.length === 0) {
    divisionLabels = Array.from({ length: chapterCount }, (_, i) => `Chapter ${i + 1}`);
  }

  // Create 2 featured portions from the first two chapter labels
  const featuredPortions = divisionLabels.slice(0, 2).map((label, idx) => ({
    name: label,
    reference: String(idx + 1),
    topicMessage: `Chapter ${idx + 1} from ${title}.`
  }));

  const meta = BUDDHISM_BOOK_METADATA[title] ||
    BUDDHISM_BOOK_METADATA[docId] || {
      image: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=600&q=80",
      caption: "Sacred Mahayana Buddhist iconography and lotus motifs.",
      desc: doc.description || `Sacred Mahayana Sutra comprising ${chapterCount} chapters.`
    };

  return {
    key,
    docId,
    title,
    originalTitle,
    religion: "buddhism" as ReligionType,
    description: meta.desc,
    divisionsName: "Chapter",
    divisionsCount: chapterCount,
    chapterCount,
    group,
    order,
    language: doc.language || "English",
    sourceVersion: doc.sourceVersion || doc.source,
    sourceUrl: doc.sourceUrl || doc.source_url,
    text_quality: doc.text_quality,
    divisionLabels,
    mahayanaSource: {
      basePath: ["Holy Scripture Books", "Buddhism", "Mahayana Sutras"],
      docId
    },
    featuredPortions,
    imageUrl: meta.image,
    imageCaption: meta.caption,
    credit: doc.credit || doc.attribution || (doc.translator ? `Translated by ${doc.translator}` : "Sacred Books of the East"),
    license: doc.license || "Public domain"
  };
}

export async function loadBuddhismRegistry(): Promise<ScriptureBook[]> {
  try {
    const [rawPali, rawMahayana] = await Promise.all([
      fetchPaliBooks().catch(err => {
        console.warn("[Buddhism Registry] Failed to load Pali Canon books:", err);
        return [];
      }),
      fetchMahayanaBooks().catch(err => {
        console.warn("[Buddhism Registry] Failed to load Mahayana Sutras books:", err);
        return [];
      })
    ]);

    const mappedPali = rawPali.map(buildPaliBook);
    const mappedMahayana = rawMahayana.map(buildMahayanaBook);
    const combined = [...mappedPali, ...mappedMahayana];

    // Sort by order ascending, then by name
    combined.sort((a, b) => {
      const aOrd = a.order ?? 99;
      const bOrd = b.order ?? 99;
      if (aOrd !== bOrd) return aOrd - bOrd;
      return a.title.localeCompare(b.title);
    });

    BUDDHISM_BOOKS.length = 0;
    BUDDHISM_BOOKS.push(...combined);

    if (onBuddhismRegistryUpdatedListener) {
      onBuddhismRegistryUpdatedListener(BUDDHISM_BOOKS);
    }

    return BUDDHISM_BOOKS;
  } catch (err) {
    console.warn("[Buddhism Registry] Failed to load Buddhism books from Firestore:", err);
    return BUDDHISM_BOOKS;
  }
}
