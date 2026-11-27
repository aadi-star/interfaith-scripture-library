/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ScriptureBook } from "../types";
import { fetchCanonBooks } from "../firebase";

export type ChristianCanon = "Protestant" | "Catholic" | "EasternOrthodox" | "OrientalOrthodox";

export interface ChristianBookMeta {
  id: string;
  name: string;
  testament: "Old" | "New";
  group: string;
  order: number;
  chapterCount: number;
  book_title?: string;
}

export function createChristianBook(canon: ChristianCanon, meta: ChristianBookMeta): ScriptureBook {
  const cleanId = meta.id.toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
  const canonKey = canon.toLowerCase();
  const key = `bible_${canonKey}_${cleanId}`;

  const portions = [];
  const maxPortions = Math.min(meta.chapterCount || 1, 3);
  for (let ch = 1; ch <= maxPortions; ch++) {
    portions.push({
      name: `Chapter ${ch}`,
      reference: String(ch),
      topicMessage: `Core verses and teachings of ${meta.name}, Chapter ${ch}.`
    });
  }

  const groupDesc: Record<string, string> = {
    "Pentateuch": "The foundational books of the Law and ancient covenant.",
    "Historical": "Historical narrative of the people of God, covenant trials, and leadership.",
    "Wisdom": "Poetic, philosophical, and moral wisdom for righteous living.",
    "Major Prophets": "Prophetic visions, moral accountability, and divine renewal.",
    "Minor Prophets": "Prophetic exhortations for social justice, repentance, and mercy.",
    "Gospel": "The life, teachings, parables, death, and resurrection of Jesus Christ.",
    "History": "The founding and apostolic acts of the early Christian church.",
    "Pauline Epistle": "Apostolic letters of Paul addressing faith, grace, and community living.",
    "General Epistle": "Universal apostolic letters providing pastoral guidance and perseverance.",
    "Apocalypse": "Apocalyptic visions of divine ultimate victory, renewal, and hope."
  };

  const extraGroup = groupDesc[meta.group] ? ` ${groupDesc[meta.group]}` : "";

  return {
    key,
    title: `${meta.name}`,
    originalTitle: meta.book_title ? meta.book_title.replace(/\n/g, " ") : `${meta.name} (${meta.testament} Testament - ${canon})`,
    religion: "christianity",
    canon,
    testament: meta.testament,
    group: meta.group,
    order: meta.order,
    docId: meta.id,
    canonicalBook: meta.name,
    description: `The Book of ${meta.name} from the ${canon} Christian Bible canon (${meta.testament} Testament, ${meta.group}). Consists of ${meta.chapterCount} chapters.${extraGroup}`,
    divisionsName: "Chapter",
    divisionsCount: meta.chapterCount || 1,
    featuredPortions: portions,
    imageUrl: canon === "Catholic" || canon === "EasternOrthodox" || canon === "OrientalOrthodox"
      ? "https://images.unsplash.com/photo-1548625361-195fe5795df5?auto=format&fit=crop&w=600&q=80"
      : "https://images.unsplash.com/photo-1504052434569-70ad5836ab65?auto=format&fit=crop&w=600&q=80",
    imageCaption: `Sacred scripture of ${meta.name} in the ${canon} Christian tradition.`
  };
}

