import { collection, getDocs, limit, orderBy, query, startAfter, Firestore } from "firebase/firestore";
import manifest from "./registry_manifest.json";

const ROOT = "Holy Scripture Books";
const PARENT = "Hinduism";

const KEY_TO_SUB: Record<string, string> = {
  dharmashastras: "dharmashastras",
  six_darshans: "six_darshans",
  hindu_sutras: "hindu_sutras",
  agamas: "agamas_tantras",
  agamas_tantras: "agamas_tantras",
};

// registry division number -> book_id (numbers not listed = no data yet => "coming soon")
const DIVISION_TO_BOOK: Record<string, Record<number, string>> = {
  dharmashastras: {
    1: "manusmriti",
    2: "yajnavalkya_smriti",
    3: "narada_smriti",
    4: "parashara_smriti",
    5: "vishnu_smriti",
    6: "brhaspati_smriti",
    7: "katyayana_smriti",
    8: "angirasa_smriti",
    9: "yama_smriti_78",
    10: "laghuyama_smriti_99",
    // Backwards-compatibility aliases for legacy indexes
    13: "yama_smriti_78",
    16: "angirasa_smriti",
    17: "laghuyama_smriti_99"
  },
  six_darshans: {
    1: "nyaya_darshan",
    2: "vaisheshika_darshan",
    3: "samkhya_darshan",
    4: "yoga_darshan",
    5: "mimamsa_darshan",
    6: "vedanta_darshan"
  },
  hindu_sutras: {
    1: "narada_bhakti_sutra",
    2: "shandilya_bhakti_sutra",
    3: "shiva_sutra",
    4: "nitya_sutra",
    5: "parashurama_kalpa_sutra",
    6: "apastamba_shulba_sutra",
    7: "pashupata_sutra",
    8: "shakti_sutra",
    9: "shrividya_ratna_sutra",
    10: "vatulanatha_sutra",
    11: "chanakya_sutra",
    12: "bhrigu_sutra"
  },
  agamas: {
    1: "kubjikamatatantra",
    2: "kiranatantra",
    3: "prapancasara_tantra",
    4: "jnanasankalini_tantra",
    5: "satvata_tantra",
    6: "jnanamrtasara_samhita",
    7: "bhrgu_samhita"
  },
  agamas_tantras: {
    1: "kubjikamatatantra",
    2: "kiranatantra",
    3: "prapancasara_tantra",
    4: "jnanasankalini_tantra",
    5: "satvata_tantra",
    6: "jnanamrtasara_samhita",
    7: "bhrgu_samhita"
  }
};

export const isHinduNewKey = (k: string) => k in KEY_TO_SUB;

export interface HinduVerse {
  number: number;
  text: string;
  transliteration: string;
  reference?: string;
  section?: string;
  commentary?: string;
}

export interface HinduDivision {
  bookKey: string;
  bookId: string;
  docId: string;
  title: string;
  titleDeva: string;
  tradition?: string;
  subdivisionName?: "Chapter" | "Patala";
  subdivisionNamePlural?: "Chapters" | "Patalas";
  chapters: { number: number; title: string; verseCount: number }[];
  chapterNumber: number;
  chapterTitle: string;
  verses: HinduVerse[];
  hasMore: boolean;
  lastVerseNumber?: number;
}

export function isPatalaAgamaBook(bookId?: string, docId?: string, title?: string): boolean {
  const s = `${bookId || ""} ${docId || ""} ${title || ""}`.toLowerCase();
  return (
    s.includes("kiran") || s.includes("किरण") ||
    s.includes("kubjika") || s.includes("कुब्जिका") ||
    s.includes("prapanca") || s.includes("prapancha") || s.includes("प्रपञ्च") || s.includes("प्रपंच") ||
    s.includes("satvata") || s.includes("sātvata") || s.includes("सात्वत")
  );
}

