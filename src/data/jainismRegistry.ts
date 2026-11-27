/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ScriptureBook, ReligionType } from "../types";
import { fetchJainismBooks } from "../firebase";

export const JAINISM_GROUPS = [
  "Svetambara Agamas",
  "Jain Narrative and Poetry",
  "Jain Philosophy",
  "Pan-Jain Texts"
] as const;

export type JainismGroup = (typeof JAINISM_GROUPS)[number];

export interface JainismCatalogEntry {
  id: string;
  slug: string;
  title: string; // exact Firestore document id
  group: JainismGroup;
  order: number;
  language: string;
  chapterCount: number;
  tradition: "Jainism";
  hasCommentary: boolean;
}

export function deriveJainismSlug(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function deriveJainismKey(title: string): string {
  const cleanId = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `jainism_${cleanId}`;
}

export const JAINISM_CATALOG: JainismCatalogEntry[] = [
  // 1. Svetambara Agamas
  {
    id: deriveJainismSlug("Acaranga Sutra"),
    slug: deriveJainismSlug("Acaranga Sutra"),
    title: "Acaranga Sutra",
    group: "Svetambara Agamas",
    order: 1,
    language: "English",
    chapterCount: 24,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Sutrakritanga Sutra"),
    slug: deriveJainismSlug("Sutrakritanga Sutra"),
    title: "Sutrakritanga Sutra",
    group: "Svetambara Agamas",
    order: 2,
    language: "English",
    chapterCount: 23,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Uttaradhyayana Sutra"),
    slug: deriveJainismSlug("Uttaradhyayana Sutra"),
    title: "Uttaradhyayana Sutra",
    group: "Svetambara Agamas",
    order: 3,
    language: "English",
    chapterCount: 36,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Kalpa Sutra"),
    slug: deriveJainismSlug("Kalpa Sutra"),
    title: "Kalpa Sutra",
    group: "Svetambara Agamas",
    order: 4,
    language: "English",
    chapterCount: 11,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Antagada-dasao (Antakriddasha)"),
    slug: deriveJainismSlug("Antagada-dasao (Antakriddasha)"),
    title: "Antagada-dasao (Antakriddasha)",
    group: "Svetambara Agamas",
    order: 5,
    language: "English",
    chapterCount: 8,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Anuttarovavaiya-dasao (Anuttaraupapatikadasha)"),
    slug: deriveJainismSlug("Anuttarovavaiya-dasao (Anuttaraupapatikadasha)"),
    title: "Anuttarovavaiya-dasao (Anuttaraupapatikadasha)",
    group: "Svetambara Agamas",
    order: 6,
    language: "English",
    chapterCount: 3,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Uvasagadasao (Upasakadasha, English translation)"),
    slug: deriveJainismSlug("Uvasagadasao (Upasakadasha, English translation)"),
    title: "Uvasagadasao (Upasakadasha, English translation)",
    group: "Svetambara Agamas",
    order: 7,
    language: "English",
    chapterCount: 13,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Acaranga Sutra (Prakrit, Book 1)"),
    slug: deriveJainismSlug("Acaranga Sutra (Prakrit, Book 1)"),
    title: "Acaranga Sutra (Prakrit, Book 1)",
    group: "Svetambara Agamas",
    order: 11,
    language: "Prakrit",
    chapterCount: 8,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Sutrakritanga Sutra (Prakrit, Book 1)"),
    slug: deriveJainismSlug("Sutrakritanga Sutra (Prakrit, Book 1)"),
    title: "Sutrakritanga Sutra (Prakrit, Book 1)",
    group: "Svetambara Agamas",
    order: 12,
    language: "Prakrit",
    chapterCount: 16,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Uttaradhyayana Sutra (Prakrit)"),
    slug: deriveJainismSlug("Uttaradhyayana Sutra (Prakrit)"),
    title: "Uttaradhyayana Sutra (Prakrit)",
    group: "Svetambara Agamas",
    order: 13,
    language: "Prakrit",
    chapterCount: 36,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Dashavaikalika Sutra (Prakrit)"),
    slug: deriveJainismSlug("Dashavaikalika Sutra (Prakrit)"),
    title: "Dashavaikalika Sutra (Prakrit)",
    group: "Svetambara Agamas",
    order: 14,
    language: "Prakrit",
    chapterCount: 12,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Isibhasiyaim (Rishibhashita, Prakrit)"),
    slug: deriveJainismSlug("Isibhasiyaim (Rishibhashita, Prakrit)"),
    title: "Isibhasiyaim (Rishibhashita, Prakrit)",
    group: "Svetambara Agamas",
    order: 15,
    language: "Prakrit",
    chapterCount: 45,
    tradition: "Jainism",
    hasCommentary: false
  },

  // 2. Jain Narrative and Poetry
  {
    id: deriveJainismSlug("Dhuttakkhana (Dhurtakhyana)"),
    slug: deriveJainismSlug("Dhuttakkhana (Dhurtakhyana)"),
    title: "Dhuttakkhana (Dhurtakhyana)",
    group: "Jain Narrative and Poetry",
    order: 1,
    language: "Prakrit",
    chapterCount: 5,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Paumacariu (Padmacarita)"),
    slug: deriveJainismSlug("Paumacariu (Padmacarita)"),
    title: "Paumacariu (Padmacarita)",
    group: "Jain Narrative and Poetry",
    order: 2,
    language: "Apabhramsa",
    chapterCount: 90,
    tradition: "Jainism",
    hasCommentary: false
  },

  // 3. Jain Philosophy
  {
    id: deriveJainismSlug("Shastravartasamuccaya"),
    slug: deriveJainismSlug("Shastravartasamuccaya"),
    title: "Shastravartasamuccaya",
    group: "Jain Philosophy",
    order: 1,
    language: "Sanskrit",
    chapterCount: 11,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Aptamimamsa"),
    slug: deriveJainismSlug("Aptamimamsa"),
    title: "Aptamimamsa",
    group: "Jain Philosophy",
    order: 2,
    language: "Sanskrit",
    chapterCount: 1,
    tradition: "Jainism",
    hasCommentary: false
  },
  {
    id: deriveJainismSlug("Nyayavatara with the Vivriti"),
    slug: deriveJainismSlug("Nyayavatara with the Vivriti"),
    title: "Nyayavatara with the Vivriti",
    group: "Jain Philosophy",
    order: 3,
    language: "Sanskrit",
    chapterCount: 1,
    tradition: "Jainism",
    hasCommentary: true
  },

  // 4. Pan-Jain Texts
  {
    id: deriveJainismSlug("Tattvartha Sutra"),
    slug: deriveJainismSlug("Tattvartha Sutra"),
    title: "Tattvartha Sutra",
    group: "Pan-Jain Texts",
    order: 1,
    language: "English with Sarvarthasiddhi commentary",
    chapterCount: 10,
    tradition: "Jainism",
    hasCommentary: true
  }
];

const JAINISM_BOOK_METADATA: Record<string, { image: string; caption: string; desc: string; originalTitle?: string }> = {
  "Acaranga Sutra": {
    image: "https://images.unsplash.com/photo-1604881991720-f91add269bed?auto=format&fit=crop&w=600&q=80",
    caption: "Ancient stone carving of a tranquil Tirthankara in meditation, symbolizing absolute non-violence (Ahimsa) and ascetic conduct.",
    desc: "The first Anga of the Svetambara Agama canon, expounding Lord Mahavira's foundational teachings on non-injury to all living beings, monastic discipline, and the conquest of worldly bondage.",
    originalTitle: "आचारांग सूत्र"
  },
  "Sutrakritanga Sutra": {
    image: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=600&q=80",
    caption: "Still contemplative sanctuary reflecting philosophical discernment and unwavering ethical resolve.",
    desc: "The second Anga of the Svetambara canon, examining rival philosophical schools, karma, right conduct, and the path of spiritual liberation.",
    originalTitle: "सूत्रकृतांग सूत्र"
  },
  "Uttaradhyayana Sutra": {
    image: "https://images.unsplash.com/photo-1501854140801-50d01698950b?auto=format&fit=crop&w=600&q=80",
    caption: "Pure mountain valleys representing Lord Mahavira's final thirty-six discourses before Nirvana.",
    desc: "One of the four Mulasutras of the Svetambara canon, traditionally recited as Lord Mahavira's final teachings on humility, karma, ascetic virtues, and liberation across 36 lectures.",
    originalTitle: "उत्तराध्ययन सूत्र"
  },
  "Kalpa Sutra": {
    image: "https://images.unsplash.com/photo-1545665277-5937489579f2?auto=format&fit=crop&w=600&q=80",
    caption: "Sacred manuscript tradition illuminating the lives of Mahavira, Parshvanatha, Neminatha, and Rishabhanatha.",
    desc: "Revered text of the Chedasutra corpus reciting the biographies of the Tirthankaras, the lineage of elders (Sthaviravali), and rules for the monastic rainy season retreat (Paryushana).",
    originalTitle: "कल्प सूत्र"
  },
  "Antagada-dasao (Antakriddasha)": {
    image: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80",
    caption: "Contemplative shrine evoking the triumphant final liberation of steadfast Jain ascetics.",
    desc: "The eighth Anga of the Svetambara Agamas recounting the spiritual austerity and liberation of noble monks and nuns who brought all rebirth to an end.",
    originalTitle: "अंतगडदसाओ"
  },
  "Anuttarovavaiya-dasao (Anuttaraupapatikadasha)": {
    image: "https://images.unsplash.com/photo-1534447677768-be436bb09401?auto=format&fit=crop&w=600&q=80",
    caption: "Starlit heavens symbolizing the highest celestial realms and ultimate liberation of austere sages.",
    desc: "The ninth Anga of the Svetambara Agamas detailing the lives and supreme penances of practitioners destined for the highest Anuttara heavens or final liberation.",
    originalTitle: "अनुत्तरोववाइयदसाओ"
  },
  "Uvasagadasao (Upasakadasha, English translation)": {
    image: "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?auto=format&fit=crop&w=600&q=80",
    caption: "Serene woodland path illustrating the twelve vows and ethical steadfastness of Jain lay followers.",
    desc: "The seventh Anga of the Svetambara canon, setting forth the twelve vows of a Jain lay follower (Upasaka) through illustrative narratives of devotion and perseverance.",
    originalTitle: "उवासगदसाओ"
  },
  "Acaranga Sutra (Prakrit, Book 1)": {
    image: "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=600&q=80",
    caption: "Ardhamagadhi Prakrit manuscript preserving the earliest canonical wording of the Acaranga Sutra.",
    desc: "Original Ardhamagadhi Prakrit root text of Book 1 of the Acaranga Sutra, the foundational canonical code of Jain monastic non-violence and discipline.",
    originalTitle: "आयारंग सुत्त (प्राकृत)"
  },
  "Sutrakritanga Sutra (Prakrit, Book 1)": {
    image: "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=600&q=80",
    caption: "Classical Prakrit root text of the second Anga examining philosophical doctrines and karma.",
    desc: "Original Ardhamagadhi Prakrit root text of Book 1 of the Sutrakritanga Sutra (Suyagadamga).",
    originalTitle: "सूयगडंग सुत्त (प्राकृत)"
  },
  "Uttaradhyayana Sutra (Prakrit)": {
    image: "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=600&q=80",
    caption: "Original Prakrit verses of the thirty-six lectures of the Uttaradhyayana Mulasutra.",
    desc: "Original Ardhamagadhi Prakrit root text of all 36 adhyayanas of the Uttaradhyayana Sutra.",
    originalTitle: "उत्तराध्ययन सुत्त (प्राकृत)"
  },
  "Dashavaikalika Sutra (Prakrit)": {
    image: "https://images.unsplash.com/photo-1519817650390-64a93db51149?auto=format&fit=crop&w=600&q=80",
    caption: "Golden twilight stillness reflecting the concise Prakrit monastic handbook composed by Arya Sayyambhava.",
    desc: "One of the essential Mulasutras of the Svetambara canon in original Prakrit, summarizing pure monastic conduct, mindful speech, alms-gathering, and compassion.",
    originalTitle: "दसवेयालिय सुत्त (प्राकृत)"
  },
  "Isibhasiyaim (Rishibhashita, Prakrit)": {
    image: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=600&q=80",
    caption: "Ancient contemplative ridge recalling the forty-five discourses of enlightened sages and rishis.",
    desc: "Sayings of the Sages — an archaic 45-chapter Prakrit anthology preserving ethical and philosophical utterances attributed to revered ancient seers.",
    originalTitle: "इसिभासियाइं (प्राकृत)"
  },
  "Dhuttakkhana (Dhurtakhyana)": {
    image: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=600&q=80",
    caption: "Classical Prakrit narrative satire composed by Acharya Haribhadra Suri across five akhyanas.",
    desc: "The Tale of the Rogues — Haribhadra Suri's celebrated 5-chapter Prakrit satirical narrative playfully examining credulity and reasoned inquiry.",
    originalTitle: "धुत्तक्खाण"
  },
  "Paumacariu (Padmacarita)": {
    image: "https://images.unsplash.com/photo-1501854140801-50d01698950b?auto=format&fit=crop&w=600&q=80",
    caption: "Majestic epic horizon evoking Svayambhudeva's Apabhramsa Jain Ramayana across ninety chapters.",
    desc: "Svayambhudeva's monumental Apabhramsa epic poem across 90 sandhis recounting the Jain Rama narrative steeped in non-violence, karma, and renunciation.",
    originalTitle: "पउमचरिउ"
  },
  "Shastravartasamuccaya": {
    image: "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=600&q=80",
    caption: "Classical Sanskrit treatise by Acharya Haribhadra Suri comparing Indian philosophical systems.",
    desc: "Compendium of Doctrinal Expositions by Acharya Haribhadra Suri across 11 stabakas surveying diverse philosophical schools with characteristic Jain intellectual openness.",
    originalTitle: "शास्त्रवार्तासमुच्चय"
  },
  "Aptamimamsa": {
    image: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=600&q=80",
    caption: "Balanced stones symbolizing Syadvada (seven-fold predication) and Anekantavada logic.",
    desc: "Examination of the Authoritative Teacher by Digambara Acharya Samantabhadra, the celebrated Sanskrit classic establishing Anekantavada and omniscience through rigorous logic.",
    originalTitle: "आप्तमीमांसा"
  },
  "Nyayavatara with the Vivriti": {
    image: "https://images.unsplash.com/photo-1545665277-5937489579f2?auto=format&fit=crop&w=600&q=80",
    caption: "Illuminated philosophical manuscript of Siddhasena Divakara's foundational treatise on Jain logic.",
    desc: "Introduction to Logic by Siddhasena Divakara with Siddharshi Gani's Sanskrit Vivriti commentary, laying the foundations of Jain epistemology (Pramana) and many-sided reasoning.",
    originalTitle: "न्यायावतार विवृति सहित"
  },
  "Tattvartha Sutra": {
    image: "https://images.unsplash.com/photo-1501854140801-50d01698950b?auto=format&fit=crop&w=600&q=80",
    caption: "Pure mountain valleys symbolizing the universal Jain 'Book of Reality' and Pancha-Mahavrata.",
    desc: "Acharya Umasvati's foundational Pan-Jain 'Book of Reality' across 10 chapters, accompanied by Acharya Pujyapada's classic Sarvarthasiddhi commentary.",
    originalTitle: "तत्त्वार्थसूत्र"
  }
};

function buildCatalogBook(entry: JainismCatalogEntry): ScriptureBook {
  const meta = JAINISM_BOOK_METADATA[entry.title] || {
    image: "https://images.unsplash.com/photo-1604881991720-f91add269bed?auto=format&fit=crop&w=600&q=80",
    caption: "Sacred Jain manuscript and contemplative heritage.",
    desc: `${entry.group} text (${entry.language}) comprising ${entry.chapterCount} ${entry.chapterCount === 1 ? "chapter" : "chapters"}.`
  };

  return {
    key: deriveJainismKey(entry.title),
    id: entry.id,
    slug: entry.slug,
    docId: entry.title,
    title: entry.title,
    originalTitle: meta.originalTitle || `${entry.language} Text`,
    religion: "jainism" as ReligionType,
    tradition: entry.tradition,
    group: entry.group,
    order: entry.order,
    language: entry.language,
    chapterCount: entry.chapterCount,
    divisionsName: "Chapter",
    divisionsCount: entry.chapterCount,
    hasCommentary: entry.hasCommentary,
    description: meta.desc,
    jainSource: {
      basePath: ["Holy Scripture Books", "Jainism", entry.group],
      group: entry.group,
      docId: entry.title
    },
    featuredPortions: [
      {
        name: "Chapter 1",
        reference: "1",
        topicMessage: `Begin reading ${entry.title} (${entry.group}).`
      }
    ],
    imageUrl: meta.image,
    imageCaption: meta.caption
  };
}

export const JAINISM_BOOKS: ScriptureBook[] = JAINISM_CATALOG.map(buildCatalogBook);

let onJainismRegistryUpdatedListener: ((books: ScriptureBook[]) => void) | null = null;

export function registerJainismRegistryListener(cb: (books: ScriptureBook[]) => void) {
  onJainismRegistryUpdatedListener = cb;
}

export function normalizeJainismString(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Checks whether a Jainism book matches a query string or candidate object using:
 * - Exact docId, id, slug, key, or title (preserving spaces & parentheses)
 * - Parenthesized title components (e.g. "Antagada-dasao (Antakriddasha)", "Paumacariu (Padmacarita)")
 * - Normalized slugs
 */
export function isJainismMatch(
  book: ScriptureBook,
  candidate: { key?: string; id?: string; slug?: string; docId?: string; title?: string; canonicalBook?: string } | string
): boolean {
  const query =
    typeof candidate === "string"
      ? candidate
      : candidate.docId || candidate.title || candidate.id || candidate.slug || candidate.key || candidate.canonicalBook || "";
  if (!query) return false;

  const targetDocId = book.docId || book.title;
  if (
    query === targetDocId ||
    query === book.key ||
    query === book.id ||
    query === book.slug ||
    query === book.title
  ) {
    return true;
  }

  const normQuery = normalizeJainismString(query);
  const normKey = normalizeJainismString(book.key);
  const normId = book.id ? normalizeJainismString(book.id) : "";
  const normDocId = normalizeJainismString(targetDocId);
  const normTitle = normalizeJainismString(book.title);

  if (
    normQuery === normKey ||
    (normId && normQuery === normId) ||
    normQuery === normDocId ||
    normQuery === normTitle
  ) {
    return true;
  }

  // Handle parenthesized title: e.g. "Paumacariu (Padmacarita)" or "Acaranga Sutra (Prakrit, Book 1)"
  const parenMatch = book.title.match(/^(.*?)\s*\((.*?)\)$/);
  if (parenMatch) {
    const mainTitle = parenMatch[1].trim();
    const subTitle = parenMatch[2].trim();

    const normMain = normalizeJainismString(mainTitle);
    const normSub = normalizeJainismString(subTitle);

    if (normQuery === normMain || normQuery === normSub) {
      return true;
    }
    const subParts = subTitle
      .split(",")
      .map(s => normalizeJainismString(s.trim()))
      .filter(Boolean);
    if (subParts.includes(normQuery)) {
      return true;
    }
  }

  return false;
}

export function findJainismBook(query: string): ScriptureBook | undefined {
  return JAINISM_BOOKS.find(b => isJainismMatch(b, query));
}

const GROUP_PRIORITY: Record<string, number> = {
  "Svetambara Agamas": 1,
  "Jain Narrative and Poetry": 2,
  "Jain Philosophy": 3,
  "Pan-Jain Texts": 4
};

function mergeFirestoreDocMetadata(base: ScriptureBook, doc: any): ScriptureBook {
  let divisionLabels = base.divisionLabels;
  if (Array.isArray(doc.chapterTitles) && doc.chapterTitles.length > 0) {
    divisionLabels = doc.chapterTitles.map((t: any) =>
      typeof t === "string" ? t : (t.title || t.name || t.chapter_title || JSON.stringify(t))
    );
  }

  return {
    ...base,
    docId: doc.id || doc.docId || base.docId,
    divisionLabels,
    credit: doc.credit || doc.attribution || base.credit,
    license: doc.license || base.license,
    agama_class: doc.agama_class || base.agama_class,
    text_quality: doc.text_quality || base.text_quality,
    notes: doc.notes || base.notes,
    sourceVersion: doc.sourceVersion || doc.source || base.sourceVersion,
    sourceUrl: doc.sourceUrl || doc.source_url || base.sourceUrl
  };
}

export async function loadJainismRegistry(): Promise<ScriptureBook[]> {
  try {
    const rawBooks = await fetchJainismBooks();
    const baseBooks = JAINISM_CATALOG.map(buildCatalogBook);

    const enriched = baseBooks.map(baseBook => {
      const matched = rawBooks.find(
        doc =>
          doc.id === baseBook.title ||
          doc.docId === baseBook.title ||
          doc.title === baseBook.title ||
          isJainismMatch(baseBook, doc.id || doc.title || "")
      );
      return matched ? mergeFirestoreDocMetadata(baseBook, matched) : baseBook;
    });

    enriched.sort((a, b) => {
      const aGrp = GROUP_PRIORITY[a.group || ""] ?? 99;
      const bGrp = GROUP_PRIORITY[b.group || ""] ?? 99;
      if (aGrp !== bGrp) return aGrp - bGrp;

      const aOrd = a.order ?? 99;
      const bOrd = b.order ?? 99;
      if (aOrd !== bOrd) return aOrd - bOrd;
      return a.title.localeCompare(b.title);
    });

    JAINISM_BOOKS.length = 0;
    JAINISM_BOOKS.push(...enriched);

    if (onJainismRegistryUpdatedListener) {
      onJainismRegistryUpdatedListener(JAINISM_BOOKS);
    }

    return JAINISM_BOOKS;
  } catch (err) {
    console.warn("[Jainism Registry] Failed to enrich Jainism books from Firestore:", err);
    return JAINISM_BOOKS;
  }
}

export const JAINISM_PARALLEL_EDITIONS: Record<string, { targetTitle: string; label: string }> = {
  "Acaranga Sutra": {
    targetTitle: "Acaranga Sutra (Prakrit, Book 1)",
    label: "Read in Prakrit"
  },
  "Acaranga Sutra (Prakrit, Book 1)": {
    targetTitle: "Acaranga Sutra",
    label: "Read in English"
  },
  "Sutrakritanga Sutra": {
    targetTitle: "Sutrakritanga Sutra (Prakrit, Book 1)",
    label: "Read in Prakrit"
  },
  "Sutrakritanga Sutra (Prakrit, Book 1)": {
    targetTitle: "Sutrakritanga Sutra",
    label: "Read in English"
  },
  "Uttaradhyayana Sutra": {
    targetTitle: "Uttaradhyayana Sutra (Prakrit)",
    label: "Read in Prakrit"
  },
  "Uttaradhyayana Sutra (Prakrit)": {
    targetTitle: "Uttaradhyayana Sutra",
    label: "Read in English"
  }
};

export function getJainismParallelBook(titleOrDocId?: string): { targetTitle: string; label: string } | null {
  if (!titleOrDocId) return null;
  if (JAINISM_PARALLEL_EDITIONS[titleOrDocId]) {
    return JAINISM_PARALLEL_EDITIONS[titleOrDocId];
  }
  const norm = normalizeJainismString(titleOrDocId);
  for (const [key, val] of Object.entries(JAINISM_PARALLEL_EDITIONS)) {
    if (normalizeJainismString(key) === norm) {
      return val;
    }
  }
  return null;
}