export const PROTESTANT_BOOKS_META: ChristianBookMeta[] = [
  {
    "id": "Genesis",
    "name": "Genesis",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 1,
    "chapterCount": 50
  },
  {
    "id": "Exodus",
    "name": "Exodus",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 2,
    "chapterCount": 40
  },
  {
    "id": "Leviticus",
    "name": "Leviticus",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 3,
    "chapterCount": 27
  },
  {
    "id": "Numbers",
    "name": "Numbers",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 4,
    "chapterCount": 36
  },
  {
    "id": "Deuteronomy",
    "name": "Deuteronomy",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 5,
    "chapterCount": 34
  },
  {
    "id": "Joshua",
    "name": "Joshua",
    "testament": "Old",
    "group": "Historical",
    "order": 6,
    "chapterCount": 24
  },
  {
    "id": "Judges",
    "name": "Judges",
    "testament": "Old",
    "group": "Historical",
    "order": 7,
    "chapterCount": 21
  },
  {
    "id": "Ruth",
    "name": "Ruth",
    "testament": "Old",
    "group": "Historical",
    "order": 8,
    "chapterCount": 4
  },
  {
    "id": "I Samuel",
    "name": "I Samuel",
    "testament": "Old",
    "group": "Historical",
    "order": 9,
    "chapterCount": 31
  },
  {
    "id": "II Samuel",
    "name": "II Samuel",
    "testament": "Old",
    "group": "Historical",
    "order": 10,
    "chapterCount": 24
  },
  {
    "id": "I Kings",
    "name": "I Kings",
    "testament": "Old",
    "group": "Historical",
    "order": 11,
    "chapterCount": 22
  },
  {
    "id": "II Kings",
    "name": "II Kings",
    "testament": "Old",
    "group": "Historical",
    "order": 12,
    "chapterCount": 25
  },
  {
    "id": "I Chronicles",
    "name": "I Chronicles",
    "testament": "Old",
    "group": "Historical",
    "order": 13,
    "chapterCount": 29
  },
  {
    "id": "II Chronicles",
    "name": "II Chronicles",
    "testament": "Old",
    "group": "Historical",
    "order": 14,
    "chapterCount": 36
  },
  {
    "id": "Ezra",
    "name": "Ezra",
    "testament": "Old",
    "group": "Historical",
    "order": 15,
    "chapterCount": 10
  },
  {
    "id": "Nehemiah",
    "name": "Nehemiah",
    "testament": "Old",
    "group": "Historical",
    "order": 16,
    "chapterCount": 13
  },
  {
    "id": "Esther",
    "name": "Esther",
    "testament": "Old",
    "group": "Historical",
    "order": 17,
    "chapterCount": 10
  },
  {
    "id": "Job",
    "name": "Job",
    "testament": "Old",
    "group": "Wisdom",
    "order": 18,
    "chapterCount": 42
  },
  {
    "id": "Psalms",
    "name": "Psalms",
    "testament": "Old",
    "group": "Wisdom",
    "order": 19,
    "chapterCount": 150
  },
  {
    "id": "Proverbs",
    "name": "Proverbs",
    "testament": "Old",
    "group": "Wisdom",
    "order": 20,
    "chapterCount": 31
  },
  {
    "id": "Ecclesiastes",
    "name": "Ecclesiastes",
    "testament": "Old",
    "group": "Wisdom",
    "order": 21,
    "chapterCount": 12
  },
  {
    "id": "Song of Solomon",
    "name": "Song of Solomon",
    "testament": "Old",
    "group": "Wisdom",
    "order": 22,
    "chapterCount": 8
  },
  {
    "id": "Isaiah",
    "name": "Isaiah",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 23,
    "chapterCount": 66
  },
  {
    "id": "Jeremiah",
    "name": "Jeremiah",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 24,
    "chapterCount": 52
  },
  {
    "id": "Lamentations",
    "name": "Lamentations",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 25,
    "chapterCount": 5
  },
  {
    "id": "Ezekiel",
    "name": "Ezekiel",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 26,
    "chapterCount": 48
  },
  {
    "id": "Daniel",
    "name": "Daniel",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 27,
    "chapterCount": 12
  },
  {
    "id": "Hosea",
    "name": "Hosea",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 28,
    "chapterCount": 14
  },
  {
    "id": "Joel",
    "name": "Joel",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 29,
    "chapterCount": 3
  },
  {
    "id": "Amos",
    "name": "Amos",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 30,
    "chapterCount": 9
  },
  {
    "id": "Obadiah",
    "name": "Obadiah",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 31,
    "chapterCount": 1
  },
  {
    "id": "Jonah",
    "name": "Jonah",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 32,
    "chapterCount": 4
  },
  {
    "id": "Micah",
    "name": "Micah",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 33,
    "chapterCount": 7
  },
  {
    "id": "Nahum",
    "name": "Nahum",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 34,
    "chapterCount": 3
  },
  {
    "id": "Habakkuk",
    "name": "Habakkuk",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 35,
    "chapterCount": 3
  },
  {
    "id": "Zephaniah",
    "name": "Zephaniah",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 36,
    "chapterCount": 3
  },
  {
    "id": "Haggai",
    "name": "Haggai",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 37,
    "chapterCount": 2
  },
  {
    "id": "Zechariah",
    "name": "Zechariah",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 38,
    "chapterCount": 14
  },
  {
    "id": "Malachi",
    "name": "Malachi",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 39,
    "chapterCount": 4
  },
  {
    "id": "Matthew",
    "name": "Matthew",
    "testament": "New",
    "group": "Gospel",
    "order": 40,
    "chapterCount": 28
  },
  {
    "id": "Mark",
    "name": "Mark",
    "testament": "New",
    "group": "Gospel",
    "order": 41,
    "chapterCount": 16
  },
  {
    "id": "Luke",
    "name": "Luke",
    "testament": "New",
    "group": "Gospel",
    "order": 42,
    "chapterCount": 24
  },
  {
    "id": "John",
    "name": "John",
    "testament": "New",
    "group": "Gospel",
    "order": 43,
    "chapterCount": 21
  },
  {
    "id": "Acts",
    "name": "Acts",
    "testament": "New",
    "group": "History",
    "order": 44,
    "chapterCount": 28
  },
  {
    "id": "Romans",
    "name": "Romans",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 45,
    "chapterCount": 16
  },
  {
    "id": "I Corinthians",
    "name": "I Corinthians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 46,
    "chapterCount": 16
  },
  {
    "id": "II Corinthians",
    "name": "II Corinthians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 47,
    "chapterCount": 13
  },
  {
    "id": "Galatians",
    "name": "Galatians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 48,
    "chapterCount": 6
  },
  {
    "id": "Ephesians",
    "name": "Ephesians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 49,
    "chapterCount": 6
  },
  {
    "id": "Philippians",
    "name": "Philippians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 50,
    "chapterCount": 4
  },
  {
    "id": "Colossians",
    "name": "Colossians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 51,
    "chapterCount": 4
  },
  {
    "id": "I Thessalonians",
    "name": "I Thessalonians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 52,
    "chapterCount": 5
  },
  {
    "id": "II Thessalonians",
    "name": "II Thessalonians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 53,
    "chapterCount": 3
  },
  {
    "id": "I Timothy",
    "name": "I Timothy",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 54,
    "chapterCount": 6
  },
  {
    "id": "II Timothy",
    "name": "II Timothy",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 55,
    "chapterCount": 4
  },
  {
    "id": "Titus",
    "name": "Titus",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 56,
    "chapterCount": 3
  },
  {
    "id": "Philemon",
    "name": "Philemon",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 57,
    "chapterCount": 1
  },
  {
    "id": "Hebrews",
    "name": "Hebrews",
    "testament": "New",
    "group": "General Epistle",
    "order": 58,
    "chapterCount": 13
  },
  {
    "id": "James",
    "name": "James",
    "testament": "New",
    "group": "General Epistle",
    "order": 59,
    "chapterCount": 5
  },
  {
    "id": "I Peter",
    "name": "I Peter",
    "testament": "New",
    "group": "General Epistle",
    "order": 60,
    "chapterCount": 5
  },
  {
    "id": "II Peter",
    "name": "II Peter",
    "testament": "New",
    "group": "General Epistle",
    "order": 61,
    "chapterCount": 3
  },
  {
    "id": "I John",
    "name": "I John",
    "testament": "New",
    "group": "General Epistle",
    "order": 62,
    "chapterCount": 5
  },
  {
    "id": "II John",
    "name": "II John",
    "testament": "New",
    "group": "General Epistle",
    "order": 63,
    "chapterCount": 1
  },
  {
    "id": "III John",
    "name": "III John",
    "testament": "New",
    "group": "General Epistle",
    "order": 64,
    "chapterCount": 1
  },
  {
    "id": "Jude",
    "name": "Jude",
    "testament": "New",
    "group": "General Epistle",
    "order": 65,
    "chapterCount": 1
  },
  {
    "id": "Revelation of John",
    "name": "Revelation of John",
    "testament": "New",
    "group": "Apocalypse",
    "order": 66,
    "chapterCount": 22
  }
];