// undefined -> not one of the 4 collections | null -> no data yet | object -> one page of one chapter
// options: { chapter?: number; pageSize?: number; afterVerse?: number; bookId?: string; portion?: string }
export async function loadHinduDivision(
  db: Firestore, bookKey: string, division: number, options?: any
): Promise<HinduDivision | null | undefined> {
  const k = bookKey.toLowerCase();
  if (!isHinduNewKey(k)) return undefined;

  const subKey = KEY_TO_SUB[k];
  const sub = manifest.subcollections.find(s => s.subcollection_key === subKey);
  if (!sub) return null;

  const divNum = Number(division || 1);
  const bookId = options?.bookId || DIVISION_TO_BOOK[k]?.[divNum] || sub.books[divNum - 1]?.book_id;
  let book = sub.books.find(b => b.book_id === bookId);
  if (!book && options?.portion) {
    const p = String(options.portion).toLowerCase();
    book = sub.books.find(b => b.title_en.toLowerCase().includes(p) || b.firestore_doc_id.toLowerCase().includes(p));
  }
  if (!book) return null;

  const chapterNumber = Number(options?.chapter ?? 1);
  const chapter = book.chapters.find(c => c.chapter_number === chapterNumber) ?? book.chapters[0];
  const pageSize = Number(options?.pageSize ?? 100);

  const isPatala = (k === "agamas" || k === "agamas_tantras") && isPatalaAgamaBook(book.book_id, book.firestore_doc_id, book.title_en);

  const candidateColRefs = isPatala ? [
    collection(db, ROOT, PARENT, sub.name, book.firestore_doc_id, "patalas", `patala_${chapter.chapter_number}`, "verses"),
    collection(db, ROOT, PARENT, sub.name, book.firestore_doc_id, "patalas", `patala_${chapter.chapter_number}`, "verses_numbers"),
    collection(db, ROOT, PARENT, sub.name, book.firestore_doc_id, "patalas_numbers", `patala_${chapter.chapter_number}`, "verses"),
    collection(db, ROOT, PARENT, sub.name, book.firestore_doc_id, "chapters", `chapter_${chapter.chapter_number}`, "verses"),
  ] : [
    collection(db, ROOT, PARENT, sub.name, book.firestore_doc_id, "chapters", `chapter_${chapter.chapter_number}`, "verses")
  ];

  let snap: any = null;
  const after = options?.afterVerse;

  for (const ref of candidateColRefs) {
    for (const ordField of ["verse_number", "verses_number", "verses_numbers", "verse_numbers"]) {
      try {
        const q = after != null
          ? query(ref, orderBy(ordField), startAfter(Number(after)), limit(pageSize))
          : query(ref, orderBy(ordField), limit(pageSize));
        const testSnap = await getDocs(q);
        if (testSnap && !testSnap.empty) {
          snap = testSnap;
          break;
        }
      } catch (err) {}
    }
    if (snap && !snap.empty) break;

    try {
      const fallbackSnap = await getDocs(ref);
      if (fallbackSnap && !fallbackSnap.empty) {
        snap = fallbackSnap;
        break;
      }
    } catch (err2) {}
  }

  const docs = snap?.docs || [];

  const verses: HinduVerse[] = docs.map((d: any) => {
    const v = d.data() as any;
    const vNum = Number(v.verse_number ?? v.verses_number ?? v.verses_numbers ?? v.verse_numbers ?? Number(d.id.replace(/[^0-9]/g, "")) ?? 1);
    return {
      number: vNum,
      text: v.text || v.originalText || v.verse || "",
      transliteration: v.itx || v.transliteration || "",
      reference: v.reference || (isPatala ? `Patala ${chapter.chapter_number}, Verse ${vNum}` : (v.verse_number != null ? `${chapter.chapter_number}.${v.verse_number}` : undefined)),
      section: v.section,
      commentary: v.commentary
    };
  });

  return {
    bookKey: k,
    bookId: book.book_id,
    docId: book.firestore_doc_id,
    title: book.title_en,
    titleDeva: book.title_deva,
    tradition: book.tradition ?? undefined,
    subdivisionName: isPatala ? "Patala" : "Chapter",
    subdivisionNamePlural: isPatala ? "Patalas" : "Chapters",
    chapters: book.chapters.map(c => ({
      number: c.chapter_number,
      title: isPatala ? (c.chapter_title.replace(/^Chapter\s+/i, "Patala ")) : c.chapter_title,
      verseCount: c.verse_count
    })),
    chapterNumber: chapter.chapter_number,
    chapterTitle: isPatala ? (chapter.chapter_title.replace(/^Chapter\s+/i, "Patala ")) : chapter.chapter_title,
    verses,
    hasMore: docs.length === pageSize,
    lastVerseNumber: verses.length ? verses[verses.length - 1].number : undefined,
  };
}

