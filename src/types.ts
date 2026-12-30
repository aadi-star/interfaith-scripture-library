/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ReligionType =
  | "hinduism"
  | "islam"
  | "christianity"
  | "judaism"
  | "buddhism"
  | "jainism"
  | "sikhism"
  | "greek_mythology"
  | "mesopotamian_mythology"
  | "norse_mythology"
  | "world_mythology_epics"
  | "taoism"
  | "egyptian_mythology"
  | "zoroastrianism"
  | "mythology"
  | "history"
  | "space"
  | "other"
  | "prayers";

export interface ScriptureBook {
  key: string;
  id?: string;
  slug?: string;
  title: string;
  originalTitle?: string;
  religion: ReligionType;
  description: string;
  divisionsName: string; // "Chapter", "Surah", "Kanda", etc.
  divisionsCount: number;
  hasCommentary?: boolean;
  hierarchy_type?: string;
  branches?: string[];
  canon?: string;
  testament?: string;
  group?: string;
  order?: number;
  featuredPortions: {
    name: string;
    reference: string;
    topicMessage: string;
  }[];
  imageUrl?: string;
  imageCaption?: string;
  iconName?: string;
  docId?: string;
  canonicalBook?: string;
  subtitle?: string;
  faith?: string;
  hebrewSource?: {
    basePath: string[];
    docId: string;
  };
  paliSource?: {
    basePath?: string[];
    docId: string;
  };
  mahayanaSource?: {
    basePath?: string[];
    docId: string;
  };
  jainSource?: {
    basePath?: string[];
    group: string;
    docId: string;
  };
  sikhSource?: {
    kind: "scripture" | "nitnem";
    docId: string;
    totalChapters?: number;
    totalVerses?: number;
    time?: string;
    order?: number;
  };
  greekSource?: {
    collection: string;
    docId: string;
    chapterCount?: number;
    translator?: string;
    source?: string;
    license?: string;
    alignment?: string;
    slug?: string;
    number?: number;
  };
  mesopotamianSource?: {
    collection: string;
    docId: string;
    chapterCount?: number;
    translator?: string;
    source?: string;
    license?: string;
    slug?: string;
    number?: number;
    coverage?: string;
  };
  norseSource?: {
    collection: string;
    docId: string;
    chapterCount?: number;
    translator?: string;
    source?: string;
    license?: string;
    coverage?: string;
    slug?: string;
    number?: number;
    chapterGroupLabel?: "Part" | "Group" | "Volume";
    chapterGroups?: { number: number; title: string; group: string }[];
  };
  worldMythSource?: {
    collection: string;
    docId: string;
    chapterCount?: number;
    translator?: string;
    source?: string;
    license?: string;
    slug?: string;
    number?: number;
    chapterGroupLabel?: "Part" | "Group" | "Volume";
    chapterGroups?: { number: number; title: string; group: string }[];
  };
  taoismSource?: {
    collection: string;
    docId: string;
    chapterCount?: number;
    translator?: string;
    source?: string;
    license?: string;
    slug?: string;
    number?: number;
    chapterGroupLabel?: "Part" | "Group" | "Volume";
    chapterGroups?: { number: number; title: string; group: string }[];
  };
  egyptianSource?: {
    collection: string;
    docId: string;
    chapterCount?: number;
    translator?: string;
    source?: string;
    license?: string;
    slug?: string;
    number?: number;
    chapters?: { number: number; title: string; translator?: string; egyptian_chapter?: string }[];
  };
  zoroastrianSource?: {
    collection: string;
    docId: string;
    chapterCount?: number;
    translator?: string;
    source?: string;
    license?: string;
    slug?: string;
    number?: number;
    introduction?: string;
    introduction_by?: string;
    chapterGroupLabel?: "Part" | "Group" | "Volume";
    chapterGroups?: { number: number; title: string; group: string }[];
    chapters?: { number: number; title: string; group?: string }[];
  };
  collection?: string;
  divisionLabels?: string[];
  textDirection?: string;
  credit?: string;
  license?: string;
  chapterCount?: number;
  tradition?: string;
  agama_class?: string;
  text_quality?: string;
  notes?: string;
  language?: string;
  lang?: "English" | "Prakrit" | "Sanskrit";
  hasQuestions?: boolean;
  optional?: boolean;
  sourceVersion?: string;
  sourceUrl?: string;
  translator?: string;
  attribution?: string;
  editions?: {
    docId: string;
    editionName: string;
    order?: number;
    group?: string;
    testament?: string;
    chapterCount: number;
    language?: string;
    translation?: string;
    source?: string;
    translationMethod?: string;
    buildId?: string;
    isPartial?: boolean;
  }[];
}

export interface VerseItem {
  number: string | number;
  originalText?: string;
  original?: string;
  transliteration?: string;
  translation: string;
  cross_refs?: { text?: string; [key: string]: any }[];
  notes?: { label?: string; marker?: string | number; text?: string; [key: string]: any }[];
  has_annotation?: boolean;
  section?: string;
  section_title?: string;
  commentary?: string;
  itx?: string;
  verse_number?: number;
  reference?: string;
  text?: string;
  html?: string;
  textNoCantillation?: string;
  textConsonantal?: string;
  markers?: string[];
  ketivQere?: { ketiv: string; reading: string }[];
  editorialVariants?: any[];
  title?: string;
  ref?: string;
  kind?: "verse" | "prose" | string;
  page?: number | string;
  question?: string;
  footnotes?: (string | { n?: string | number; page?: string | number; text: string })[];
  part?: string | number;
  line?: number | string | null;
  line_number?: number | string | null;
  column?: number | string | null;
  sourceId?: string;
  shabad?: string;
  authorCode?: string;
  stanza?: string | number;
  type?: string;
  note?: string;
  latin?: boolean;
  verse?: string;
}