export const CATHOLIC_BOOKS_META: ChristianBookMeta[] = [
  {
    "id": "Genesis",
    "name": "Genesis",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 1,
    "chapterCount": 50,
    "book_title": "The Book of Genesis,\nin Hebrew Beresith. בראשית"
  },
  {
    "id": "Exodus",
    "name": "Exodus",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 2,
    "chapterCount": 40,
    "book_title": "The Book of Exodus,\nin Hebrew Veelle Semoth. ואלה שמות"
  },
  {
    "id": "Leviticus",
    "name": "Leviticus",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 3,
    "chapterCount": 27,
    "book_title": "The Book Leviticus,\nin Hebrew Vaicra. ויקרא"
  },
  {
    "id": "Numbers",
    "name": "Numbers",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 4,
    "chapterCount": 36,
    "book_title": "The Book Numeri (or Numbers)\nin Hebrew Vaiedabber. וידבר"
  },
  {
    "id": "Deuteronomy",
    "name": "Deuteronomy",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 5,
    "chapterCount": 34,
    "book_title": "The Book of Deuteronomy,\nin Hebrew Elle Haddebarim. אלה הדברים"
  },
  {
    "id": "Josue",
    "name": "Josue",
    "testament": "Old",
    "group": "Historical",
    "order": 6,
    "chapterCount": 24,
    "book_title": "The Book of Iosue,\nin Hebrew Iehosua. יהושע"
  },
  {
    "id": "Judges",
    "name": "Judges",
    "testament": "Old",
    "group": "Historical",
    "order": 7,
    "chapterCount": 21,
    "book_title": "The Book of Judges,\nin Hebrew Sophetim. שופטים"
  },
  {
    "id": "Ruth",
    "name": "Ruth",
    "testament": "Old",
    "group": "Historical",
    "order": 8,
    "chapterCount": 4,
    "book_title": "The Book of Ruth."
  },
  {
    "id": "1 Kings",
    "name": "1 Kings",
    "testament": "Old",
    "group": "Historical",
    "order": 9,
    "chapterCount": 31,
    "book_title": "The First Book of Samuel\nwhich we call the First of Kings."
  },
  {
    "id": "2 Kings",
    "name": "2 Kings",
    "testament": "Old",
    "group": "Historical",
    "order": 10,
    "chapterCount": 24,
    "book_title": "The Second Book of Samuel,\nwhich we call the Second of Kings."
  },
  {
    "id": "3 Kings",
    "name": "3 Kings",
    "testament": "Old",
    "group": "Historical",
    "order": 11,
    "chapterCount": 22,
    "book_title": "The Third Book of Kings,\naccording to the Hebrews the First of Malachim. מלכים"
  },
  {
    "id": "4 Kings",
    "name": "4 Kings",
    "testament": "Old",
    "group": "Historical",
    "order": 12,
    "chapterCount": 25,
    "book_title": "The Fourth Book of Kings,\naccording to the Hebrews, the Second of Malachim. מלכים"
  },
  {
    "id": "1 Paralipomenon",
    "name": "1 Paralipomenon",
    "testament": "Old",
    "group": "Historical",
    "order": 13,
    "chapterCount": 29,
    "book_title": "The First Book of Paralipomenon.\nIn Hebrew, Dibre Haiamim. דברי הימים"
  },
  {
    "id": "2 Paralipomenon",
    "name": "2 Paralipomenon",
    "testament": "Old",
    "group": "Historical",
    "order": 14,
    "chapterCount": 36,
    "book_title": "The Second Book of Paralipomenon\nin Hebrew, Dibre Haiamim. דברי הימים"
  },
  {
    "id": "1 Esdras",
    "name": "1 Esdras",
    "testament": "Old",
    "group": "Historical",
    "order": 15,
    "chapterCount": 10,
    "book_title": "The First Book of Esdras."
  },
  {
    "id": "2 Esdras",
    "name": "2 Esdras",
    "testament": "Old",
    "group": "Historical",
    "order": 16,
    "chapterCount": 13,
    "book_title": "The Book of Nehemias\nwhich also is called: the Second of Esdras."
  },
  {
    "id": "Tobias",
    "name": "Tobias",
    "testament": "Old",
    "group": "Historical",
    "order": 17,
    "chapterCount": 14,
    "book_title": "The Book of Tobias."
  },
  {
    "id": "Judith",
    "name": "Judith",
    "testament": "Old",
    "group": "Historical",
    "order": 18,
    "chapterCount": 16,
    "book_title": "The Book of Judith."
  },
  {
    "id": "Esther",
    "name": "Esther",
    "testament": "Old",
    "group": "Historical",
    "order": 19,
    "chapterCount": 16,
    "book_title": "The Book of Esther."
  },
  {
    "id": "Job",
    "name": "Job",
    "testament": "Old",
    "group": "Wisdom",
    "order": 20,
    "chapterCount": 42,
    "book_title": "The Book of Job."
  },
  {
    "id": "Psalms",
    "name": "Psalms",
    "testament": "Old",
    "group": "Wisdom",
    "order": 21,
    "chapterCount": 150,
    "book_title": "The Book of Psalms."
  },
  {
    "id": "Proverbs",
    "name": "Proverbs",
    "testament": "Old",
    "group": "Wisdom",
    "order": 22,
    "chapterCount": 31,
    "book_title": "The Book of Proverbs,\nwhich the Hebrews call Misle. משלי"
  },
  {
    "id": "Ecclesiastes",
    "name": "Ecclesiastes",
    "testament": "Old",
    "group": "Wisdom",
    "order": 23,
    "chapterCount": 12,
    "book_title": "Ecclesiastes,\nin Hebrew called Coheleth. קהלת"
  },
  {
    "id": "Canticle of Canticles",
    "name": "Canticle of Canticles",
    "testament": "Old",
    "group": "Wisdom",
    "order": 24,
    "chapterCount": 8,
    "book_title": "Salomon's Canticle of Canticles\nwhich in Hebrew is called Sir Hasirim. שיר השירים"
  },
  {
    "id": "Wisdom",
    "name": "Wisdom",
    "testament": "Old",
    "group": "Wisdom",
    "order": 25,
    "chapterCount": 19,
    "book_title": "The Book of Wisdom."
  },
  {
    "id": "Ecclesiasticus",
    "name": "Ecclesiasticus",
    "testament": "Old",
    "group": "Wisdom",
    "order": 26,
    "chapterCount": 51,
    "book_title": "Ecclesiasticus."
  },
  {
    "id": "Isaias",
    "name": "Isaias",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 27,
    "chapterCount": 66,
    "book_title": "The Prophecy of Isaie."
  },
  {
    "id": "Jeremias",
    "name": "Jeremias",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 28,
    "chapterCount": 52,
    "book_title": "The Prophecy of Jeremy."
  },
  {
    "id": "Lamentations",
    "name": "Lamentations",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 29,
    "chapterCount": 5,
    "book_title": "The Threnes, that is to say,\nthe Lamentations of Jeremie the Prophet."
  },
  {
    "id": "Baruch",
    "name": "Baruch",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 30,
    "chapterCount": 6,
    "book_title": "The Prophecy of Baruch."
  },
  {
    "id": "Ezechiel",
    "name": "Ezechiel",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 31,
    "chapterCount": 48,
    "book_title": "The Prophecy of Ezechiel."
  },
  {
    "id": "Daniel",
    "name": "Daniel",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 32,
    "chapterCount": 14,
    "book_title": "The Prophecy of Daniel."
  },
  {
    "id": "Osee",
    "name": "Osee",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 33,
    "chapterCount": 14,
    "book_title": "The Prophecy of Osee."
  },
  {
    "id": "Joel",
    "name": "Joel",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 34,
    "chapterCount": 3,
    "book_title": "The Prophecy of Joel."
  },
  {
    "id": "Amos",
    "name": "Amos",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 35,
    "chapterCount": 9,
    "book_title": "The Prophecy of Amos."
  },
  {
    "id": "Abdias",
    "name": "Abdias",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 36,
    "chapterCount": 1,
    "book_title": "The Prophecy of Abdias."
  },
  {
    "id": "Jonas",
    "name": "Jonas",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 37,
    "chapterCount": 4,
    "book_title": "The Prophecy of Jonas."
  },
  {
    "id": "Micheas",
    "name": "Micheas",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 38,
    "chapterCount": 7,
    "book_title": "The Prophecy of Micheas."
  },
  {
    "id": "Nahum",
    "name": "Nahum",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 39,
    "chapterCount": 3,
    "book_title": "The Prophecy of Nahum."
  },
  {
    "id": "Habacuc",
    "name": "Habacuc",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 40,
    "chapterCount": 3,
    "book_title": "The Prophecy of Habacuc."
  },
  {
    "id": "Sophonias",
    "name": "Sophonias",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 41,
    "chapterCount": 3,
    "book_title": "The Prophecy of Sophonias."
  },
  {
    "id": "Aggeus",
    "name": "Aggeus",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 42,
    "chapterCount": 2,
    "book_title": "The Prophecy of Aggeus."
  },
  {
    "id": "Zacharias",
    "name": "Zacharias",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 43,
    "chapterCount": 14,
    "book_title": "The Prophecy of Zacharias."
  },
  {
    "id": "Malachias",
    "name": "Malachias",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 44,
    "chapterCount": 4,
    "book_title": "The Prophecy of Malachie."
  },
  {
    "id": "1 Machabees",
    "name": "1 Machabees",
    "testament": "Old",
    "group": "Historical",
    "order": 45,
    "chapterCount": 16,
    "book_title": "The First Book of Machabees."
  },
  {
    "id": "2 Machabees",
    "name": "2 Machabees",
    "testament": "Old",
    "group": "Historical",
    "order": 46,
    "chapterCount": 15,
    "book_title": "The Second Book of Machabees."
  },
  {
    "id": "Matthew",
    "name": "Matthew",
    "testament": "New",
    "group": "Gospel",
    "order": 47,
    "chapterCount": 28,
    "book_title": "The Holy Gospel of Jesus Christ\naccording to Matthew."
  },
  {
    "id": "Mark",
    "name": "Mark",
    "testament": "New",
    "group": "Gospel",
    "order": 48,
    "chapterCount": 16,
    "book_title": "The Holy Gospel of Jesus Christ\naccording to Mark."
  },
  {
    "id": "Luke",
    "name": "Luke",
    "testament": "New",
    "group": "Gospel",
    "order": 49,
    "chapterCount": 24,
    "book_title": "The Holy Gospel of Jesus Christ\naccording to Luke."
  },
  {
    "id": "John",
    "name": "John",
    "testament": "New",
    "group": "Gospel",
    "order": 50,
    "chapterCount": 21,
    "book_title": "The Holy Gospel of Jesus Christ\naccording to John."
  },
  {
    "id": "Acts",
    "name": "Acts",
    "testament": "New",
    "group": "History",
    "order": 51,
    "chapterCount": 28,
    "book_title": "The Acts of the Apostles."
  },
  {
    "id": "Romans",
    "name": "Romans",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 52,
    "chapterCount": 16,
    "book_title": "The Epistle of Paul the Apostle\nto the Romans."
  },
  {
    "id": "1 Corinthians",
    "name": "1 Corinthians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 53,
    "chapterCount": 16,
    "book_title": "The First Epistle of Paul\nto the Corinthians."
  },
  {
    "id": "2 Corinthians",
    "name": "2 Corinthians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 54,
    "chapterCount": 13,
    "book_title": "The Second Epistle of Paul\nto the Corinthians."
  },
  {
    "id": "Galatians",
    "name": "Galatians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 55,
    "chapterCount": 6,
    "book_title": "The Epistle of S. Paul\nto the Galatians."
  },
  {
    "id": "Ephesians",
    "name": "Ephesians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 56,
    "chapterCount": 6,
    "book_title": "The Epistle of S. Paul\nto the Ephesians."
  },
  {
    "id": "Philippians",
    "name": "Philippians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 57,
    "chapterCount": 4,
    "book_title": "The Epistle of Paul\nto the Philippians."
  },
  {
    "id": "Colossians",
    "name": "Colossians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 58,
    "chapterCount": 4,
    "book_title": "The Epistle of Paul\nto the Colossians."
  },
  {
    "id": "1 Thessalonians",
    "name": "1 Thessalonians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 59,
    "chapterCount": 5,
    "book_title": "The First Epistle of Paul\nto the Thessalonians."
  },
  {
    "id": "2 Thessalonians",
    "name": "2 Thessalonians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 60,
    "chapterCount": 3,
    "book_title": "The Second Epistle of S. Paul\nto the Thessalonians."
  },
  {
    "id": "1 Timothy",
    "name": "1 Timothy",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 61,
    "chapterCount": 6,
    "book_title": "The First Epistle of S. Paul\nto Timothee."
  },
  {
    "id": "2 Timothy",
    "name": "2 Timothy",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 62,
    "chapterCount": 4,
    "book_title": "The Second Epistle of Paul\nto Timothee."
  },
  {
    "id": "Titus",
    "name": "Titus",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 63,
    "chapterCount": 3,
    "book_title": "The Epistle of Paul to Titus."
  },
  {
    "id": "Philemon",
    "name": "Philemon",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 64,
    "chapterCount": 1,
    "book_title": "The Epistle of Paul to Philemon."
  },
  {
    "id": "Hebrews",
    "name": "Hebrews",
    "testament": "New",
    "group": "General Epistle",
    "order": 65,
    "chapterCount": 13,
    "book_title": "The Epistle of S. Paul the Apostle\nto the Hebrews."
  },
  {
    "id": "James",
    "name": "James",
    "testament": "New",
    "group": "General Epistle",
    "order": 66,
    "chapterCount": 5,
    "book_title": "The Catholic Epistle of James the Apostle."
  },
  {
    "id": "1 Peter",
    "name": "1 Peter",
    "testament": "New",
    "group": "General Epistle",
    "order": 67,
    "chapterCount": 5,
    "book_title": "The First Epistle of Peter the Apostle."
  },
  {
    "id": "2 Peter",
    "name": "2 Peter",
    "testament": "New",
    "group": "General Epistle",
    "order": 68,
    "chapterCount": 3,
    "book_title": "The Second Epistle of Peter the Apostle."
  },
  {
    "id": "1 John",
    "name": "1 John",
    "testament": "New",
    "group": "General Epistle",
    "order": 69,
    "chapterCount": 5,
    "book_title": "The First Epistle of John the Apostle."
  },
  {
    "id": "2 John",
    "name": "2 John",
    "testament": "New",
    "group": "General Epistle",
    "order": 70,
    "chapterCount": 1,
    "book_title": "The Second Epistle of John the Apostle."
  },
  {
    "id": "3 John",
    "name": "3 John",
    "testament": "New",
    "group": "General Epistle",
    "order": 71,
    "chapterCount": 1,
    "book_title": "The Third Epistle of John the Apostle."
  },
  {
    "id": "Jude",
    "name": "Jude",
    "testament": "New",
    "group": "General Epistle",
    "order": 72,
    "chapterCount": 1,
    "book_title": "The Catholic Epistle of S. Jude the Apostle."
  },
  {
    "id": "Apocalypse",
    "name": "Apocalypse",
    "testament": "New",
    "group": "Apocalypse",
    "order": 73,
    "chapterCount": 22,
    "book_title": "The Apocalypse of John the Apostle."
  }
];