// key: "dharmashastras" -> divisionsCount: 10
export const DHARMASHASTRAS_PORTIONS = [
  { name: "Manusmriti (मनुस्मृति)", reference: "1", topicMessage: "12 chapters, 2,684 verses. Codes of conduct, social duties, and ethical guidelines for life." },
  { name: "Yajnavalkya Smriti (याज्ञवल्क्यस्मृति)", reference: "2", topicMessage: "3 chapters, 1,011 verses. Key guidelines on jurisprudence, social ethics, and spiritual purification." },
  { name: "Narada Smriti (नारदस्मृति)", reference: "3", topicMessage: "22 chapters, 929 verses. Specialized legal code on civil, criminal, and procedural law." },
  { name: "Parashara Smriti (पराशरस्मृति)", reference: "4", topicMessage: "12 chapters, 583 verses. Dharma directives and moral conduct prescribed for Kali Yuga." },
  { name: "Vishnu Smriti (विष्णुस्मृति)", reference: "5", topicMessage: "100 chapters, 2,854 verses. Exposition of duties focusing on devotion to Vishnu and moral living." },
  { name: "Brihaspati Smriti (बृहस्पतिस्मृति)", reference: "6", topicMessage: "29 chapters, 1,229 verses. Vyavaharakanda detailing contracts, property, and dispute resolution." },
  { name: "Katyayana Smriti (कात्यायनस्मृति)", reference: "7", topicMessage: "20 chapters, 970 verses. Comprehensive treatise on judicial procedure, evidence, and jurisprudence." },
  { name: "Angirasa Smriti (आङ्गिरसस्मृति)", reference: "8", topicMessage: "13 chapters, 1,277 verses. Directives on moral purification, penance (prayaschitta), and Vedic rites." },
  { name: "Yama Smriti (यमस्मृति)", reference: "9", topicMessage: "1 chapter, 78 verses. Treatise on karma, moral purity, and purification rites." },
  { name: "Laghuyama Smriti (लघुयमस्मृति)", reference: "10", topicMessage: "1 chapter, 99 verses. Concise 99-verse manual on penances, purity, and sacred duties." },
];

export const DHARMASHASTRAS_EXTRA_PORTIONS = [
  { name: "Angirasa Smriti", reference: "16", topicMessage: "Rules of penance and purification in the Purva and Uttara Angirasa." },
  { name: "Laghuyama Smriti (99 verses)", reference: "17", topicMessage: "The 99-verse Yama Smriti on penances, purity and funeral rites." },
];

// key: "six_darshans" -> divisionsCount: 6
export const SIX_DARSHANS_PORTIONS = [
  { name: "Nyaya Darshan (न्यायदर्शन)", reference: "1", topicMessage: "5 chapters, 528 verses. Sage Gautama's foundational school of logic, debate, and epistemology." },
  { name: "Vaisheshika Darshan (वैशेषिकदर्शन)", reference: "2", topicMessage: "21 chapters, 579 verses. Sage Kanada's physicalist and atomistic classification of reality into padarthas." },
  { name: "Samkhya Darshan (सांख्यदर्शन)", reference: "3", topicMessage: "8 chapters, 623 verses. Sage Kapila's dualistic philosophy of consciousness (Purusha) and nature (Prakriti)." },
  { name: "Yoga Darshan (योगदर्शन)", reference: "4", topicMessage: "4 chapters, 195 verses. Patanjali's Yoga Sutras on meditation, mind-control, and liberation (Samadhi)." },
  { name: "Mimamsa Darshan (मीमांसादर्शन)", reference: "5", topicMessage: "12 chapters, 2,727 verses. Jaimini's system of Vedic hermeneutics, duty (Dharma), and ritual action." },
  { name: "Vedanta Darshan (वेदान्तदर्शन)", reference: "6", topicMessage: "4 chapters, 564 verses. Badarayana's Brahma Sutras on the supreme non-dual nature of Brahman and Atman." },
];

