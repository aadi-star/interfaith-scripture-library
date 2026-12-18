/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ScriptureBook, ReligionType } from "../types";
import { fetchJainBooks } from "../firebase";

export const JAINISM_GROUPS = [
  "Svetambara Agamas",
  "Jain Narrative and Poetry",
  "Jain Philosophy",
  "Pan-Jain Texts",
  "Digambara Later Works",
  "About Jainism",
  "Jain Inscriptions"
] as const;

export type JainismGroup = (typeof JAINISM_GROUPS)[number];
export type JainismLang = "English" | "Prakrit" | "Sanskrit";

export interface JainismCatalogEntry {
  id: string;
  slug: string;
  title: string; // exact Firestore document id
  group: JainismGroup;
  order: number;
  lang: JainismLang;
  chapterCount: number;
  tradition: "Jainism";
  hasCommentary: boolean;
  hasQuestions: boolean;
  optional: boolean;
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

function makeCatalogEntry(
  group: JainismGroup,
  title: string,
  order: number,
  lang: JainismLang,
  chapterCount: number,
  flags?: { hasCommentary?: boolean; hasQuestions?: boolean; optional?: boolean }
): JainismCatalogEntry {
  const slug = deriveJainismSlug(title);
  return {
    id: slug,
    slug,
    title,
    group,
    order,
    lang,
    chapterCount,
    tradition: "Jainism",
    hasCommentary: Boolean(flags?.hasCommentary),
    hasQuestions: Boolean(flags?.hasQuestions),
    optional: Boolean(flags?.optional)
  };
}

export const JAINISM_CATALOG: JainismCatalogEntry[] = [
  // 1. Svetambara Agamas
  makeCatalogEntry("Svetambara Agamas", "Acaranga Sutra", 1, "English", 24),
  makeCatalogEntry("Svetambara Agamas", "Sutrakritanga Sutra", 2, "English", 23),
  makeCatalogEntry("Svetambara Agamas", "Uttaradhyayana Sutra", 3, "English", 36),
  makeCatalogEntry("Svetambara Agamas", "Kalpa Sutra", 4, "English", 11),
  makeCatalogEntry("Svetambara Agamas", "Antagada-dasao (Antakriddasha)", 5, "English", 8),
  makeCatalogEntry("Svetambara Agamas", "Anuttarovavaiya-dasao (Anuttaraupapatikadasha)", 6, "English", 3),
  makeCatalogEntry("Svetambara Agamas", "Uvasagadasao (Upasakadasha, English translation)", 7, "English", 13),
  makeCatalogEntry("Svetambara Agamas", "Kalpa Sutra and Nava Tatva (Stevenson)", 8, "English", 12),
  makeCatalogEntry("Svetambara Agamas", "Acaranga Sutra (Prakrit, Book 1)", 11, "Prakrit", 8),
  makeCatalogEntry("Svetambara Agamas", "Sutrakritanga Sutra (Prakrit, Book 1)", 12, "Prakrit", 16),
  makeCatalogEntry("Svetambara Agamas", "Uttaradhyayana Sutra (Prakrit)", 13, "Prakrit", 36),
  makeCatalogEntry("Svetambara Agamas", "Dashavaikalika Sutra (Prakrit)", 14, "Prakrit", 12),
  makeCatalogEntry("Svetambara Agamas", "Isibhasiyaim (Rishibhashita, Prakrit)", 15, "Prakrit", 45),

  // 2. Jain Narrative and Poetry
  makeCatalogEntry("Jain Narrative and Poetry", "Dhuttakkhana (Dhurtakhyana)", 1, "Prakrit", 5),
  makeCatalogEntry("Jain Narrative and Poetry", "Paumacariu (Padmacarita)", 2, "Prakrit", 90),
  makeCatalogEntry("Jain Narrative and Poetry", "Kathakosa (Treasury of Stories)", 3, "English", 14),
  makeCatalogEntry("Jain Narrative and Poetry", "Life and Stories of Parshvanatha (Bhavadevasuri)", 4, "English", 10),

  // 3. Jain Philosophy
  makeCatalogEntry("Jain Philosophy", "Shastravartasamuccaya", 1, "Sanskrit", 11),
  makeCatalogEntry("Jain Philosophy", "Aptamimamsa", 2, "Sanskrit", 1),
  makeCatalogEntry("Jain Philosophy", "Nyayavatara with the Vivriti", 3, "Sanskrit", 1, { hasCommentary: true }),
  makeCatalogEntry("Jain Philosophy", "Chicago Prashnottar (Questions and Answers on Jainism)", 4, "English", 5, { hasQuestions: true }),

  // 4. Pan-Jain Texts
  makeCatalogEntry("Pan-Jain Texts", "Tattvartha Sutra", 1, "English", 10, { hasCommentary: true }),

  // 5. Digambara Later Works
  makeCatalogEntry("Digambara Later Works", "Atmanushasana", 3, "English", 1, { hasCommentary: true }),
  makeCatalogEntry("Digambara Later Works", "The Householder's Dharma (Ratnakaranda Shravakachara)", 4, "English", 8),

  // 6. About Jainism
  makeCatalogEntry("About Jainism", "Outlines of Jainism", 1, "English", 15),
  makeCatalogEntry("About Jainism", "The Heart of Jainism", 2, "English", 19, { optional: true }),

  // 7. Jain Inscriptions
  makeCatalogEntry("Jain Inscriptions", "Inscriptions at Sravana Belgola", 1, "English", 5, { optional: true })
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
  "Kalpa Sutra and Nava Tatva (Stevenson)": {
    image: "https://images.unsplash.com/photo-1545665277-5937489579f2?auto=format&fit=crop&w=600&q=80",
    caption: "Rev. J. Stevenson's pioneering 1848 English translation of the Kalpa Sutra and Nava Tatva.",
    desc: "Pioneering 1848 translation by Rev. J. Stevenson presenting the Kalpa Sutra (lives of the Jinas, Sthiravali, and Samacharis) alongside the Nava Tatva (nine fundamental principles of Jain philosophy).",
    originalTitle: "कल्पसूत्र एवं नवतत्त्व"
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
  "Kathakosa (Treasury of Stories)": {
    image: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=600&q=80",
    caption: "Classical treasury of Jain didactic tales translated by C. H. Tawney with notes by Ernst Leumann.",
    desc: "A rich collection of classical Jain stories illustrating karma, renunciation, compassion, and devotion, translated from Sanskrit manuscripts by C. H. Tawney (1895).",
    originalTitle: "कथाकोश"
  },
  "Life and Stories of Parshvanatha (Bhavadevasuri)": {
    image: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80",
    caption: "Sacred narrative of the twenty-third Tirthankara Parshvanatha edited by Maurice Bloomfield.",
    desc: "Maurice Bloomfield's 1919 English digest of Bhavadevasuri's Sanskrit Parshvanatha-caritra, chronicling the life and inset stories of Lord Parshvanatha across eight sargas.",
    originalTitle: "पार्श्वनाथचरित्र"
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
  "Chicago Prashnottar (Questions and Answers on Jainism)": {
    image: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=600&q=80",
    caption: "Atmananda's 1893 Parliament of Religions questions and answers on Jain philosophy.",
    desc: "Questions and answers on God, the soul, karma, the Jina, and the Jain path written by Shri Atmanandji (Vijayanand Suri) for the 1893 Chicago Parliament of Religions.",
    originalTitle: "शिकागो प्रश्नोत्तर"
  },
  "Tattvartha Sutra": {
    image: "https://images.unsplash.com/photo-1501854140801-50d01698950b?auto=format&fit=crop&w=600&q=80",
    caption: "Pure mountain valleys symbolizing the universal Jain 'Book of Reality' and Pancha-Mahavrata.",
    desc: "Acharya Umasvati's foundational Pan-Jain 'Book of Reality' across 10 chapters, accompanied by Acharya Pujyapada's classic Sarvarthasiddhi commentary.",
    originalTitle: "तत्त्वार्थसूत्र"
  },
  "Atmanushasana": {
    image: "https://images.unsplash.com/photo-1604881991720-f91add269bed?auto=format&fit=crop&w=600&q=80",
    caption: "Acharya Gunabhadra's contemplative Digambara exhortation to the soul with J. L. Jaini's commentary.",
    desc: "270 verses of spiritual counsel and exhortation to the soul composed by Digambara Acharya Gunabhadra, with English translation and commentary by J. L. Jaini (Sacred Books of the Jainas, 1928).",
    originalTitle: "आत्मानुशासन"
  },
  "The Householder's Dharma (Ratnakaranda Shravakachara)": {
    image: "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?auto=format&fit=crop&w=600&q=80",
    caption: "Acharya Samantabhadra's timeless code of ethical conduct for the Jain householder.",
    desc: "Samantabhadra's Ratnakaranda Shravakachara in Champat Rai Jain's 1917 English translation, outlining right faith, right knowledge, and the ethical vows of the Jain lay householder.",
    originalTitle: "रत्नकरण्ड श्रावकाचार"
  },
  "Outlines of Jainism": {
    image: "https://images.unsplash.com/photo-1507692049790-de58290a4334?auto=format&fit=crop&w=600&q=80",
    caption: "J. L. Jaini's classic 1916 exposition of Jain metaphysics, ethics, logic, and ritual.",
    desc: "A concise and authoritative introduction to Jain theology, metaphysics, ethics, and ritual with notes and appendices by J. L. Jaini (1916).",
    originalTitle: "जैन धर्म की रूपरेखा"
  },
  "The Heart of Jainism": {
    image: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80",
    caption: "Mrs. Sinclair Stevenson's 1915 historical and ethnographic study of Svetambara Jainism in Gujarat.",
    desc: "A classic 1915 study by Mrs. Sinclair Stevenson exploring Jain history, the life of Mahavira, philosophy, monastic life, and living traditions in Gujarat.",
    originalTitle: "जैन धर्म का हृदय"
  },
  "Inscriptions at Sravana Belgola": {
    image: "https://images.unsplash.com/photo-1545665277-5937489579f2?auto=format&fit=crop&w=600&q=80",
    caption: "B. Lewis Rice's 1889 epigraphical survey of ancient Jain inscriptions at Shravanabelagola.",
    desc: "B. Lewis Rice's 1889 English preface, historical introduction, and record of the ancient Jain inscriptions of Sravana Belgola and the Ganga and Rashtrakuta lineages.",
    originalTitle: "श्रवणबेलगोल शिलालेख"
  }
};

function buildCatalogBook(entry: JainismCatalogEntry): ScriptureBook {
  const meta = JAINISM_BOOK_METADATA[entry.title] || {
    image: "https://images.unsplash.com/photo-1604881991720-f91add269bed?auto=format&fit=crop&w=600&q=80",
    caption: "Sacred Jain manuscript and contemplative heritage.",
    desc: `${entry.group} text (${entry.lang}) comprising ${entry.chapterCount} ${entry.chapterCount === 1 ? "chapter" : "chapters"}.`
  };

  return {
    key: deriveJainismKey(entry.title),
    id: entry.id,
    slug: entry.slug,
    docId: entry.title,
    title: entry.title,
    originalTitle: meta.originalTitle || `${entry.lang} Text`,
    religion: "jainism" as ReligionType,
    tradition: entry.tradition,
    group: entry.group,
    order: entry.order,
    lang: entry.lang,
    language: entry.lang,
    chapterCount: entry.chapterCount,
    divisionsName: "Chapter",
    divisionsCount: entry.chapterCount,
    hasCommentary: entry.hasCommentary,
    hasQuestions: entry.hasQuestions,
    optional: entry.optional,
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

// Optional books stay hidden until Firestore confirms their document exists.
export const JAINISM_BOOKS: ScriptureBook[] = JAINISM_CATALOG
  .filter(entry => !entry.optional)
  .map(buildCatalogBook);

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
 * - Exact docId, id, slug, key, or title (preserving spaces, commas, apostrophes & parentheses)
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
  const exact = JAINISM_BOOKS.find(
    b => query === (b.docId || b.title) || query === b.title || query === b.key || query === b.id || query === b.slug
  );
  if (exact) return exact;
  return JAINISM_BOOKS.find(b => isJainismMatch(b, query));
}

const GROUP_PRIORITY: Record<string, number> = {
  "Svetambara Agamas": 1,
  "Jain Narrative and Poetry": 2,
  "Jain Philosophy": 3,
  "Pan-Jain Texts": 4,
  "Digambara Later Works": 5,
  "About Jainism": 6,
  "Jain Inscriptions": 7
};

function mergeFirestoreDocMetadata(base: ScriptureBook, doc: any): ScriptureBook {
  let divisionLabels = base.divisionLabels;
  if (Array.isArray(doc.chapterTitles) && doc.chapterTitles.length > 0) {
    divisionLabels = doc.chapterTitles.map((t: any) =>
      typeof t === "string" ? t : (t.title || t.name || t.chapter_title || JSON.stringify(t))
    );
  }

  const liveChapterCount = Number(doc.chapterCount ?? doc.chapter_count ?? base.chapterCount);
  const resolvedCount = Number.isFinite(liveChapterCount) && liveChapterCount > 0 ? liveChapterCount : base.chapterCount;

  const rawOrder = doc.order !== undefined && doc.order !== null && doc.order !== "" ? Number(doc.order) : NaN;
  const resolvedOrder = Number.isFinite(rawOrder) ? rawOrder : base.order;

  return {
    ...base,
    docId: doc.id || doc.docId || base.docId,
    order: resolvedOrder,
    chapterCount: resolvedCount,
    divisionsCount: resolvedCount || base.divisionsCount,
    divisionLabels,
    credit: doc.credit || doc.attribution || base.credit,
    attribution: doc.attribution || base.attribution,
    translator: doc.translator || base.translator,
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
    const rawBooks = await fetchJainBooks();
    const baseBooks = JAINISM_CATALOG.map(buildCatalogBook);

    const exactTitles = new Set(baseBooks.map(b => b.title));
    const enriched: ScriptureBook[] = [];
    for (const baseBook of baseBooks) {
      const matched =
        rawBooks.find(
          doc => doc.id === baseBook.title || doc.docId === baseBook.title || doc.title === baseBook.title
        ) ||
        rawBooks.find(doc => {
          const docKey = doc.id || doc.docId || doc.title || "";
          // Never let a fuzzy/parenthesised match hijack a doc belonging to another catalog entry
          if (exactTitles.has(docKey) && docKey !== baseBook.title) return false;
          return isJainismMatch(baseBook, docKey);
        });
      if (baseBook.optional && !matched) {
        // Hide optional books silently when not present in Firestore
        continue;
      }
      enriched.push(matched ? mergeFirestoreDocMetadata(baseBook, matched) : baseBook);
    }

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
    label: "Read the Prakrit original"
  },
  "Acaranga Sutra (Prakrit, Book 1)": {
    targetTitle: "Acaranga Sutra",
    label: "Read the English translation"
  },
  "Sutrakritanga Sutra": {
    targetTitle: "Sutrakritanga Sutra (Prakrit, Book 1)",
    label: "Read the Prakrit original"
  },
  "Sutrakritanga Sutra (Prakrit, Book 1)": {
    targetTitle: "Sutrakritanga Sutra",
    label: "Read the English translation"
  },
  "Uttaradhyayana Sutra": {
    targetTitle: "Uttaradhyayana Sutra (Prakrit)",
    label: "Read the Prakrit original"
  },
  "Uttaradhyayana Sutra (Prakrit)": {
    targetTitle: "Uttaradhyayana Sutra",
    label: "Read the English translation"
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