export const EASTERN_ORTHODOX_BOOKS_META: ChristianBookMeta[] = [
  {
    "id": "Genesis",
    "name": "Genesis",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 1,
    "chapterCount": 50
  },
  {
    "id": "Exodus",
    "name": "Exodus",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 2,
    "chapterCount": 40
  },
  {
    "id": "Leviticus",
    "name": "Leviticus",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 3,
    "chapterCount": 27
  },
  {
    "id": "Numbers",
    "name": "Numbers",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 4,
    "chapterCount": 36
  },
  {
    "id": "Deuteronomy",
    "name": "Deuteronomy",
    "testament": "Old",
    "group": "Pentateuch",
    "order": 5,
    "chapterCount": 34
  },
  {
    "id": "Joshua",
    "name": "Joshua",
    "testament": "Old",
    "group": "Historical",
    "order": 6,
    "chapterCount": 24
  },
  {
    "id": "Judges",
    "name": "Judges",
    "testament": "Old",
    "group": "Historical",
    "order": 7,
    "chapterCount": 21
  },
  {
    "id": "Ruth",
    "name": "Ruth",
    "testament": "Old",
    "group": "Historical",
    "order": 8,
    "chapterCount": 4
  },
  {
    "id": "1 Kingdoms",
    "name": "1 Kingdoms (1 Samuel)",
    "testament": "Old",
    "group": "Historical",
    "order": 9,
    "chapterCount": 31
  },
  {
    "id": "2 Kingdoms",
    "name": "2 Kingdoms (2 Samuel)",
    "testament": "Old",
    "group": "Historical",
    "order": 10,
    "chapterCount": 24
  },
  {
    "id": "3 Kingdoms",
    "name": "3 Kingdoms (1 Kings)",
    "testament": "Old",
    "group": "Historical",
    "order": 11,
    "chapterCount": 22
  },
  {
    "id": "4 Kingdoms",
    "name": "4 Kingdoms (2 Kings)",
    "testament": "Old",
    "group": "Historical",
    "order": 12,
    "chapterCount": 25
  },
  {
    "id": "1 Chronicles",
    "name": "1 Chronicles",
    "testament": "Old",
    "group": "Historical",
    "order": 13,
    "chapterCount": 29
  },
  {
    "id": "2 Chronicles",
    "name": "2 Chronicles",
    "testament": "Old",
    "group": "Historical",
    "order": 14,
    "chapterCount": 36
  },
  {
    "id": "1 Esdras",
    "name": "1 Esdras",
    "testament": "Old",
    "group": "Historical",
    "order": 15,
    "chapterCount": 9
  },
  {
    "id": "2 Esdras",
    "name": "2 Esdras (Ezra)",
    "testament": "Old",
    "group": "Historical",
    "order": 16,
    "chapterCount": 10
  },
  {
    "id": "Nehemiah",
    "name": "Nehemiah",
    "testament": "Old",
    "group": "Historical",
    "order": 17,
    "chapterCount": 13
  },
  {
    "id": "Tobit",
    "name": "Tobit",
    "testament": "Old",
    "group": "Historical",
    "order": 18,
    "chapterCount": 14
  },
  {
    "id": "Judith",
    "name": "Judith",
    "testament": "Old",
    "group": "Historical",
    "order": 19,
    "chapterCount": 16
  },
  {
    "id": "Esther",
    "name": "Esther",
    "testament": "Old",
    "group": "Historical",
    "order": 20,
    "chapterCount": 16
  },
  {
    "id": "1 Maccabees",
    "name": "1 Maccabees",
    "testament": "Old",
    "group": "Historical",
    "order": 21,
    "chapterCount": 16
  },
  {
    "id": "2 Maccabees",
    "name": "2 Maccabees",
    "testament": "Old",
    "group": "Historical",
    "order": 22,
    "chapterCount": 15
  },
  {
    "id": "3 Maccabees",
    "name": "3 Maccabees",
    "testament": "Old",
    "group": "Historical",
    "order": 23,
    "chapterCount": 7
  },
  {
    "id": "4 Maccabees",
    "name": "4 Maccabees",
    "testament": "Old",
    "group": "Historical",
    "order": 24,
    "chapterCount": 18
  },
  {
    "id": "Psalms",
    "name": "Psalms (with Psalm 151)",
    "testament": "Old",
    "group": "Wisdom",
    "order": 25,
    "chapterCount": 151
  },
  {
    "id": "Prayer of Manasseh",
    "name": "Prayer of Manasseh",
    "testament": "Old",
    "group": "Wisdom",
    "order": 26,
    "chapterCount": 1
  },
  {
    "id": "Job",
    "name": "Job",
    "testament": "Old",
    "group": "Wisdom",
    "order": 27,
    "chapterCount": 42
  },
  {
    "id": "Proverbs",
    "name": "Proverbs",
    "testament": "Old",
    "group": "Wisdom",
    "order": 28,
    "chapterCount": 31
  },
  {
    "id": "Ecclesiastes",
    "name": "Ecclesiastes",
    "testament": "Old",
    "group": "Wisdom",
    "order": 29,
    "chapterCount": 12
  },
  {
    "id": "Song of Songs",
    "name": "Song of Songs",
    "testament": "Old",
    "group": "Wisdom",
    "order": 30,
    "chapterCount": 8
  },
  {
    "id": "Wisdom of Solomon",
    "name": "Wisdom of Solomon",
    "testament": "Old",
    "group": "Wisdom",
    "order": 31,
    "chapterCount": 19
  },
  {
    "id": "Sirach",
    "name": "Sirach (Ecclesiasticus)",
    "testament": "Old",
    "group": "Wisdom",
    "order": 32,
    "chapterCount": 51
  },
  {
    "id": "Hosea",
    "name": "Hosea",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 33,
    "chapterCount": 14
  },
  {
    "id": "Amos",
    "name": "Amos",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 34,
    "chapterCount": 9
  },
  {
    "id": "Micah",
    "name": "Micah",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 35,
    "chapterCount": 7
  },
  {
    "id": "Joel",
    "name": "Joel",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 36,
    "chapterCount": 3
  },
  {
    "id": "Obadiah",
    "name": "Obadiah",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 37,
    "chapterCount": 1
  },
  {
    "id": "Jonah",
    "name": "Jonah",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 38,
    "chapterCount": 4
  },
  {
    "id": "Nahum",
    "name": "Nahum",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 39,
    "chapterCount": 3
  },
  {
    "id": "Habakkuk",
    "name": "Habakkuk",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 40,
    "chapterCount": 3
  },
  {
    "id": "Zephaniah",
    "name": "Zephaniah",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 41,
    "chapterCount": 3
  },
  {
    "id": "Haggai",
    "name": "Haggai",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 42,
    "chapterCount": 2
  },
  {
    "id": "Zechariah",
    "name": "Zechariah",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 43,
    "chapterCount": 14
  },
  {
    "id": "Malachi",
    "name": "Malachi",
    "testament": "Old",
    "group": "Minor Prophets",
    "order": 44,
    "chapterCount": 4
  },
  {
    "id": "Isaiah",
    "name": "Isaiah",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 45,
    "chapterCount": 66
  },
  {
    "id": "Jeremiah",
    "name": "Jeremiah",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 46,
    "chapterCount": 52
  },
  {
    "id": "Baruch",
    "name": "Baruch",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 47,
    "chapterCount": 5
  },
  {
    "id": "Lamentations",
    "name": "Lamentations",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 48,
    "chapterCount": 5
  },
  {
    "id": "Epistle of Jeremiah",
    "name": "Epistle of Jeremiah",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 49,
    "chapterCount": 1
  },
  {
    "id": "Ezekiel",
    "name": "Ezekiel",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 50,
    "chapterCount": 48
  },
  {
    "id": "Daniel",
    "name": "Daniel",
    "testament": "Old",
    "group": "Major Prophets",
    "order": 51,
    "chapterCount": 14
  },
  {
    "id": "Matthew",
    "name": "Matthew",
    "testament": "New",
    "group": "Gospel",
    "order": 52,
    "chapterCount": 28
  },
  {
    "id": "Mark",
    "name": "Mark",
    "testament": "New",
    "group": "Gospel",
    "order": 53,
    "chapterCount": 16
  },
  {
    "id": "Luke",
    "name": "Luke",
    "testament": "New",
    "group": "Gospel",
    "order": 54,
    "chapterCount": 24
  },
  {
    "id": "John",
    "name": "John",
    "testament": "New",
    "group": "Gospel",
    "order": 55,
    "chapterCount": 21
  },
  {
    "id": "Acts",
    "name": "Acts",
    "testament": "New",
    "group": "History",
    "order": 56,
    "chapterCount": 28
  },
  {
    "id": "James",
    "name": "James",
    "testament": "New",
    "group": "General Epistle",
    "order": 57,
    "chapterCount": 5
  },
  {
    "id": "1 Peter",
    "name": "1 Peter",
    "testament": "New",
    "group": "General Epistle",
    "order": 58,
    "chapterCount": 5
  },
  {
    "id": "2 Peter",
    "name": "2 Peter",
    "testament": "New",
    "group": "General Epistle",
    "order": 59,
    "chapterCount": 3
  },
  {
    "id": "1 John",
    "name": "1 John",
    "testament": "New",
    "group": "General Epistle",
    "order": 60,
    "chapterCount": 5
  },
  {
    "id": "2 John",
    "name": "2 John",
    "testament": "New",
    "group": "General Epistle",
    "order": 61,
    "chapterCount": 1
  },
  {
    "id": "3 John",
    "name": "3 John",
    "testament": "New",
    "group": "General Epistle",
    "order": 62,
    "chapterCount": 1
  },
  {
    "id": "Jude",
    "name": "Jude",
    "testament": "New",
    "group": "General Epistle",
    "order": 63,
    "chapterCount": 1
  },
  {
    "id": "Romans",
    "name": "Romans",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 64,
    "chapterCount": 16
  },
  {
    "id": "1 Corinthians",
    "name": "1 Corinthians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 65,
    "chapterCount": 16
  },
  {
    "id": "2 Corinthians",
    "name": "2 Corinthians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 66,
    "chapterCount": 13
  },
  {
    "id": "Galatians",
    "name": "Galatians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 67,
    "chapterCount": 6
  },
  {
    "id": "Ephesians",
    "name": "Ephesians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 68,
    "chapterCount": 6
  },
  {
    "id": "Philippians",
    "name": "Philippians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 69,
    "chapterCount": 4
  },
  {
    "id": "Colossians",
    "name": "Colossians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 70,
    "chapterCount": 4
  },
  {
    "id": "1 Thessalonians",
    "name": "1 Thessalonians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 71,
    "chapterCount": 5
  },
  {
    "id": "2 Thessalonians",
    "name": "2 Thessalonians",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 72,
    "chapterCount": 3
  },
  {
    "id": "1 Timothy",
    "name": "1 Timothy",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 73,
    "chapterCount": 6
  },
  {
    "id": "2 Timothy",
    "name": "2 Timothy",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 74,
    "chapterCount": 4
  },
  {
    "id": "Titus",
    "name": "Titus",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 75,
    "chapterCount": 3
  },
  {
    "id": "Philemon",
    "name": "Philemon",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 76,
    "chapterCount": 1
  },
  {
    "id": "Hebrews",
    "name": "Hebrews",
    "testament": "New",
    "group": "Pauline Epistle",
    "order": 77,
    "chapterCount": 13
  },
  {
    "id": "Revelation",
    "name": "Revelation",
    "testament": "New",
    "group": "Apocalypse",
    "order": 78,
    "chapterCount": 22
  }
];