// key: "hindu_sutras" -> divisionsCount: 12
export const HINDU_SUTRAS_PORTIONS = [
  { name: "Narada Bhakti Sutra", reference: "1", topicMessage: "84 aphorisms on the nature, greatness and practice of supreme devotion (parabhakti)." },
  { name: "Shandilya Bhakti Sutra", reference: "2", topicMessage: "100 sutras defining bhakti as supreme attachment to God, in 3 adhyayas." },
  { name: "Shiva Sutra", reference: "3", topicMessage: "77 sutras of Vasugupta, the root text of Kashmir Shaivism, in three upayas." },
  { name: "Nitya Sutra", reference: "4", topicMessage: "Twelve chapters of modern Sanskrit aphorisms on the teaching of Bhagavan Nityananda." },
  { name: "Parashurama Kalpa Sutra", reference: "5", topicMessage: "The Shakta Tantra manual of Shri Vidya worship in 18 khandas." },
  { name: "Apastamba Shulba Sutra", reference: "6", topicMessage: "Vedic geometry for constructing altars, with the earliest statement of the Pythagorean rule." },
  { name: "Pashupata Sutra", reference: "7", topicMessage: "Lakulisha's five adhyayas on the Pashupata yoga of Shiva." },
  { name: "Shakti Sutra (Agastya)", reference: "8", topicMessage: "113 sutras setting out the philosophy of the Shakti cult." },
  { name: "Shri Vidya Ratna Sutra", reference: "9", topicMessage: "Sutras attributed to Gaudapada on Shri Vidya, the Shri Chakra and its mantras." },
  { name: "Vatulanatha Sutra", reference: "10", topicMessage: "13 short Kashmir Shaiva sutras on the states of supreme awareness." },
  { name: "Chanakya (Kautilya) Sutra", reference: "11", topicMessage: "Aphorisms on statecraft, ethics and worldly wisdom in 8 adhyayas." },
  { name: "Bhrigu Sutra", reference: "12", topicMessage: "Astrological aphorisms on the results of planets in the twelve houses." },
];

// key: "agamas" -> title "Agamas & Tantras", divisionsCount: 7
export const AGAMAS_PORTIONS = [
  { name: "Kubjikamatatantra", reference: "1", topicMessage: "Root text of the Kubjika tradition of Kaula Shaktism, in 25 patalas." },
  { name: "Kiranatantra (Kiranagama)", reference: "2", topicMessage: "A Rudrabheda Shaiva Siddhanta Agama, in 6 patalas." },
  { name: "Prapancasara Tantra", reference: "3", topicMessage: "A 33-patala Tantra on cosmic evolution, mantras and worship, ascribed to Shankaracharya." },
  { name: "Jnanasankalini Tantra", reference: "4", topicMessage: "A short Shakta yoga Tantra on knowledge and liberation." },
  { name: "Satvata Tantra", reference: "5", topicMessage: "Pancharatra dialogue on Vishnu's avataras and worship, in 9 patalas." },
  { name: "Jnanamrtasara Samhita", reference: "6", topicMessage: "The first Ratra of the Narada Pancharatra." },
  { name: "Bhrgu Samhita (Vaikhanasa)", reference: "7", topicMessage: "Vaikhanasa ritual text on Vishnu worship and temple rites." },
];