export interface ScriptureReading {
  religion: ReligionType;
  bookKey: string;
  bookTitle: string;
  referenceLabel: string; // e.g. "Chapter 1" or "Surah 1"
  divisionNumber: string | number;
  introSummary: string;
  summary?: string;
  summary_notes?: any[];
  verses: VerseItem[];
  commentary: string;
  interfaithParallels: {
    religion: ReligionType;
    source: string;
    similarity: string;
    lesson: string;
  }[];
  chapters?: { number: number; title: string; verseCount: number }[];
  chapterNumber?: number;
  chapterTitle?: string;
  chapterTitles?: string[];
  hasMore?: boolean;
  lastVerseNumber?: number;
  bookId?: string;
  titleDeva?: string;
  tradition?: string;
  synchronizedAt?: string;
  syncSource?: "api" | "cache" | "demo" | "firestore";
  origin?: "firestore";
  notes?: string;
  isPartial?: boolean;
  translationMethod?: string;
  language?: string;
  translation?: string;
  source?: string;
  buildId?: string;
  canonicalBook?: string;
  docId?: string;
  canon?: string;
  hebrewOnly?: boolean;
  isRtl?: boolean;
  bookTitleHebrew?: string;
  chapterTitleHebrew?: string;
  group?: string;
  credit?: string;
  license?: string;
  sourceVersion?: string;
  sourceUrl?: string;
  chapterCount?: number;
  paliCanon?: boolean;
  hasTranslation?: boolean;
  translationAuthor?: string;
  translationLicense?: string;
  mahayanaSutra?: boolean;
  translator?: string;
  jainText?: boolean;
  sikhText?: boolean;
  sikhKind?: "scripture" | "nitnem";
  sikhTime?: string;
  totalVerses?: number;
  greekText?: boolean;
  alignment?: string;
  fumigation?: string;
  editor_note?: string;
  mesopotamianText?: boolean;
  norseText?: boolean;
  worldMythText?: boolean;
  taoismText?: boolean;
  egyptianText?: boolean;
  zoroastrianText?: boolean;
  chapterGroup?: string;
  chapterGroupLabel?: "Part" | "Group" | "Volume";
  chapterGroups?: { number: number; title: string; group: string }[];
  chapterOriginalTitle?: string;
  coverage?: string;
  intro?: string;
  introBy?: string;
  intro_footnotes?: (string | { n?: string | number; page?: string | number; text: string })[];
  epilogue?: string;
  title_page?: string;
  chapterNotes?: string[];
  colophon?: string[];
  part?: string | number;
  parts?: string | number | any[];
  lecture?: string | number;
  appendix?: string | number;
  adhyayana?: string | number;
  akhyana?: string | number;
  sandhi?: string | number;
  kanda?: string | number;
  stabaka?: string | number;
  agama_class?: string;
  text_quality?: string;
  script?: string;
  title_sanskrit?: string;
  ocr?: boolean;
  proofread?: boolean;
  bookNotes?: string;
  attribution?: string;
}

export interface SearchResultItem {
  religion: ReligionType;
  bookKey: string;
  bookTitle: string;
  reference: string;
  text: string;
  explanation: string;
}

export interface ComparisonResponse {
  theme: string;
  synthesis: string;
  comparisons: {
    religion: ReligionType;
    scriptureSource: string;
    keyPassage: string;
    explanation: string;
    relevanceToModernLife: string;
  }[];
}

export interface ChatMessage {
  id: string;
  sender: "user" | "scholar";
  text: string;
  timestamp: number;
}

export interface ReadingNote {
  id: string;
  religion: ReligionType;
  bookKey: string;
  bookTitle: string;
  reference: string; // e.g. "Ch 4, Verse 7"
  verseText?: string;
  noteText: string;
  createdTime: number;
}

export interface SacredCharacter {
  key: string;
  name: string;
  originalName?: string;
  religion: ReligionType;
  role: string;
  attributes: string[];
  scriptureRef?: { bookKey: string; bookTitle: string };
  summary: string;
  detailedEthos: string;
  story: string;
  interfaithEcho: string;
  imageUrl?: string;
  imageCaption?: string;
  isActive?: boolean;
}

export interface VerseAlignmentResult {
  sourceVerse: {
    book: string;
    number: string;
    text: string;
  };
  parallelTradition: string;
  parallelScriptureSource: string;
  parallelKeyPassage: string;
  theologicalAlignment: string;
  modernSpiritualLesson: string;
}

export interface RecentVerseItem {
  bookKey: string;
  bookTitle: string;
  religion: ReligionType;
  divisionNum: number;
  divisionName: string;
  verseNumber: string | number;
  translation: string;
  timestamp: number;
}

export interface VerseCollection {
  id: string;
  userId: string;
  name: string;
  description?: string;
  createdAt?: any;
}

export interface CollectionVerseItem {
  id: string;
  collectionId: string;
  userId: string;
  bookKey: string;
  bookTitle: string;
  religion: ReligionType;
  divisionNum: number;
  divisionName: string;
  verseNumber: string | number;
  translation: string;
  originalText?: string;
  savedAt?: any;
}