export const PROTESTANT_CANON_BOOKS: ScriptureBook[] = PROTESTANT_BOOKS_META.map(m => createChristianBook("Protestant", m));

export const CATHOLIC_CANON_BOOKS: ScriptureBook[] = CATHOLIC_BOOKS_META.map(m => createChristianBook("Catholic", m));

/**
 * Normalise base names before grouping:
 * "I/II/III X" becomes "1/2/3 X";
 * "Wisdom" becomes "Wisdom of Solomon";
 * "Revelation of John" becomes "Revelation";
 * "Song of Songs" and "Song of Solomon" are the same book.
 * Do not merge Ezra and Nehemiah.
 */
export function normalizeBaseName(rawName: string): string {
  let name = (rawName || "").trim();

  // Normalise Roman numerals at the beginning: "I/II/III X" -> "1/2/3 X"
  name = name.replace(/^III\s+/i, "3 ");
  name = name.replace(/^II\s+/i, "2 ");
  name = name.replace(/^I\s+/i, "1 ");

  // Wisdom -> Wisdom of Solomon
  if (name.toLowerCase() === "wisdom") {
    name = "Wisdom of Solomon";
  }

  // Revelation of John -> Revelation
  if (name.toLowerCase() === "revelation of john") {
    name = "Revelation";
  }

  // Song of Songs and Song of Solomon are the same book
  if (name.toLowerCase() === "song of songs") {
    name = "Song of Solomon";
  }

  return name;
}

