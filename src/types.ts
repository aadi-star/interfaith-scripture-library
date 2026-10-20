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
  | "mythology"
  | "history"
  | "space"
  | "other"
  | "prayers";

export interface ScriptureBook {
  key: string;
  title: string;
  originalTitle?: string;
  religion: ReligionType;
  description: string;
  divisionsName: string; // "Chapter", "Surah", "Kanda", etc.
  divisionsCount: number;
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
  commentary?: string;
  itx?: string;
  verse_number?: number;
  reference?: string;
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
  hasMore?: boolean;
  lastVerseNumber?: number;
  bookId?: string;
  titleDeva?: string;
  tradition?: string;
  synchronizedAt?: string;
  syncSource?: "api" | "cache" | "demo" | "firestore";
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