/**
 * Subtitles for LXX alternate names:
 * Show LXX names only as a subtitle (for example "1 Samuel, also called 1 Kingdoms").
 */
export const LXX_SUBTITLES: Record<string, string> = {
  "1 Samuel": "also called 1 Kingdoms",
  "2 Samuel": "also called 2 Kingdoms",
  "1 Kings": "also called 3 Kingdoms",
  "2 Kings": "also called 4 Kingdoms",
  "1 Chronicles": "also called 1 Paralipomenon",
  "2 Chronicles": "also called 2 Paralipomenon",
  "Ezra": "also called 2 Esdras (LXX)",
  "Nehemiah": "also called 2 Esdras / Nehemiah",
  "Song of Solomon": "also called Song of Songs",
};

let hasLoggedMissingStaticBooks = false;

/**
 * Default order: an English edition first if one exists, then Greek LXX, then Russian Synodal, then Coptic.
 */
export function getEditionOrderRank(editionName: string, language?: string): number {
  const ed = (editionName || "").toLowerCase();
  const lang = (language || "").toLowerCase();

  // 1. English edition first if one exists
  if (ed.includes("english") || lang.includes("english") || ed.includes("swete") || ed.includes("brenton") || ed.includes("charles")) {
    return 1;
  }
  // 2. Greek LXX
  if (ed.includes("greek") || ed.includes("lxx") || lang.includes("greek")) {
    return 2;
  }
  // 3. Russian Synodal
  if (ed.includes("russian") || ed.includes("synodal") || lang.includes("russian")) {
    return 3;
  }
  // 4. Coptic (Coptic NT, Coptic OT, Coptic OT - Sahidic)
  if (ed.includes("coptic") || lang.includes("coptic")) {
    return 4;
  }
  // 5. Syriac (Syriac Peshitta)
  if (ed.includes("syriac") || lang.includes("syriac")) {
    return 5;
  }
  return 6;
}

export function sortEditionsByDefaultOrder<T extends { editionName: string; language?: string }>(editions: T[]): T[] {
  return [...editions].sort((a, b) => {
    const rankA = getEditionOrderRank(a.editionName, a.language);
    const rankB = getEditionOrderRank(b.editionName, b.language);
    if (rankA !== rankB) return rankA - rankB;
    return a.editionName.localeCompare(b.editionName);
  });
}

/**
 * Builds Eastern Orthodox and Oriental Orthodox registry entries from raw Firestore documents.
 * 1. For each document, use canonicalBook when it exists; otherwise split the id with pattern ^(.*) \((.+)\)$ into base name and edition.
 *    Documents with the same canonical book become ONE entry with several editions, each keeping its exact doc id.
 * 2. Normalise base names before grouping. Show LXX names only as a subtitle. Do not merge Ezra and Nehemiah.
 * 3. Do not show registry entries that have no Firestore document (1 Esdras, Prayer of Manasseh); log them once in the console.
 * 4. 1 Maccabees, 4 Maccabees, Syriac Peshitta books, and Oriental Orthodox books appear automatically from Firestore data.
 * 5. Group labels come from "group", testament from "testament", ordering from "order" (with static list only as fallback).
 */
export function buildOrthodoxRegistryFromDocs(
  canon: "EasternOrthodox" | "OrientalOrthodox",
  rawDocs: any[]
): ScriptureBook[] {
  const bookMap = new Map<string, {
    canonicalBook: string;
    title: string;
    subtitle?: string;
    group: string;
    testament: string;
    order?: number;
    chapterCount: number;
    editions: Array<{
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
    }>;
  }>();

  for (const d of rawDocs) {
    const docId = d.docId || d.id;
    if (!docId) continue;

    let baseName = "";
    let editionName = "";

    // 1. For each document, use canonicalBook when it exists; otherwise split id with pattern ^(.*) \((.+)\)$
    if (d.canonicalBook && typeof d.canonicalBook === "string" && d.canonicalBook.trim() !== "") {
      baseName = d.canonicalBook.trim();
      const match = docId.match(/^(.*?)\s*\((.+)\)$/);
      editionName = match ? match[2].trim() : (d.translation || d.language || "Standard");
    } else {
      const match = docId.match(/^(.*?)\s*\((.+)\)$/);
      if (match) {
        baseName = match[1].trim();
        editionName = match[2].trim();
      } else {
        baseName = docId.trim();
        editionName = d.translation || d.language || "Standard";
      }
    }

    // 2. Normalise base names before grouping
    const normalized = normalizeBaseName(baseName);

    if (!bookMap.has(normalized)) {
      // Fallback display order from static list ONLY as fallback
      let fallbackOrder: number | undefined = undefined;
      let fallbackGroup: string | undefined = undefined;
      let fallbackTestament: string | undefined = undefined;

      if (canon === "EasternOrthodox") {
        const staticMatch = EASTERN_ORTHODOX_BOOKS_META.find(m => {
          const matchParen = m.name.match(/\((.*?)\)/);
          const parenName = matchParen ? normalizeBaseName(matchParen[1]) : "";
          const sName = normalizeBaseName(m.name.replace(/\s*\(.*\)/, "").trim());
          const sId = normalizeBaseName(m.id.replace(/\s*\(.*\)/, "").trim());
          return sName.toLowerCase() === normalized.toLowerCase() ||
                 sId.toLowerCase() === normalized.toLowerCase() ||
                 (parenName && parenName.toLowerCase() === normalized.toLowerCase());
        });
        if (staticMatch) {
          fallbackOrder = staticMatch.order;
          fallbackGroup = staticMatch.group;
          fallbackTestament = staticMatch.testament;
        }
      }

      const initialGroup = d.group || fallbackGroup || (d.testament === "New" ? "General Epistle" : canon === "OrientalOrthodox" ? "Pseudepigrapha" : "Historical");
      const initialTestament = d.testament || fallbackTestament || "Old";

      bookMap.set(normalized, {
        canonicalBook: normalized,
        title: normalized,
        subtitle: LXX_SUBTITLES[normalized] || undefined,
        group: initialGroup,
        testament: initialTestament,
        order: typeof d.order === "number" ? d.order : fallbackOrder,
        chapterCount: d.chapterCount || 1,
        editions: []
      });
    }

    const entry = bookMap.get(normalized)!;

    // Group labels come from the "group" field, testament from "testament", ordering from "order"
    if (!entry.group && d.group) entry.group = d.group;
    if (!entry.testament && d.testament) entry.testament = d.testament;

    if (entry.order === undefined && typeof d.order === "number") {
      entry.order = d.order;
    } else if (typeof d.order === "number" && typeof entry.order === "number") {
      entry.order = Math.min(entry.order, d.order);
    }

    if (d.chapterCount && d.chapterCount > entry.chapterCount) {
      entry.chapterCount = d.chapterCount;
    }

    entry.editions.push({
      docId,
      editionName,
      order: typeof d.order === "number" ? d.order : undefined,
      group: d.group,
      testament: d.testament,
      chapterCount: d.chapterCount || 1,
      language: d.language,
      translation: d.translation,
      source: d.source,
      translationMethod: d.translationMethod,
      buildId: d.buildId,
      isPartial: d.isPartial
    });
  }

  // 3. Do not show registry entries that have no Firestore document (1 Esdras, Prayer of Manasseh); log them once in the console.
  if (canon === "EasternOrthodox" && !hasLoggedMissingStaticBooks) {
    hasLoggedMissingStaticBooks = true;
    for (const meta of EASTERN_ORTHODOX_BOOKS_META) {
      const matchParen = meta.name.match(/\((.*?)\)/);
      const parenName = matchParen ? normalizeBaseName(matchParen[1]) : "";
      const normName = normalizeBaseName(meta.name.replace(/\s*\(.*\)/, "").trim());
      const normId = normalizeBaseName(meta.id.replace(/\s*\(.*\)/, "").trim());
      const hasDoc = bookMap.has(normName) ||
                     bookMap.has(normId) ||
                     (parenName && bookMap.has(parenName)) ||
                     Array.from(bookMap.keys()).some(k =>
                       k.toLowerCase() === normName.toLowerCase() ||
                       k.toLowerCase() === normId.toLowerCase() ||
                       (parenName && k.toLowerCase() === parenName.toLowerCase())
                     );
      if (!hasDoc) {
        console.log(`[Scripture Registry] Skipping static registry entry with no Firestore document: ${meta.name}`);
      }
    }
  }

  // Sort by numeric "order" when present, otherwise by title
  const sortedEntries = Array.from(bookMap.values()).sort((a, b) => {
    const orderA = a.order ?? 999999;
    const orderB = b.order ?? 999999;
    if (orderA !== orderB) return orderA - orderB;
    return a.title.localeCompare(b.title);
  });

  return sortedEntries.map(entry => {
    // Sort editions according to specified default order: English, Greek LXX, Russian Synodal, Coptic
    const sortedEditions = sortEditionsByDefaultOrder(entry.editions);
    const primaryEdition = sortedEditions[0];

    const primaryDocId = primaryEdition ? primaryEdition.docId : entry.canonicalBook;
    const cleanKey = `${canon.toLowerCase()}_${entry.canonicalBook.toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "")}`;

    const portions = [];
    const maxPortions = Math.min(entry.chapterCount || 1, 3);
    for (let ch = 1; ch <= maxPortions; ch++) {
      portions.push({
        name: `Chapter ${ch}`,
        reference: String(ch),
        topicMessage: `Core verses and teachings of ${entry.title}, Chapter ${ch}.`
      });
    }

    const groupDesc: Record<string, string> = {
      "Pentateuch": "The foundational books of the Law and ancient covenant.",
      "Historical": "Historical narrative of the people of God, covenant trials, and leadership.",
      "Wisdom": "Poetic, philosophical, and moral wisdom for righteous living.",
      "Major Prophets": "Prophetic visions, moral accountability, and divine renewal.",
      "Minor Prophets": "Prophetic exhortations for social justice, repentance, and mercy.",
      "Gospel": "The life, teachings, parables, death, and resurrection of Jesus Christ.",
      "History": "The founding and apostolic acts of the early Christian church.",
      "Pauline Epistle": "Apostolic letters of Paul addressing faith, grace, and community living.",
      "General Epistle": "Universal apostolic letters providing pastoral guidance and perseverance.",
      "Apocalypse": "Apocalyptic visions of divine ultimate victory, renewal, and hope.",
      "Pseudepigrapha": "Ancient pseudepigraphal scriptures preserved in ancient Orthodox traditions."
    };
    const extraGroup = groupDesc[entry.group] ? ` ${groupDesc[entry.group]}` : "";

    const imageUrl = "https://images.unsplash.com/photo-1548625361-195fe5795df5?auto=format&fit=crop&w=600&q=80";
    const subtitleDisplay = entry.subtitle ? ` (${entry.subtitle})` : "";

    return {
      key: cleanKey,
      title: entry.title,
      originalTitle: `${entry.title}${subtitleDisplay} (${entry.testament} Testament - ${canon === "EasternOrthodox" ? "Eastern Orthodox" : "Oriental Orthodox"})`,
      subtitle: entry.subtitle,
      canonicalBook: entry.canonicalBook,
      docId: primaryDocId,
      editions: sortedEditions,
      religion: "christianity" as const,
      canon,
      testament: entry.testament,
      group: entry.group,
      order: entry.order,
      description: `The Book of ${entry.title}${subtitleDisplay} from the ${canon === "EasternOrthodox" ? "Eastern Orthodox" : "Oriental Orthodox"} Christian Bible canon (${entry.testament} Testament, ${entry.group}). Consists of ${entry.chapterCount} chapters.${extraGroup}${entry.editions.length > 1 ? ` Available in ${entry.editions.length} editions: ${entry.editions.map(e => e.editionName).join(", ")}.` : ""}`,
      divisionsName: "Chapter",
      divisionsCount: entry.chapterCount || 1,
      featuredPortions: portions,
      imageUrl,
      imageCaption: `Sacred scripture of ${entry.title} in the ${canon === "EasternOrthodox" ? "Eastern Orthodox" : "Oriental Orthodox"} tradition.`
    };
  });
}

// Global mutable arrays for Orthodox and all Christian books
export const EASTERN_ORTHODOX_CANON_BOOKS: ScriptureBook[] = [];
export const ORIENTAL_ORTHODOX_CANON_BOOKS: ScriptureBook[] = [];

export const ALL_CHRISTIAN_BOOKS: ScriptureBook[] = [
  ...PROTESTANT_CANON_BOOKS,
  ...CATHOLIC_CANON_BOOKS,
  ...EASTERN_ORTHODOX_CANON_BOOKS,
  ...ORIENTAL_ORTHODOX_CANON_BOOKS
];

let onRegistryUpdatedListener: ((christianBooks: ScriptureBook[]) => void) | null = null;

export function registerOrthodoxRegistryListener(cb: (christianBooks: ScriptureBook[]) => void) {
  onRegistryUpdatedListener = cb;
}

/**
 * Loads Eastern Orthodox and Oriental Orthodox books dynamically from fetchCanonBooks(canon),
 * builds the registry entries, updates in-memory arrays and listeners.
 */
export async function loadOrthodoxCanons(): Promise<{
  easternOrthodox: ScriptureBook[];
  orientalOrthodox: ScriptureBook[];
}> {
  try {
    const [eoDocs, ooDocs] = await Promise.all([
      fetchCanonBooks("EasternOrthodox"),
      fetchCanonBooks("OrientalOrthodox")
    ]);

    const eoBooks = buildOrthodoxRegistryFromDocs("EasternOrthodox", eoDocs);
    const ooBooks = buildOrthodoxRegistryFromDocs("OrientalOrthodox", ooDocs);

    EASTERN_ORTHODOX_CANON_BOOKS.length = 0;
    EASTERN_ORTHODOX_CANON_BOOKS.push(...eoBooks);

    ORIENTAL_ORTHODOX_CANON_BOOKS.length = 0;
    ORIENTAL_ORTHODOX_CANON_BOOKS.push(...ooBooks);

    ALL_CHRISTIAN_BOOKS.length = 0;
    ALL_CHRISTIAN_BOOKS.push(
      ...PROTESTANT_CANON_BOOKS,
      ...CATHOLIC_CANON_BOOKS,
      ...EASTERN_ORTHODOX_CANON_BOOKS,
      ...ORIENTAL_ORTHODOX_CANON_BOOKS
    );

    if (onRegistryUpdatedListener) {
      onRegistryUpdatedListener(ALL_CHRISTIAN_BOOKS);
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("scriptures-registry-updated", {
        detail: {
          easternOrthodoxCount: eoBooks.length,
          orientalOrthodoxCount: ooBooks.length
        }
      }));
    }

    return { easternOrthodox: eoBooks, orientalOrthodox: ooBooks };
  } catch (err) {
    console.warn("Could not load Orthodox canons from Firestore:", err);
    return { easternOrthodox: EASTERN_ORTHODOX_CANON_BOOKS, orientalOrthodox: ORIENTAL_ORTHODOX_CANON_BOOKS };
  }
}

