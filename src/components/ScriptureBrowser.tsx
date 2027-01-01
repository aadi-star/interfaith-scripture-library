/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { SCRIPTURE_BOOKS, RELIGION_LABELS, RELIGION_COLORS, UPANISHAD_108_KEYS } from "../scripturesRegistry";
import { ScriptureBook, ReligionType } from "../types";
import { Star, BookOpen, Compass, Sparkles, Headphones, Search, X, Calendar, ArrowRight, Layers, FolderTree, Loader2, ChevronDown, ChevronRight, Info, ExternalLink } from "lucide-react";
import WordOfTheDayComponent from "./WordOfTheDay";
import { ReligiousIcon } from "./ReligiousIcon";
import { GitaFirestoreView, ScriptureBookSelection } from "./GitaFirestoreView";
import { DynamicCanonNavigator } from "./DynamicCanonNavigator";
import { fetchMasterCanonsAndRoute, MasterCanonBook, fetchHebrewBooks, fetchSikhBooks, fetchSikhNitnemPrayers, SikhNitnemMeta, SikhScriptureMeta, fetchGreekMythologyBooks, GREEK_MYTHOLOGY_COLLECTIONS, GreekMythologyBookMeta, fetchMesopotamianMythologyBooks, MESOPOTAMIAN_MYTHOLOGY_COLLECTIONS, MesopotamianMythologyBookMeta, fetchNorseMythologyBooks, NORSE_MYTHOLOGY_COLLECTIONS, NorseMythologyBookMeta, fetchWorldMythologyBooks, WORLD_MYTHOLOGY_COLLECTIONS, WorldMythologyBookMeta, fetchTaoismBooks, TAOISM_COLLECTIONS, TaoismBookMeta, fetchEgyptianMythologyBooks, EGYPTIAN_MYTHOLOGY_COLLECTIONS, EgyptianMythologyBookMeta, fetchZoroastrianismBooks, ZOROASTRIANISM_COLLECTIONS, ZoroastrianBookMeta } from "../firebase";
import { JUDAISM_BOOKS, JUDAISM_PRAYER_BOOKS } from "../data/judaismRegistry";
import { BUDDHISM_BOOKS, isBuddhismMatch } from "../data/buddhismRegistry";
import { JAINISM_BOOKS, JAINISM_GROUPS, isJainismMatch } from "../data/jainismRegistry";
import { ISLAM_DYNAMIC_BOOKS } from "../data/islamRegistry";

const JAIN_GROUP_ORDER: Record<string, number> = {
  "Svetambara Agamas": 1,
  "Jain Narrative and Poetry": 2,
  "Jain Philosophy": 3,
  "Pan-Jain Texts": 4,
  "Digambara Later Works": 5,
  "About Jainism": 6,
  "Jain Inscriptions": 7
};

function getJainLicenseBadge(book: ScriptureBook): { label: string; className: string } {
  const lic = (book.license || "").trim();
  const licLower = lic.toLowerCase();
  const licUpper = lic.toUpperCase();

  if (licLower.startsWith("public domain")) {
    return {
      label: "Public domain",
      className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
    };
  }
  if (licUpper.includes("CC BY-NC-SA")) {
    return {
      label: "CC BY-NC-SA",
      className: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30"
    };
  }
  if (licUpper.includes("UNVERIFIED")) {
    return {
      label: "Rights unverified",
      className: "bg-amber-500/15 text-amber-300 border-amber-500/30"
    };
  }
  if (lic.includes("Non-copyright") || lic.includes("Non-Copyright")) {
    return {
      label: "Non-copyright notice",
      className: "bg-sky-500/15 text-sky-300 border-sky-500/30"
    };
  }
  return {
    label: "See licence",
    className: "bg-white/5 text-slate-300 border-white/15"
  };
}

const HIDDEN_STATIC_PRAYER_KEYS = new Set([
  "islam_prayers",
  "christian_prayers",
  "jewish_prayers",
  "buddhist_prayers",
  "sikh_prayers",
  "jain_prayers"
]);

const JEWISH_PRAYER_GROUPS = [
  "Siddur Ashkenaz",
  "Haggadah",
  "High Holidays",
  "Other Prayers",
  "Piyutim"
] as const;

// Canonical list of the books of the Christian Bible with their chapter counts and common aliases/abbreviations
interface BibleBookMeta {
  name: string;
  index: number;
  chapters: number;
  aliases: string[];
}

const BIBLE_BOOKS: BibleBookMeta[] = [
  // --- OLD TESTAMENT (1 - 39) ---
  { name: "Genesis", index: 1, chapters: 50, aliases: ["gen", "ge", "gn", "genesis"] },
  { name: "Exodus", index: 2, chapters: 40, aliases: ["ex", "exo", "exod", "exodus"] },
  { name: "Leviticus", index: 3, chapters: 27, aliases: ["lev", "le", "lv", "leviticus"] },
  { name: "Numbers", index: 4, chapters: 36, aliases: ["num", "nu", "nm", "nb", "numbers"] },
  { name: "Deuteronomy", index: 5, chapters: 34, aliases: ["deut", "de", "dt", "deuteronomy"] },
  { name: "Joshua", index: 6, chapters: 24, aliases: ["josh", "jos", "jsh", "joshua"] },
  { name: "Judges", index: 7, chapters: 21, aliases: ["judg", "jud", "jdg", "jgs", "judges"] },
  { name: "Ruth", index: 8, chapters: 4, aliases: ["rut", "ru", "ruth"] },
  { name: "1 Samuel", index: 9, chapters: 31, aliases: ["1 sam", "1 samuel", "1sam", "1sa", "1s", "i samuel", "i sam", "i sa", "i s"] },
  { name: "2 Samuel", index: 10, chapters: 24, aliases: ["2 sam", "2 samuel", "2sam", "2sa", "2s", "ii samuel", "ii sam", "ii sa", "ii s"] },
  { name: "1 Kings", index: 11, chapters: 22, aliases: ["1 kings", "1 kgs", "1kgs", "1ki", "1k", "i kings", "i kgs", "i ki", "i k"] },
  { name: "2 Kings", index: 12, chapters: 25, aliases: ["2 kings", "2 kgs", "2kgs", "2ki", "2k", "ii kings", "ii kgs", "ii ki", "ii k"] },
  { name: "1 Chronicles", index: 13, chapters: 29, aliases: ["1 chronicles", "1 chon", "1ch", "1chr", "i chronicles", "i chr", "i ch"] },
  { name: "2 Chronicles", index: 14, chapters: 36, aliases: ["2 chronicles", "2 chon", "2ch", "2chr", "ii chronicles", "ii chr", "ii ch"] },
  { name: "Ezra", index: 15, chapters: 10, aliases: ["ezra", "ezr", "ez"] },
  { name: "Nehemiah", index: 16, chapters: 13, aliases: ["neh", "ne", "nehemiah"] },
  { name: "Esther", index: 17, chapters: 10, aliases: ["esth", "est", "es", "esther"] },
  { name: "Job", index: 18, chapters: 42, aliases: ["job", "jb"] },
  { name: "Psalms", index: 19, chapters: 150, aliases: ["psalm", "ps", "pss", "psa", "psalms"] },
  { name: "Proverbs", index: 20, chapters: 31, aliases: ["proverbs", "prov", "pro", "pr", "prv"] },
  { name: "Ecclesiastes", index: 21, chapters: 12, aliases: ["ecclesiastes", "eccl", "ecc", "ec", "qoheleth"] },
  { name: "Song of Solomon", index: 22, chapters: 8, aliases: ["song of songs", "song", "so", "canticles", "canticle", "song of solomon"] },
  { name: "Isaiah", index: 23, chapters: 66, aliases: ["isaiah", "isa", "is"] },
  { name: "Jeremiah", index: 24, chapters: 52, aliases: ["jeremiah", "jer", "je", "jr"] },
  { name: "Lamentations", index: 25, chapters: 5, aliases: ["lamentations", "lam", "la"] },
  { name: "Ezekiel", index: 26, chapters: 48, aliases: ["ezekiel", "ezek", "eze", "ezk"] },
  { name: "Daniel", index: 27, chapters: 12, aliases: ["daniel", "dan", "da", "dn"] },
  { name: "Hosea", index: 28, chapters: 14, aliases: ["hosea", "hos", "ho"] },
  { name: "Joel", index: 29, chapters: 3, aliases: ["joel", "jl"] },
  { name: "Amos", index: 30, chapters: 9, aliases: ["amos", "am"] },
  { name: "Obadiah", index: 31, chapters: 1, aliases: ["obadiah", "obad", "ob"] },
  { name: "Jonah", index: 32, chapters: 4, aliases: ["jonah", "jon", "jnh"] },
  { name: "Micah", index: 33, chapters: 7, aliases: ["micah", "mic", "mc"] },
  { name: "Nahum", index: 34, chapters: 3, aliases: ["nahum", "nah", "na"] },
  { name: "Habakkuk", index: 35, chapters: 3, aliases: ["habakkuk", "hab", "hb"] },
  { name: "Zephaniah", index: 36, chapters: 3, aliases: ["zephaniah", "zeph", "zep", "zp"] },
  { name: "Haggai", index: 37, chapters: 2, aliases: ["haggai", "hag", "hg"] },
  { name: "Zechariah", index: 38, chapters: 14, aliases: ["zechariah", "zech", "zec", "zc"] },
  { name: "Malachi", index: 39, chapters: 4, aliases: ["malachi", "mal", "ml"] },

  // --- DEUTEROCANONICAL / ORTHODOX BOOKS ---
  { name: "Tobit", index: 101, chapters: 14, aliases: ["tobit", "tob", "tb"] },
  { name: "Judith", index: 102, chapters: 16, aliases: ["judith", "jdt", "jth"] },
  { name: "Wisdom", index: 103, chapters: 19, aliases: ["wisdom", "wis", "wisdom of solomon", "ws"] },
  { name: "Sirach", index: 104, chapters: 51, aliases: ["sirach", "sir", "ecclesiasticus", "ecclus"] },
  { name: "Baruch", index: 105, chapters: 6, aliases: ["baruch", "bar"] },
  { name: "1 Maccabees", index: 106, chapters: 16, aliases: ["1 maccabees", "1 mac", "1macc", "1m", "i maccabees"] },
  { name: "2 Maccabees", index: 107, chapters: 15, aliases: ["2 maccabees", "2 mac", "2macc", "2m", "ii maccabees"] },
  { name: "1 Esdras", index: 108, chapters: 9, aliases: ["1 esdras", "1 esd", "1esd", "i esdras"] },
  { name: "3 Maccabees", index: 109, chapters: 7, aliases: ["3 maccabees", "3 mac", "3macc", "iii maccabees"] },
  { name: "4 Maccabees", index: 110, chapters: 18, aliases: ["4 maccabees", "4 mac", "4macc", "iv maccabees"] },
  { name: "Prayer of Manasseh", index: 111, chapters: 1, aliases: ["prayer of manasseh", "manasseh", "man"] },
  { name: "Psalm 151", index: 112, chapters: 1, aliases: ["psalm 151", "ps 151"] },

  // --- NEW TESTAMENT (40 - 66) ---
  { name: "Matthew", index: 40, chapters: 28, aliases: ["matthew", "matt", "mat", "mt"] },
  { name: "Mark", index: 41, chapters: 16, aliases: ["mark", "mrk", "mk"] },
  { name: "Luke", index: 42, chapters: 24, aliases: ["luke", "luk", "lk"] },
  { name: "John", index: 43, chapters: 21, aliases: ["john", "jhn", "jn"] },
  { name: "Acts", index: 44, chapters: 28, aliases: ["acts", "act", "ac"] },
  { name: "Romans", index: 45, chapters: 16, aliases: ["romans", "rom", "ro", "rm"] },
  { name: "1 Corinthians", index: 46, chapters: 16, aliases: ["1 corinthians", "1 cor", "1cor", "1co", "i corinthians", "i cor", "i co"] },
  { name: "2 Corinthians", index: 47, chapters: 13, aliases: ["2 corinthians", "2 cor", "2cor", "2co", "ii corinthians", "ii cor", "ii co"] },
  { name: "Galatians", index: 48, chapters: 6, aliases: ["galatians", "gal", "ga"] },
  { name: "Ephesians", index: 49, chapters: 6, aliases: ["ephesians", "eph", "ep"] },
  { name: "Philippians", index: 50, chapters: 4, aliases: ["philippians", "phil", "php", "pp"] },
  { name: "Colossians", index: 51, chapters: 4, aliases: ["colossians", "col", "co"] },
  { name: "1 Thessalonians", index: 52, chapters: 5, aliases: ["1 thessalonians", "1 thess", "1 thes", "1thess", "1thes", "1th", "i thessalonians", "i thess", "i thes"] },
  { name: "2 Thessalonians", index: 53, chapters: 3, aliases: ["2 thessalonians", "2 thess", "2 thes", "2thess", "2thes", "2th", "ii thessalonians", "ii thess", "ii thes"] },
  { name: "1 Timothy", index: 54, chapters: 6, aliases: ["1 timothy", "1 tim", "1tim", "1ti", "1t", "i timothy", "i tim", "i ti", "i t"] },
  { name: "2 Timothy", index: 55, chapters: 4, aliases: ["2 timothy", "2 tim", "2tim", "2ti", "2t", "ii timothy", "ii tim", "ii ti", "ii t"] },
  { name: "Titus", index: 56, chapters: 3, aliases: ["titus", "tit", "ti", "tt"] },
  { name: "Philemon", index: 57, chapters: 1, aliases: ["philemon", "philem", "phm", "pm"] },
  { name: "Hebrews", index: 58, chapters: 13, aliases: ["hebrews", "heb", "he"] },
  { name: "James", index: 59, chapters: 5, aliases: ["james", "jas", "jm"] },
  { name: "1 Peter", index: 60, chapters: 5, aliases: ["1 peter", "1 pet", "1pet", "1pe", "1p", "i peter", "i pet", "i pe", "i p"] },
  { name: "2 Peter", index: 61, chapters: 3, aliases: ["2 peter", "2 pet", "2pet", "2pe", "2p", "ii peter", "ii pet", "ii pe", "ii p"] },
  { name: "1 John", index: 62, chapters: 5, aliases: ["1 john", "1 jhn", "1 jn", "1j", "i john", "i jhn", "i jn", "i j"] },
  { name: "2 John", index: 63, chapters: 1, aliases: ["2 john", "2 jhn", "2 jn", "2j", "ii john", "ii jhn", "ii jn", "ii j"] },
  { name: "3 John", index: 64, chapters: 1, aliases: ["3 john", "3 jhn", "3 jn", "3j", "iii john", "iii jhn", "iii jn", "iii j"] },
  { name: "Jude", index: 65, chapters: 1, aliases: ["jude", "jud"] },
  { name: "Revelation", index: 66, chapters: 22, aliases: ["revelation", "rev", "re", "rv", "apocalypse"] }
];

export function matchBook(prefix?: string, bookPart?: string): BibleBookMeta | undefined {
  const normBookPart = (bookPart || "").trim().toLowerCase();
  const standardizedPrefix = prefix ? (
    prefix.toLowerCase()
      .replace(/^1st$/, "1")
      .replace(/^2nd$/, "2")
      .replace(/^3rd$/, "3")
  ) : "";

  // Combine space-separated prefix and book part
  const fullSearch = (standardizedPrefix ? standardizedPrefix + " " : "") + normBookPart;
  const target = fullSearch.trim().replace(/\s+/g, " ");

  return BIBLE_BOOKS.find((b) => {
    return b.name.toLowerCase() === target || b.aliases.includes(target);
  });
}

export function getBookImage(book: ScriptureBook): { url: string; caption: string } {
  // Curated premium repositories representing official symbols, photo library assets, and pristine photography
  switch (book.key) {
    case "bhagavad_gita":
      return {
        url: "https://images.unsplash.com/photo-1615672924033-f111815e9ff0?auto=format&fit=crop&w=600&q=80",
        caption: "The sovereign sculpture of Lord Krishna playing his divine reed flute, representing the supreme teacher and guiding philosopher of the Gita."
      };
    case "ramayana":
      return {
        url: "https://images.unsplash.com/photo-1561361513-2d000a50f0db?auto=format&fit=crop&w=600&q=80",
        caption: "Gilded representation of Lord Rama, representing the path of righteousness and moral epics of the Ramayana."
      };
    case "upanishads":
      return {
        url: "https://images.unsplash.com/photo-1604881990409-b9f246db39da?auto=format&fit=crop&w=600&q=80",
        caption: "Traditional sacred OM symbol detailing nature and self, seeking non-dual Upanishadic truth."
      };
    case "quran":
      return {
        url: "https://image.shutterstock.com/image-photo/blue-mosque-sultan-ahmet-istanbul-260nw-1718228394.jpg",
        caption: "Symmetrical mosque domes and vaulted interiors, representing the divine cosmic order and the balance of Quranic wisdom."
      };
    case "hadith_bukhari":
      return {
        url: "https://image.shutterstock.com/image-photo/open-bible-holy-book-ancient-260nw-1830639521.jpg",
        caption: "Pristine detail of an illuminated sacred calligraphy book, symbolizing the preserved oral transmission and codification of Hadith."
      };
    case "bible_nt":
      return {
        url: "https://pluralism.org/files/pluralism/files/symbols/cross.png",
        caption: "The sacred Christian Cross, representing eternal grace, resurrection hope, and divine reconciliation in the New Testament."
      };
    case "bible_ot":
      return {
        url: "https://image.shutterstock.com/image-photo/interior-medieval-gothic-cathedral-glowing-260nw-2101348821.jpg",
        caption: "Gothic rose stained-glass windows filtering heavenly light in old stone arches, illustrating sacred stories of the covenants."
      };
    case "torah":
    case "tanakh":
      return {
        url: "https://pluralism.org/files/pluralism/files/symbols/star-of-david.png",
        caption: "The Magen David (Star of David) representing the shield, protective covenant, and enduring heritage of Israel."
      };
    case "talmud":
      return {
        url: "https://image.shutterstock.com/image-photo/western-wall-wailing-jerusalem-israel-260nw-1913988229.jpg",
        caption: "The historic limestone Western Wall in Jerusalem, where generations tuck written prayer petitions into ancient ashlar block seams."
      };
    case "dhammapada":
      return {
        url: "https://pluralism.org/files/pluralism/files/symbols/dharmawheel.png",
        caption: "The eight-spoked Buddhist Dharma Wheel (Dharmachakra), representing the Noble Path of cessation of suffering."
      };
    case "heart_sutra":
      return {
        url: "https://pluralism.org/files/pluralism/files/symbols/dharmawheel.png",
        caption: "The sacred Dharma Wheel, symbolizing transcendent wisdom and the realization of emptiness (Sunyata)."
      };
    case "guru_granth":
    case "kabit_savaiye_bhai_gurdas":
      return {
        url: "https://www.worldreligionsphotolibrary.com/images/gallery/harmandir_sahib_amritsar.jpg",
        caption: "The absolute radiance of Sri Harmandir Sahib (the Golden Temple) reflecting in the Pool of Nectar under starlight."
      };
    case "norse_myth_poetic-edda":
      return {
        url: "https://images.unsplash.com/photo-1608988220025-a74ef43d463e?auto=format&fit=crop&w=600&q=80",
        caption: "Ancestral runestones and cold high cliffs under starlight, evoking the Old Norse mythological and heroic poems of the Poetic Edda."
      };
    case "norse_myth_prose-edda":
      return {
        url: "https://images.unsplash.com/photo-1518241353330-0f7941c2d9b5?auto=format&fit=crop&w=600&q=80",
        caption: "A rustic medieval drinking horn resting on weathered slate, evoking the halls of Valhalla and poetic lore of the Prose Edda."
      };
    case "world_myth_kojiki":
      return {
        url: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=600&q=80",
        caption: "Sacred Torii gate standing majestically in quiet morning waters under a soft pink sky, symbolizing Shinto harmony with all spirits of nature."
      };
    case "greek_myth_odyssey":
      return {
        url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80",
        caption: "Glistening canvas sails guiding a classic ship across deep blue Hellenic seas."
      };
    case "greek_myth_argonautica":
      return {
        url: "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=600&q=80",
        caption: "Deep Aegean waters evoking the voyage of Jason and the Argonauts in quest of the Golden Fleece."
      };
    case "greek_myth_theogony":
      return {
        url: "https://images.unsplash.com/photo-1564399579883-451a5d44ff08?auto=format&fit=crop&w=600&q=80",
        caption: "Classical Greek marble sculpture and temple columns."
      };
    case "greek_myth_works-and-days":
      return {
        url: "https://images.unsplash.com/photo-1447752875215-b2761acb3c5d?auto=format&fit=crop&w=600&q=80",
        caption: "Golden fields symbolizing labor, seasons, and daily life."
      };
    case "greek_myth_homeric-hymns":
      return {
        url: "https://images.unsplash.com/photo-1533158326339-7f3cf2404354?auto=format&fit=crop&w=600&q=80",
        caption: "Classical Greek Doric columns and ancient sanctuary architecture."
      };
    case "greek_myth_orphic-hymns":
      return {
        url: "https://images.unsplash.com/photo-1507652313519-d4e9174996dd?auto=format&fit=crop&w=600&q=80",
        caption: "Rising smoke and serene sanctuary light evoking the ritual fumigations of the Orphic Hymns."
      };
    case "greek_myth_bibliotheca":
      return {
        url: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=600&q=80",
        caption: "Ancient library shelves preserving classical Greek mythological scholarship."
      };
    case "mahabharata":
      return {
        url: "https://images.unsplash.com/photo-1615672924033-f111815e9ff0?auto=format&fit=crop&w=600&q=80",
        caption: "Traditional depictions of sages, seekers, and scholars gathering to learn the duties and moral struggles of the Mahabharata."
      };
    case "mesopotamian_myth_gilgamesh":
      return {
        url: "https://images.unsplash.com/photo-1533158326339-7f3cf2404354?auto=format&fit=crop&w=600&q=80",
        caption: "Stately towering columns and ancient foundations, representing the epic history and achievements of King Gilgamesh."
      };
    case "mesopotamian_myth_enuma-elish":
      return {
        url: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=600&q=80",
        caption: "Ancient cosmic imagery evoking the Babylonian creation epic Enūma Eliš."
      };
    case "mesopotamian_myth_descent-of-ishtar":
      return {
        url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=600&q=80",
        caption: "Dimly lit ancient arched gates evoking Ishtar's descent through the seven gates of the underworld."
      };
    case "greek_myth_iliad":
      return {
        url: "https://images.unsplash.com/photo-1531572753726-0fd02dd4245c?auto=format&fit=crop&w=600&q=80",
        caption: "Classic Greek Doric columns and ancient temple lines standing through history, representing heroic epics of Ilium."
      };
    case "journey_west":
      return {
        url: "https://www.worldreligionsphotolibrary.com/images/gallery/epics-pilgrim-journey-monk.jpg",
        caption: "An epic pilgrimage across rugged ranges, representing the historic and mythological journey of Xuanzang to obtain sacred scriptures."
      };
    case "rigveda":
      return {
        url: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=600&q=80",
        caption: "The sacred fire of Agni rising with chants from a Havan fire altar, representing Rigvedic daily solar devotion."
      };
    case "yajurveda":
      return {
        url: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=600&q=80",
        caption: "A dynamic Vedic fire yajna altar ceremony, representing the ritual coordination and active fire offerings of the Yajurveda."
      };
    case "samaveda":
      return {
        url: "https://images.unsplash.com/photo-1604881990409-b9f246db39da?auto=format&fit=crop&w=600&q=80",
        caption: "The Supreme OM (Aum) Resonance, representing the musical sound-soul of the majestic Samavedic chants."
      };
    case "atharvaveda":
      return {
        url: "https://images.unsplash.com/photo-1604881990409-b9f246db39da?auto=format&fit=crop&w=600&q=80",
        caption: "Glowing OM symbol, denoting the herbal cures, environmental preservation, and daily chants of the Atharvaveda."
      };
    case "lalitavistara":
      return {
        url: "https://pluralism.org/files/pluralism/files/symbols/dharmawheel.png",
        caption: "The sacred Dharma Wheel (Dharmachakra) from pluralism archives, representing the Buddhist path to deep awakening and cessation of suffering."
      };
    case "gospel_of_jesus_christ":
      return {
        url: "https://pluralism.org/files/pluralism/files/symbols/cross.png",
        caption: "The pristine Christian Cross, representing eternal grace, redemption, and reconciliation."
      };
    case "hindu_prayers":
      return {
        url: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=600&q=80",
        caption: "Vedic Fire Ceremony (Yajna), representing sacred offerings and the divine light of hymns."
      };
    case "islam_prayers":
      return {
        url: "https://www.worldreligionsphotolibrary.com/images/gallery/makkah_kaaba_dome.jpg",
        caption: "The holy Kaaba at Mecca, from world religion collections, representing the center of prayer orbits."
      };
    case "christian_prayers":
      return {
        url: "https://image.shutterstock.com/image-photo/candles-burning-front-holy-cross-260nw-1915903912.jpg",
        caption: "Devotional candles burning in front of the Holy Cross, representing quiet prayers and chants."
      };
    case "jewish_prayers":
      return {
        url: "https://pluralism.org/files/pluralism/files/symbols/star-of-david.png",
        caption: "The beautiful Star of David (Magen David) from world religion databases, representing the protection and covenant of Israel."
      };
    case "buddhist_prayers":
      return {
        url: "https://pluralism.org/files/pluralism/files/symbols/dharmawheel.png",
        caption: "The pristine Dharma Wheel (Dharmachakra) representing the Noble Path which leads to supreme peace."
      };
    case "sikh_prayers":
      return {
        url: "https://pluralism.org/files/pluralism/files/symbols/khanda.png",
        caption: "The sacred Khanda symbol from pluralism databases, representing the basic pillars of Sikhism."
      };
    case "jain_prayers":
      return {
        url: "https://www.worldreligionsphotolibrary.com/images/gallery/jainism_ranakpur_pillars.jpg",
        caption: "The white carved marble columns of Ranakpur Jain Temples, representing absolute non-violence (Ahimsa)."
      };
    default: {
      // Pattern-based mapping for any custom registry books to ensure fallback to premium repositories
      const r = (book.religion || "").toLowerCase();
      const k = (book.key || "").toLowerCase();
      
      // Use explicitly defined Shutterstock URLs first if present in registry
      if (book.imageUrl && book.imageUrl.includes("shutterstock.com")) {
        return { url: book.imageUrl, caption: book.imageCaption || "Canonical visualization representation." };
      }

      if (k.includes("gita") || k.includes("krishna") || k.includes("vishnu") || k.includes("matsya") || k.includes("kurma") || k.includes("vamana") || k.includes("garuda") || k.includes("bhagavata") || k.includes("narasingha") || k.includes("narasimha") || k.includes("sanatkumar") || k.includes("bhargava")) {
        return {
          url: "https://images.unsplash.com/photo-1615672924033-f111815e9ff0?auto=format&fit=crop&w=600&q=80",
          caption: book.imageCaption || "Sovereign illustration of Lord Krishna playing his divine flute, representing Bhakti."
        };
      }
      if (k.includes("shiva") || k.includes("kailash") || k.includes("linga") || k.includes("nandi") || k.includes("durvasa") || k.includes("skanda") || k.includes("nila") || k.includes("rakshasa")) {
        return {
          url: "https://images.unsplash.com/photo-1609137144813-94c632616238?auto=format&fit=crop&w=600&q=80",
          caption: book.imageCaption || "Sovereign rendering of Lord Shiva meditating peacefully against Mount Kailash peaks."
        };
      }
      if (k.includes("veda") || k.includes("fire") || k.includes("yajna") || k.includes("havan") || k.includes("agni") || k.includes("surya") || k.includes("samba") || k.includes("kapila") || k.includes("parashara") || k.includes("saur")) {
        return {
          url: "https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=600&q=80",
          caption: book.imageCaption || "Traditional Vedic Fire Ceremony (Yajna), representing sacred offerings and the light of hymns."
        };
      }
      if (k.includes("devi") || k.includes("chandi") || k.includes("kali") || k.includes("shakti") || k.includes("mata") || k.includes("brahmaddhar") || k.includes("brihad")) {
        return {
          url: "https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=600&q=80",
          caption: book.imageCaption || "Sovereign illustration representing the protective divine weapons and armor of Goddess Durga."
        };
      }
      if (k.includes("ganesh") || k.includes("mudgala")) {
        return {
          url: "https://images.unsplash.com/photo-1604881990409-b9f246db39da?auto=format&fit=crop&w=600&q=80",
          caption: book.imageCaption || "The sacred sound representation of Lord Ganesha, remover of all obstacles."
        };
      }
      if (r === "hinduism") {
        return {
          url: "https://images.unsplash.com/photo-1604881990409-b9f246db39da?auto=format&fit=crop&w=600&q=80",
          caption: book.imageCaption || "The Supreme OM (Aum) Resonance, representing the source of cosmic vibration and Brahman."
        };
      }
      if (r === "islam") {
        if (k.includes("mecca")) {
          return {
            url: "https://www.worldreligionsphotolibrary.com/images/gallery/makkah_kaaba_dome.jpg",
            caption: book.imageCaption || "The holy Kaaba at Mecca, from world religion collections."
          };
        }
        return {
          url: "https://image.shutterstock.com/image-photo/blue-mosque-sultan-ahmet-istanbul-260nw-1718228394.jpg",
          caption: book.imageCaption || "The historic Sultan Ahmed Mosque domes under a peaceful sky."
        };
      }
      if (r === "christianity") {
        if (k.includes("cross")) {
          return {
            url: "https://pluralism.org/files/pluralism/files/symbols/cross.png",
            caption: book.imageCaption || "The sacred Christian Cross, representing eternal grace and reconciliation."
          };
        }
        return {
          url: "https://image.shutterstock.com/image-photo/interior-medieval-gothic-cathedral-glowing-260nw-2101348821.jpg",
          caption: book.imageCaption || "Stained glass of an ancient cathedral, casting red and blue light patterns."
        };
      }
      if (r === "judaism" || (book as any).faith === "Judaism" || k.startsWith("jewish_prayer_")) {
        return {
          url: "https://image.shutterstock.com/image-photo/western-wall-wailing-jerusalem-israel-260nw-1913988229.jpg",
          caption: book.imageCaption || "The limestone courses of the Western Wall in Jerusalem, representing centuries of prayer and covenant."
        };
      }
      if (r === "buddhism") {
        return {
          url: "https://pluralism.org/files/pluralism/files/symbols/dharmawheel.png",
          caption: book.imageCaption || "The Pristine Dharma Wheel (Dharmachakra), representing the Noble Eightfold Path."
        };
      }
      if (r === "jainism") {
        return {
          url: "https://www.worldreligionsphotolibrary.com/images/gallery/jainism_ranakpur_pillars.jpg",
          caption: book.imageCaption || "Intricate white carved marble columns of Ranakpur Jain Temples, representing Ahimsa."
        };
      }
      if (r === "sikhism") {
        return {
          url: "https://pluralism.org/files/pluralism/files/symbols/khanda.png",
          caption: book.imageCaption || "The sacred Sikh Khanda symbol, representing the fundamental pillars of Sikhism."
        };
      }
      
      if (book.imageUrl) {
        return { url: book.imageUrl, caption: book.imageCaption || "Canonical visualization representation." };
      }
      return {
        url: "https://image.shutterstock.com/image-photo/open-bible-holy-book-ancient-260nw-1830639521.jpg",
        caption: "An open sacred book reflecting detailed calligraphic texts, representing the shared literary lineage of human wisdom."
      };
    }
  }
}

interface ScriptureBrowserProps {
  onSelectBook: (book: ScriptureBook, portionRef?: string, isAudioMode?: boolean) => void;
  onNavigateToTab?: (tab: string) => void;
  selectedReligion?: ReligionType | "all";
  onSelectReligion?: (religion: ReligionType | "all") => void;
  customImages?: { [key: string]: string };
  favorites?: any[];
  onToggleFavorite?: (book: ScriptureBook) => Promise<void>;
  onOpenManageBookmarks?: () => void;
}

export default function ScriptureBrowser({ 
  onSelectBook, 
  onNavigateToTab,
  selectedReligion: controlledReligion,
  onSelectReligion: controlledOnSelectReligion,
  customImages = {},
  favorites = [],
  onToggleFavorite,
  onOpenManageBookmarks
}: ScriptureBrowserProps) {
  const resolveBookImage = (b: ScriptureBook) => {
    if (customImages && customImages[b.key]) {
      return {
        url: customImages[b.key],
        caption: b.imageCaption || `Customized cover illustration for ${b.title}.`
      };
    }
    return getBookImage(b);
  };

  const [localSelectedReligion, setLocalSelectedReligion] = useState<ReligionType | "all">("all");
  const selectedReligion = controlledReligion !== undefined ? controlledReligion : localSelectedReligion;
  const setSelectedReligion = (religion: ReligionType | "all") => {
    if (controlledOnSelectReligion) {
      controlledOnSelectReligion(religion);
    } else {
      setLocalSelectedReligion(religion);
    }
  };
  const [searchQuery, setSearchQuery] = useState("");
  const [lightboxBook, setLightboxBook] = useState<ScriptureBook | null>(null);

  // Dynamic Master Canons state from Firestore (interfaith-108)
  const [masterCanons, setMasterCanons] = useState<MasterCanonBook[]>([]);
  const [activeDynamicBook, setActiveDynamicBook] = useState<MasterCanonBook | null>(null);
  const [loadingCanons, setLoadingCanons] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    async function loadMasterCanons() {
      setLoadingCanons(true);
      try {
        const res = await fetchMasterCanonsAndRoute();
        if (isMounted && res && res.allCanons) {
          setMasterCanons(res.allCanons);
        }
      } catch (err) {
        console.warn("Notice: Could not load master canons from Firestore:", err);
      } finally {
        if (isMounted) setLoadingCanons(false);
      }
    }
    loadMasterCanons();
    return () => { isMounted = false; };
  }, []);

  // Dynamic Jewish Prayer Books state from Firestore (Holy Scripture Books / Prayers / Judaism)
  const [jewishPrayerBooks, setJewishPrayerBooks] = useState<ScriptureBook[]>([]);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({
    "Siddur Ashkenaz": false,
    "Haggadah": true,
    "High Holidays": true,
    "Other Prayers": true,
    "Piyutim": true
  });

  useEffect(() => {
    let isMounted = true;
    async function loadJewishPrayers() {
      try {
        const raw = await fetchHebrewBooks(["Holy Scripture Books", "Prayers", "Judaism"]);
        if (isMounted && raw && raw.length > 0) {
          const mapped: ScriptureBook[] = raw.map((b: any) => ({
            key: `jewish_prayer_${b.id}`,
            title: b.name || b.book_title || b.id,
            originalTitle: b.hebrew_title || "",
            religion: "prayers" as ReligionType,
            faith: "Judaism",
            description: b.credit
              ? `Traditional Jewish liturgical prayer collection (${b.group || "Liturgy"}). ${b.credit}`
              : `Traditional Jewish prayer collection (${b.group || "Liturgy"}) in Hebrew.`,
            divisionsCount: Number(b.chapterCount) || 1,
            divisionsName: "Prayer",
            group: b.group,
            order: Number(b.order) || 0,
            hebrewSource: {
              basePath: ["Holy Scripture Books", "Prayers", "Judaism"],
              docId: b.id
            },
            docId: b.id,
            featuredPortions: []
          }));
          setJewishPrayerBooks(mapped);
        }
      } catch (err) {
        console.warn("Notice: Could not load Jewish prayer books from Firestore:", err);
      }
    }
    loadJewishPrayers();
    return () => { isMounted = false; };
  }, []);

  // Dynamic Sikhism Scripture metadata & Nitnem Prayers from Firestore
  // Path: Holy Scripture Books / Sikhism / Scriptures (4 docs) & Nitnem (6 docs)
  const [sikhBookMetaMap, setSikhBookMetaMap] = useState<Record<string, SikhScriptureMeta>>({});
  const [sikhNitnemPrayers, setSikhNitnemPrayers] = useState<ScriptureBook[]>([]);
  const [collapsedNitnemTimes, setCollapsedNitnemTimes] = useState<Record<string, boolean>>({});
  const [prayerReligionFilter, setPrayerReligionFilter] = useState<string>("all");

  useEffect(() => {
    let isMounted = true;
    async function loadSikhMetadata() {
      try {
        const [booksMeta, nitnemMeta] = await Promise.all([
          fetchSikhBooks(),
          fetchSikhNitnemPrayers()
        ]);
        if (!isMounted) return;
        if (booksMeta && booksMeta.length > 0) {
          const map: Record<string, SikhScriptureMeta> = {};
          for (const m of booksMeta) {
            map[m.docId] = m;
          }
          setSikhBookMetaMap(map);
        }
        if (nitnemMeta && nitnemMeta.length > 0) {
          const sorted = [...nitnemMeta].sort((a: SikhNitnemMeta, b: SikhNitnemMeta) => (Number(a.order) || 0) - (Number(b.order) || 0));
          const mapped: ScriptureBook[] = sorted.map((p: SikhNitnemMeta) => ({
            key: `sikh_nitnem_${p.docId}`,
            docId: p.docId,
            title: p.title,
            originalTitle: "",
            religion: "prayers" as ReligionType,
            faith: "Sikhism",
            tradition: "Sikhism",
            language: "Punjabi (Gurmukhi)",
            group: p.time,
            order: Number(p.order) || 0,
            description: `Nitnem daily Sikh prayer (${p.time})${p.source ? ` — Source: ${p.source}.` : "."}`,
            divisionsName: "Prayer",
            divisionsCount: 1,
            chapterCount: 1,
            credit: p.source || "Shabad OS",
            sikhSource: {
              kind: "nitnem",
              docId: p.docId,
              time: p.time,
              order: Number(p.order) || 0,
              totalVerses: p.totalVerses
            },
            featuredPortions: []
          }));
          setSikhNitnemPrayers(mapped);
        }
      } catch (err) {
        console.warn("Notice: Could not load Sikhism metadata from Firestore:", err);
      }
    }
    loadSikhMetadata();
    return () => { isMounted = false; };
  }, []);

  // Dynamic Greek Mythology books from Firestore
  // Path: Holy Scripture Books / Greek Mythology / {"Gods and Cosmos" | "Hymns"} / {docId}
  const [greekMythologyBooks, setGreekMythologyBooks] = useState<ScriptureBook[]>([]);
  const [greekMythLoading, setGreekMythLoading] = useState<boolean>(false);
  const [greekMythCollectionFilter, setGreekMythCollectionFilter] = useState<string>("all");

  useEffect(() => {
    let isMounted = true;
    async function loadGreekMythology() {
      setGreekMythLoading(true);
      try {
        const raw = await fetchGreekMythologyBooks();
        if (!isMounted || !raw) return;
        const mapped: ScriptureBook[] = raw.map((b: GreekMythologyBookMeta) => {
          const isHymns = b.collection === "Hymns";
          const isEpics = b.collection === "Epics";
          const isEnglishOnly = b.slug === "orphic-hymns";
          const unitSingular = isHymns ? "hymn" : isEpics ? "book" : "chapter";
          const unitPlural = isHymns ? "hymns" : isEpics ? "books" : "chapters";
          return {
            key: `greek_myth_${b.slug || b.docId}`,
            docId: b.docId,
            slug: b.slug,
            title: b.title,
            originalTitle: "",
            religion: "greek_mythology" as ReligionType,
            faith: "Greek Mythology",
            tradition: "Greek Mythology",
            language: isEnglishOnly ? "English" : "Ancient Greek & English",
            collection: b.collection,
            group: b.collection,
            order: Number(b.number) || 999,
            description: isEnglishOnly
              ? `${b.collection} — ${b.chapterCount} ${b.chapterCount === 1 ? unitSingular : unitPlural} in English translation.`
              : `${b.collection} — ${b.chapterCount} ${b.chapterCount === 1 ? unitSingular : unitPlural} in Ancient Greek with English translation.`,
            divisionsName: isHymns ? "Hymn" : isEpics ? "Book" : "Chapter",
            divisionsCount: b.chapterCount,
            chapterCount: b.chapterCount,
            divisionLabels: b.chapterTitles,
            translator: b.translator,
            credit: b.source,
            license: b.license,
            sourceVersion: b.source,
            greekSource: {
              collection: b.collection,
              docId: b.docId,
              chapterCount: b.chapterCount,
              translator: b.translator,
              source: b.source,
              license: b.license,
              alignment: b.alignment,
              slug: b.slug,
              number: b.number
            },
            featuredPortions: []
          };
        });
        setGreekMythologyBooks(mapped);
      } catch (err) {
        console.warn("Notice: Could not load Greek Mythology books from Firestore:", err);
      } finally {
        if (isMounted) setGreekMythLoading(false);
      }
    }
    loadGreekMythology();
    return () => { isMounted = false; };
  }, []);

  // Dynamic Mesopotamian Mythology books from Firestore
  // Path: Holy Scripture Books / Mesopotamian Mythology / {"Creation" | "Heroes" | "Underworld" | "Prayers and Incantations"} / {docId}
  const [mesopotamianMythologyBooks, setMesopotamianMythologyBooks] = useState<ScriptureBook[]>([]);
  const [mesopotamianMythLoading, setMesopotamianMythLoading] = useState<boolean>(false);
  const [mesopotamianMythCollectionFilter, setMesopotamianMythCollectionFilter] = useState<string>("all");

  useEffect(() => {
    let isMounted = true;
    async function loadMesopotamianMythology() {
      setMesopotamianMythLoading(true);
      try {
        const raw = await fetchMesopotamianMythologyBooks();
        if (!isMounted || !raw) return;
        const mapped: ScriptureBook[] = raw.map((b: MesopotamianMythologyBookMeta) => {
          const isUnderworld = b.collection === "Underworld";
          const isPrayersBook = b.slug === "lifting-of-the-hand";
          const isPrayersCol = b.collection === "Prayers and Incantations";
          const unitSingular = isPrayersBook ? "prayer" : (isUnderworld || isPrayersCol) ? "chapter" : "tablet";
          const unitPlural = isPrayersBook ? "prayers" : (isUnderworld || isPrayersCol) ? "chapters" : "tablets";
          return {
            key: `mesopotamian_myth_${b.slug || b.docId}`,
            docId: b.docId,
            slug: b.slug,
            title: b.title,
            originalTitle: "",
            religion: "mesopotamian_mythology" as ReligionType,
            faith: "Mesopotamian Mythology",
            tradition: "Mesopotamian Mythology",
            language: "English",
            collection: b.collection,
            group: b.collection,
            order: Number(b.number) || 999,
            description: `${b.collection} — ${b.chapterCount} ${b.chapterCount === 1 ? unitSingular : unitPlural} in English translation.`,
            divisionsName: isPrayersBook ? "Prayer" : (isUnderworld || isPrayersCol) ? "Chapter" : "Tablet",
            divisionsCount: b.chapterCount,
            chapterCount: b.chapterCount,
            divisionLabels: b.chapterTitles,
            translator: b.translator,
            credit: b.source,
            license: b.license,
            sourceVersion: b.source,
            mesopotamianSource: {
              collection: b.collection,
              docId: b.docId,
              chapterCount: b.chapterCount,
              translator: b.translator,
              source: b.source,
              license: b.license,
              slug: b.slug,
              number: b.number,
              coverage: b.coverage
            },
            featuredPortions: []
          };
        });
        setMesopotamianMythologyBooks(mapped);
      } catch (err) {
        console.warn("Notice: Could not load Mesopotamian Mythology books from Firestore:", err);
      } finally {
        if (isMounted) setMesopotamianMythLoading(false);
      }
    }
    loadMesopotamianMythology();
    return () => { isMounted = false; };
  }, []);

  // Dynamic Norse Mythology books from Firestore
  // Path: Holy Scripture Books / Norse Mythology / {"The Eddas"} / {docId}
  const [norseMythologyBooks, setNorseMythologyBooks] = useState<ScriptureBook[]>([]);
  const [norseMythLoading, setNorseMythLoading] = useState<boolean>(false);
  const [norseMythCollectionFilter, setNorseMythCollectionFilter] = useState<string>("all");

  useEffect(() => {
    let isMounted = true;
    async function loadNorseMythology() {
      setNorseMythLoading(true);
      try {
        const raw = await fetchNorseMythologyBooks();
        if (!isMounted || !raw) return;
        const mapped: ScriptureBook[] = raw.map((b: NorseMythologyBookMeta) => {
          const isPartGrouped = b.chapterGroupLabel === "Part";
          const unitSingular = isPartGrouped ? "chapter" : "poem";
          const unitPlural = isPartGrouped ? "chapters" : "poems";
          return {
            key: `norse_myth_${b.slug || b.docId}`,
            docId: b.docId,
            slug: b.slug,
            title: b.title,
            originalTitle: "",
            religion: "norse_mythology" as ReligionType,
            faith: "Norse Mythology",
            tradition: "Norse Mythology",
            language: isPartGrouped ? "English" : "Old Norse & English",
            collection: b.collection,
            group: b.collection,
            order: Number(b.number) || 999,
            description: isPartGrouped
              ? `${b.collection} — ${b.chapterCount} ${b.chapterCount === 1 ? unitSingular : unitPlural} in English translation, grouped by part.`
              : `${b.collection} — ${b.chapterCount} ${b.chapterCount === 1 ? unitSingular : unitPlural} in Old Norse with English translation, grouped by mythological and heroic cycles.`,
            divisionsName: isPartGrouped ? "Chapter" : "Poem",
            divisionsCount: b.chapterCount,
            chapterCount: b.chapterCount,
            divisionLabels: b.chapterTitles,
            translator: b.translator,
            credit: b.source,
            license: b.license,
            sourceVersion: b.source,
            norseSource: {
              collection: b.collection,
              docId: b.docId,
              chapterCount: b.chapterCount,
              translator: b.translator,
              source: b.source,
              license: b.license,
              coverage: b.coverage,
              slug: b.slug,
              number: b.number,
              chapterGroupLabel: b.chapterGroupLabel,
              chapterGroups: b.chapterGroups
            },
            featuredPortions: []
          };
        });
        setNorseMythologyBooks(mapped);
      } catch (err) {
        console.warn("Notice: Could not load Norse Mythology books from Firestore:", err);
      } finally {
        if (isMounted) setNorseMythLoading(false);
      }
    }
    loadNorseMythology();
    return () => { isMounted = false; };
  }, []);

  // Dynamic World Mythology & Epics books from Firestore
  // Path: Holy Scripture Books / World Mythology & Epics / {"Shinto"} / {docId}
  const [worldMythologyBooks, setWorldMythologyBooks] = useState<ScriptureBook[]>([]);
  const [worldMythLoading, setWorldMythLoading] = useState<boolean>(false);
  const [worldMythCollectionFilter, setWorldMythCollectionFilter] = useState<string>("all");

  useEffect(() => {
    let isMounted = true;
    async function loadWorldMythology() {
      setWorldMythLoading(true);
      try {
        const raw = await fetchWorldMythologyBooks();
        if (!isMounted || !raw) return;
        const mapped: ScriptureBook[] = raw.map((b: WorldMythologyBookMeta) => {
          const isEnglishOnly = b.slug === "kojiki";
          return {
            key: `world_myth_${b.slug || b.docId}`,
            docId: b.docId,
            slug: b.slug,
            title: b.title,
            originalTitle: "",
            religion: "world_mythology_epics" as ReligionType,
            faith: "World Mythology & Epics",
            tradition: "World Mythology & Epics",
            language: isEnglishOnly ? "English" : "English",
            collection: b.collection,
            group: b.collection,
            order: Number(b.number) || 999,
            description: `${b.collection} — ${b.chapterCount} ${b.chapterCount === 1 ? "chapter" : "chapters"} in English translation, grouped by ${b.chapterGroupLabel.toLowerCase()}.`,
            divisionsName: "Chapter",
            divisionsCount: b.chapterCount,
            chapterCount: b.chapterCount,
            divisionLabels: b.chapterTitles,
            translator: b.translator,
            credit: b.source,
            license: b.license,
            sourceVersion: b.source,
            worldMythSource: {
              collection: b.collection,
              docId: b.docId,
              chapterCount: b.chapterCount,
              translator: b.translator,
              source: b.source,
              license: b.license,
              slug: b.slug,
              number: b.number,
              chapterGroupLabel: b.chapterGroupLabel,
              chapterGroups: b.chapterGroups
            },
            featuredPortions: []
          };
        });
        setWorldMythologyBooks(mapped);
      } catch (err) {
        console.warn("Notice: Could not load World Mythology & Epics books from Firestore:", err);
      } finally {
        if (isMounted) setWorldMythLoading(false);
      }
    }
    loadWorldMythology();
    return () => { isMounted = false; };
  }, []);

  // Dynamically load Taoism books metadata from Firestore (Holy Scripture Books / Taoism / {collection})
  const [taoismBooks, setTaoismBooks] = useState<ScriptureBook[]>([]);
  const [taoismLoading, setTaoismLoading] = useState<boolean>(false);
  const [taoismCollectionFilter, setTaoismCollectionFilter] = useState<string>("all");

  useEffect(() => {
    let isMounted = true;
    async function loadTaoism() {
      setTaoismLoading(true);
      try {
        const raw = await fetchTaoismBooks();
        if (!isMounted || !raw) return;
        const mapped: ScriptureBook[] = raw.map((b: TaoismBookMeta) => ({
          key: `taoism_${b.slug || b.docId}`,
          docId: b.docId,
          slug: b.slug,
          title: b.title,
          originalTitle: "",
          religion: "taoism" as ReligionType,
          faith: "Taoism",
          tradition: "Taoism",
          language: "English",
          collection: b.collection,
          group: b.collection,
          order: Number(b.number) || 999,
          description: `${b.collection} — ${b.chapterCount} ${b.chapterCount === 1 ? "chapter" : "chapters"} in English translation, grouped by ${b.chapterGroupLabel.toLowerCase()}.`,
          divisionsName: "Chapter",
          divisionsCount: b.chapterCount,
          chapterCount: b.chapterCount,
          divisionLabels: b.chapterTitles,
          translator: b.translator,
          credit: b.source,
          license: b.license,
          sourceVersion: b.source,
          taoismSource: {
            collection: b.collection,
            docId: b.docId,
            chapterCount: b.chapterCount,
            translator: b.translator,
            source: b.source,
            license: b.license,
            slug: b.slug,
            number: b.number,
            chapterGroupLabel: b.chapterGroupLabel,
            chapterGroups: b.chapterGroups
          },
          featuredPortions: []
        }));
        setTaoismBooks(mapped);
      } catch (err) {
        console.warn("Notice: Could not load Taoism books from Firestore:", err);
      } finally {
        if (isMounted) setTaoismLoading(false);
      }
    }
    loadTaoism();
    return () => { isMounted = false; };
  }, []);

  // Dynamically load Egyptian Mythology books metadata from Firestore (Holy Scripture Books / Egyptian Mythology / {collection})
  const [egyptianMythologyBooks, setEgyptianMythologyBooks] = useState<ScriptureBook[]>([]);
  const [egyptianLoading, setEgyptianLoading] = useState<boolean>(false);
  const [egyptianCollectionFilter, setEgyptianCollectionFilter] = useState<string>("all");

  useEffect(() => {
    let isMounted = true;
    async function loadEgyptianMythology() {
      setEgyptianLoading(true);
      try {
        const raw = await fetchEgyptianMythologyBooks();
        if (!isMounted || !raw) return;
        const mapped: ScriptureBook[] = raw.map((b: EgyptianMythologyBookMeta) => ({
          key: `egyptian_myth_${b.slug || b.docId}`,
          docId: b.docId,
          slug: b.slug,
          title: b.title,
          originalTitle: "",
          religion: "egyptian_mythology" as ReligionType,
          faith: "Egyptian Mythology",
          tradition: "Egyptian Mythology",
          language: "English",
          collection: b.collection,
          group: b.collection,
          order: Number(b.number) || 999,
          description: `${b.collection} — ${b.chapterCount} ${b.chapterCount === 1 ? "chapter" : "chapters"} in English translation.`,
          divisionsName: "Chapter",
          divisionsCount: b.chapterCount,
          chapterCount: b.chapterCount,
          divisionLabels: b.chapterTitles,
          translator: b.translator,
          credit: b.source,
          license: b.license,
          sourceVersion: b.source,
          egyptianSource: {
            collection: b.collection,
            docId: b.docId,
            chapterCount: b.chapterCount,
            translator: b.translator,
            source: b.source,
            license: b.license,
            slug: b.slug,
            number: b.number,
            chapters: b.chapters
          },
          featuredPortions: []
        }));
        setEgyptianMythologyBooks(mapped);
      } catch (err) {
        console.warn("Notice: Could not load Egyptian Mythology books from Firestore:", err);
      } finally {
        if (isMounted) setEgyptianLoading(false);
      }
    }
    loadEgyptianMythology();
    return () => { isMounted = false; };
  }, []);

  // Dynamically load Zoroastrianism books metadata from Firestore (Holy Scripture Books / Zoroastrianism / {collection})
  const [zoroastrianBooks, setZoroastrianBooks] = useState<ScriptureBook[]>([]);
  const [zoroastrianLoading, setZoroastrianLoading] = useState<boolean>(false);
  const [zoroastrianCollectionFilter, setZoroastrianCollectionFilter] = useState<string>("all");

  useEffect(() => {
    let isMounted = true;
    async function loadZoroastrianism() {
      setZoroastrianLoading(true);
      try {
        const raw = await fetchZoroastrianismBooks();
        if (!isMounted || !raw) return;
        const mapped: ScriptureBook[] = raw.map((b: ZoroastrianBookMeta) => ({
          key: `zoroastrian_${b.slug || b.docId}`,
          docId: b.docId,
          slug: b.slug,
          title: b.title,
          originalTitle: "",
          religion: "zoroastrianism" as ReligionType,
          faith: "Zoroastrianism",
          tradition: "Zoroastrianism",
          language: "English",
          collection: b.collection,
          group: b.collection,
          order: typeof b.number === "number" ? b.number : 999,
          description: `${b.collection} — ${b.chapterCount} ${b.chapterCount === 1 ? "chapter" : "chapters"} in English translation${b.chapterGroupLabel ? `, grouped by ${b.chapterGroupLabel.toLowerCase()}` : ""}.`,
          divisionsName: "Chapter",
          divisionsCount: b.chapterCount,
          chapterCount: b.chapterCount,
          divisionLabels: b.chapterTitles,
          translator: b.translator,
          credit: b.source,
          license: b.license,
          sourceVersion: b.source,
          zoroastrianSource: {
            collection: b.collection,
            docId: b.docId,
            chapterCount: b.chapterCount,
            translator: b.translator,
            source: b.source,
            license: b.license,
            slug: b.slug,
            number: b.number,
            introduction: b.introduction,
            introduction_by: b.introduction_by,
            chapterGroupLabel: b.chapterGroupLabel,
            chapterGroups: b.chapterGroups,
            chapters: b.chapters
          },
          featuredPortions: []
        }));
        setZoroastrianBooks(mapped);
      } catch (err) {
        console.warn("Notice: Could not load Zoroastrianism books from Firestore:", err);
      } finally {
        if (isMounted) setZoroastrianLoading(false);
      }
    }
    loadZoroastrianism();
    return () => { isMounted = false; };
  }, []);

  // States for the newly added Bible chapters and verses Quick Jump shortcut
  const [bibleReference, setBibleReference] = useState("");
  const [bibleError, setBibleError] = useState("");
  const [selectedFirestoreBook, setSelectedFirestoreBook] = useState<ScriptureBookSelection>("bhagavad_gita");

  // Christian Canon & Group Filtering
  const [selectedChristianCanon, setSelectedChristianCanon] = useState<"Protestant" | "Catholic" | "EasternOrthodox" | "OrientalOrthodox">(() => {
    try {
      const saved = localStorage.getItem("preferred_christian_canon");
      if (saved === "Protestant" || saved === "Catholic" || saved === "EasternOrthodox" || saved === "OrientalOrthodox") {
        return saved;
      }
    } catch (e) {}
    return "Protestant";
  });
  const [christianGroupFilter, setChristianGroupFilter] = useState<string>("all");
  // Judaism Collection & Group Filtering
  const [judaismCollectionFilter, setJudaismCollectionFilter] = useState<"all" | "Tanakh" | "Mishnah" | "Talmud">("all");
  const [judaismGroupFilter, setJudaismGroupFilter] = useState<string>("all");
  // Buddhism Collection & Group Filtering
  const [buddhismGroupFilter, setBuddhismGroupFilter] = useState<string>("all");
  // Jainism Collection & Group Filtering
  const [jainismGroupFilter, setJainismGroupFilter] = useState<string>("all");
  const [svetambaraLangFilter, setSvetambaraLangFilter] = useState<"all" | "English" | "Prakrit">("all");
  const [expandedJainInfoKeys, setExpandedJainInfoKeys] = useState<Record<string, boolean>>({});
  const [jainCanonicalNoteDismissed, setJainCanonicalNoteDismissed] = useState<boolean>(() => {
    try {
      return typeof window !== "undefined" && window.sessionStorage?.getItem("jain_canonical_note_dismissed") === "1";
    } catch {
      return false;
    }
  });
  const [registryVersion, setRegistryVersion] = useState<number>(0);

  useEffect(() => {
    if (selectedReligion === "buddhism") {
      const bBooks = SCRIPTURE_BOOKS.filter(b => b.religion === "buddhism");
      console.log(`[Buddhism] Tab loaded: ${bBooks.length} books found`);
    }
    if (selectedReligion === "jainism") {
      const jBooks = SCRIPTURE_BOOKS.filter(b => b.religion === "jainism");
      console.log(`[Jainism] Tab loaded: ${jBooks.length} books found`);
    }
  }, [selectedReligion, SCRIPTURE_BOOKS.length]);

  useEffect(() => {
    const handleUpdate = () => {
      setRegistryVersion(v => v + 1);
      if (JUDAISM_PRAYER_BOOKS.length > 0) {
        setJewishPrayerBooks([...JUDAISM_PRAYER_BOOKS]);
      }
    };
    window.addEventListener("scriptures-registry-updated", handleUpdate);
    return () => window.removeEventListener("scriptures-registry-updated", handleUpdate);
  }, []);

  // Derive Buddhism groups dynamically from the book documents' `group` field, keeping the existing order field
  const dynamicBuddhismGroups = useMemo(() => {
    const buddhismBooks = SCRIPTURE_BOOKS.filter(b => b.religion === "buddhism");
    const groupMap = new Map<string, { minOrder: number; count: number }>();
    let nonGroupCount = 0;

    for (const b of buddhismBooks) {
      if (b.group) {
        const existing = groupMap.get(b.group);
        const orderNum = typeof b.order === "number" ? b.order : 999;
        if (!existing) {
          groupMap.set(b.group, { minOrder: orderNum, count: 1 });
        } else {
          existing.minOrder = Math.min(existing.minOrder, orderNum);
          existing.count += 1;
        }
      } else {
        nonGroupCount++;
      }
    }

    const sorted = Array.from(groupMap.entries())
      .sort((a, b) => a[1].minOrder - b[1].minOrder)
      .map(([grpName, data]) => ({
        id: grpName,
        label: `${grpName} (${data.count})`
      }));

    const result = [
      { id: "all", label: "All Collections" },
      ...sorted
    ];

    if (nonGroupCount > 0) {
      result.push({ id: "other", label: `Mahayana & Classic Works (${nonGroupCount})` });
    }

    return result;
  }, [SCRIPTURE_BOOKS]);

  // Build Jainism filter chips in the exact canonical group order, plus "All"
  const dynamicJainismGroups = useMemo(() => {
    const jainBooks = SCRIPTURE_BOOKS.filter(
      b => b.religion === "jainism" && (Boolean(b.jainSource) || (b.group && (JAINISM_GROUPS as readonly string[]).includes(b.group)))
    );

    const groupCounts = new Map<string, number>();
    for (const grp of JAINISM_GROUPS) {
      groupCounts.set(grp, 0);
    }
    for (const b of jainBooks) {
      if (b.group) {
        groupCounts.set(b.group, (groupCounts.get(b.group) || 0) + 1);
      }
    }

    return [
      { id: "all", label: `All (${jainBooks.length})` },
      ...JAINISM_GROUPS.filter(grp => (groupCounts.get(grp) || 0) > 0).map(grp => ({
        id: grp,
        label: `${grp} (${groupCounts.get(grp) || 0})`
      }))
    ];
  }, [registryVersion]);

  const handleSelectCanon = (canon: "Protestant" | "Catholic" | "EasternOrthodox" | "OrientalOrthodox") => {
    setSelectedChristianCanon(canon);
    try {
      localStorage.setItem("preferred_christian_canon", canon);
    } catch (e) {}
  };

  const UPAPURANA_KEYS = [
    "upapuranas",
    "sanatkumara_purana",
    "narasimha_purana",
    "ganesha_purana",
    "mudgala_purana",
    "brihan_naradiya_purana",
    "brihannaradiya_purana",
    "kalika_purana",
    "vayu_purana",
    "sivadharma_purana",
    "manava_purana",
    "devi_bhagavata_purana",
    "vishnudharmottara_purana",
    "sivarahasya_purana",
    "parashara_purana",
    "saura_purana",
    "saurapurana",
    "nila_purana",
    "nilamata_purana",
    "harivamsha_purana",
    "malla_purana",
    "bhargava_purana"
  ];

  const handleSelectBookAction = (book: ScriptureBook, portionRef?: string, isAudioMode?: boolean) => {
    let resolvedBook = book;
    const isJain = resolvedBook.tradition === "Jainism" || resolvedBook.religion === "jainism";
    if (!resolvedBook.docId || !resolvedBook.canon || !resolvedBook.hebrewSource || !resolvedBook.paliSource || !resolvedBook.mahayanaSource || !resolvedBook.jainSource || !resolvedBook.sikhSource || !resolvedBook.greekSource || !resolvedBook.mesopotamianSource || !resolvedBook.norseSource || !resolvedBook.worldMythSource || !resolvedBook.taoismSource || !resolvedBook.egyptianSource || !resolvedBook.zoroastrianSource) {
      const exactJainMatch = isJain
        ? JAINISM_BOOKS.find(
            b =>
              b.docId === (resolvedBook.docId || resolvedBook.title) ||
              b.title === resolvedBook.title ||
              b.key === resolvedBook.key
          ) || JAINISM_BOOKS.find(b => isJainismMatch(b, resolvedBook))
        : undefined;
      const match = exactJainMatch ||
                    SCRIPTURE_BOOKS.find(b => b.key === resolvedBook.key) ||
                    BUDDHISM_BOOKS.find(b => b.key === resolvedBook.key || b.docId === (resolvedBook.docId || resolvedBook.key) || isBuddhismMatch(b, resolvedBook)) ||
                    JAINISM_BOOKS.find(b => b.docId === (resolvedBook.docId || resolvedBook.title) || b.title === resolvedBook.title || b.key === resolvedBook.key || isJainismMatch(b, resolvedBook)) ||
                    JUDAISM_BOOKS.find(b => b.key === resolvedBook.key || b.docId === (resolvedBook.docId || resolvedBook.key)) ||
                    JUDAISM_PRAYER_BOOKS.find(b => b.key === resolvedBook.key || b.docId === (resolvedBook.docId || resolvedBook.key)) ||
                    sikhNitnemPrayers.find(b => b.key === resolvedBook.key || b.docId === resolvedBook.docId) ||
                    greekMythologyBooks.find(b => b.key === resolvedBook.key || b.docId === resolvedBook.docId) ||
                    mesopotamianMythologyBooks.find(b => b.key === resolvedBook.key || b.docId === resolvedBook.docId) ||
                    norseMythologyBooks.find(b => b.key === resolvedBook.key || b.docId === resolvedBook.docId) ||
                    worldMythologyBooks.find(b => b.key === resolvedBook.key || b.docId === resolvedBook.docId) ||
                    taoismBooks.find(b => b.key === resolvedBook.key || b.docId === resolvedBook.docId) ||
                    egyptianMythologyBooks.find(b => b.key === resolvedBook.key || b.docId === resolvedBook.docId) ||
                    zoroastrianBooks.find(b => b.key === resolvedBook.key || b.docId === resolvedBook.docId);
      if (match) {
        resolvedBook = {
          ...match,
          ...resolvedBook,
          docId: (isJain ? match.docId : resolvedBook.docId) || resolvedBook.docId || match.docId,
          tradition: resolvedBook.tradition || match.tradition,
          canon: resolvedBook.canon || match.canon,
          hebrewSource: resolvedBook.hebrewSource || match.hebrewSource,
          paliSource: resolvedBook.paliSource || match.paliSource,
          mahayanaSource: resolvedBook.mahayanaSource || match.mahayanaSource,
          jainSource: resolvedBook.jainSource || match.jainSource,
          sikhSource: resolvedBook.sikhSource || match.sikhSource,
          greekSource: resolvedBook.greekSource || match.greekSource,
          mesopotamianSource: resolvedBook.mesopotamianSource || match.mesopotamianSource,
          norseSource: resolvedBook.norseSource || match.norseSource,
          worldMythSource: resolvedBook.worldMythSource || match.worldMythSource,
          taoismSource: resolvedBook.taoismSource || match.taoismSource,
          egyptianSource: resolvedBook.egyptianSource || match.egyptianSource,
          zoroastrianSource: resolvedBook.zoroastrianSource || match.zoroastrianSource,
          group: resolvedBook.group || match.group,
          editions: resolvedBook.editions || match.editions,
          divisionLabels: resolvedBook.divisionLabels || match.divisionLabels
        };
      }
    }

    const isJainResolved = resolvedBook.tradition === "Jainism" || resolvedBook.religion === "jainism";
    const isYajur = !isJainResolved && (resolvedBook.key.includes("yajurveda") || resolvedBook.title.toLowerCase().includes("yajurveda"));
    const isUpapurana = !isJainResolved && (UPAPURANA_KEYS.includes(book.key) || book.key.includes("upapurana") || book.title.toLowerCase().includes("upapurana"));
    const isMahapurana = !isJainResolved && !isUpapurana && (book.key.includes("purana") || book.title.toLowerCase().includes("purana") || book.key === "mahapuranas");
    const isUpanishad = !isJainResolved && (book.key === "upanishads" || book.key.includes("upanishad") || book.title.toLowerCase().includes("upanishad") || UPANISHAD_108_KEYS.includes(book.key));
    const isDharmashastras = !isJainResolved && (book.key === "dharmashastras" || book.key.includes("dharmashastra") || book.title.toLowerCase().includes("dharmashastra") || book.title.includes("धर्मशास्त्र"));
    const isSixDarshans = !isJainResolved && (book.key === "six_darshans" || book.key.includes("darshan") || book.title.toLowerCase().includes("darshan") || book.title.includes("षड्दर्शन"));
    const isHinduSutras = !isJainResolved && (book.key === "hindu_sutras" || book.key.includes("hindu_sutra") || (book.title.toLowerCase().includes("sutra") && !book.key.includes("gita")) || book.title.includes("सूत्र"));
    const isAgamas = !isJainResolved && (book.key === "agamas" || book.key.includes("agama") || book.title.toLowerCase().includes("agama") || book.title.toLowerCase().includes("tantra") || book.title.includes("आगम"));

    if (isDharmashastras) {
      setSelectedFirestoreBook("dharmashastras");
    } else if (isSixDarshans) {
      setSelectedFirestoreBook("six_darshans");
    } else if (isHinduSutras) {
      setSelectedFirestoreBook("hindu_sutras");
    } else if (isAgamas) {
      setSelectedFirestoreBook("agamas");
    } else if (isYajur || isUpapurana || isMahapurana || isUpanishad || [
      "bhagavad_gita",
      "rigveda",
      "ramayana",
      "mahabharata",
      "yajurveda",
      "samaveda",
      "atharvaveda",
      "mahapuranas",
      "upapuranas",
      "upanishads",
      ...UPAPURANA_KEYS,
      ...UPANISHAD_108_KEYS
    ].includes(book.key)) {
      setSelectedFirestoreBook(isYajur ? "yajurveda" : isUpapurana ? "upapuranas" : isMahapurana ? "mahapuranas" : isUpanishad ? "upanishads" : book.key as any);
    }

    const liveData = masterCanons.find(mc => mc.key === book.key);
    const isMultiTier = liveData?.hierarchy_type === "kandas_prashanas";
    if (isMultiTier && liveData && !isDharmashastras && !isSixDarshans && !isHinduSutras && !isAgamas) {
      setActiveDynamicBook(liveData);
    }

    const exactDocId = resolvedBook.docId || (resolvedBook.editions && resolvedBook.editions[0]?.docId) || resolvedBook.canonicalBook || (resolvedBook as any).id || resolvedBook.key;
    const bookWithDocId: ScriptureBook = {
      ...resolvedBook,
      docId: exactDocId
    };
    if (resolvedBook.canon) {
      bookWithDocId.canon = resolvedBook.canon;
    }
    onSelectBook(bookWithDocId, portionRef, isAudioMode);
  };

  const handleBibleJump = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setBibleError("");
    const trimmed = bibleReference.trim();
    if (!trimmed) {
      setBibleError("Please enter a reference.");
      return;
    }

    // Match something like "1 Corinthians 13:4" or "John 3:16" or "James 1"
    const regex = /^\s*(?:([123]|i{1,3})\s+)?([a-zA-Z\s]+?)\s*(\d+)(?:\s*[:\s]\s*(\d+))?\s*$/i;
    const match = trimmed.match(regex);
    if (!match) {
      setBibleError("Invalid format. Try e.g. 'John 3:16' or 'Genesis 1'");
      return;
    }

    const prefix = match[1];
    const bookPart = match[2];
    const chapterNum = parseInt(match[3], 10);
    const verseNum = match[4]; // optional string

    // Query standard Bible books dictionary
    const matchedBook = matchBook(prefix, bookPart);
    if (!matchedBook) {
      setBibleError(`Could not find Bible book for "${prefix ? prefix + ' ' : ''}${bookPart}".`);
      return;
    }

    if (chapterNum < 1 || chapterNum > matchedBook.chapters) {
      setBibleError(`"${matchedBook.name}" only has chapters 1 to ${matchedBook.chapters}.`);
      return;
    }

    // Retrieve base ScriptureBook from Christian books
    const targetBook = SCRIPTURE_BOOKS.find(item => 
      item.religion === "christianity" &&
      item.canon === selectedChristianCanon &&
      item.title.toLowerCase() === matchedBook.name.toLowerCase()
    ) || SCRIPTURE_BOOKS.find(item => 
      item.religion === "christianity" &&
      item.title.toLowerCase() === matchedBook.name.toLowerCase()
    );

    if (!targetBook) {
      setBibleError(`"${matchedBook.name}" is not part of the ${selectedChristianCanon} canon. Please switch canon to read this book.`);
      return;
    }

    // Build specialized ScriptureBook dynamic instance
    const exactDocId = targetBook.docId || (targetBook.editions && targetBook.editions[0]?.docId) || targetBook.key;
    const customBook: ScriptureBook = {
      ...targetBook,
      canon: targetBook.canon || selectedChristianCanon,
      docId: exactDocId,
      divisionsName: verseNum ? `Chapter ${chapterNum}, Verse ${verseNum}` : "Chapter",
      divisionsCount: matchedBook.chapters,
      description: `The sacred book of ${matchedBook.name} (${targetBook.canon || selectedChristianCanon} Canon). Selected portion: Chapter ${chapterNum}${verseNum ? `, Verse ${verseNum}` : ""}.`,
    };

    // Trigger selected book context loading
    onSelectBook(customBook, String(chapterNum));
  };

  const allCombinedBooks = useMemo(
    () => [...SCRIPTURE_BOOKS, ...greekMythologyBooks, ...mesopotamianMythologyBooks, ...norseMythologyBooks, ...worldMythologyBooks, ...taoismBooks, ...egyptianMythologyBooks, ...zoroastrianBooks],
    [greekMythologyBooks, mesopotamianMythologyBooks, norseMythologyBooks, worldMythologyBooks, taoismBooks, egyptianMythologyBooks, zoroastrianBooks]
  );

  const filteredBooks = allCombinedBooks.filter((b) => {
    // Hide broken static prayer cards without deleting their data from SCRIPTURE_BOOKS / REVERT_DEMO_READINGS
    if (HIDDEN_STATIC_PRAYER_KEYS.has(b.key)) {
      return false;
    }

    // Religion filter
    if (selectedReligion !== "all" && b.religion !== selectedReligion) {
      return false;
    }

    const isSearching = searchQuery.trim() !== "";

    // Greek Mythology collection filter
    if (b.religion === "greek_mythology" && selectedReligion === "greek_mythology" && !isSearching) {
      if (greekMythCollectionFilter !== "all" && b.collection !== greekMythCollectionFilter) {
        return false;
      }
    }

    // Mesopotamian Mythology collection filter
    if (b.religion === "mesopotamian_mythology" && selectedReligion === "mesopotamian_mythology" && !isSearching) {
      if (mesopotamianMythCollectionFilter !== "all" && b.collection !== mesopotamianMythCollectionFilter) {
        return false;
      }
    }

    // Norse Mythology collection filter
    if (b.religion === "norse_mythology" && selectedReligion === "norse_mythology" && !isSearching) {
      if (norseMythCollectionFilter !== "all" && b.collection !== norseMythCollectionFilter) {
        return false;
      }
    }

    // World Mythology & Epics collection filter
    if (b.religion === "world_mythology_epics" && selectedReligion === "world_mythology_epics" && !isSearching) {
      if (worldMythCollectionFilter !== "all" && b.collection !== worldMythCollectionFilter) {
        return false;
      }
    }

    // Taoism collection filter
    if (b.religion === "taoism" && selectedReligion === "taoism" && !isSearching) {
      if (taoismCollectionFilter !== "all" && b.collection !== taoismCollectionFilter) {
        return false;
      }
    }

    // Egyptian Mythology collection filter
    if (b.religion === "egyptian_mythology" && selectedReligion === "egyptian_mythology" && !isSearching) {
      if (egyptianCollectionFilter !== "all" && b.collection !== egyptianCollectionFilter) {
        return false;
      }
    }

    // Zoroastrianism collection filter
    if (b.religion === "zoroastrianism" && selectedReligion === "zoroastrianism" && !isSearching) {
      if (zoroastrianCollectionFilter !== "all" && b.collection !== zoroastrianCollectionFilter) {
        return false;
      }
    }

    // Judaism-specific collection & group handling
    if (b.religion === "judaism") {
      if (!isSearching && selectedReligion === "judaism") {
        if (judaismCollectionFilter !== "all" && b.collection !== judaismCollectionFilter) {
          return false;
        }
        if (judaismGroupFilter !== "all" && b.group !== judaismGroupFilter) {
          return false;
        }
      }
    }

    // Buddhism-specific collection & group handling
    if (b.religion === "buddhism") {
      if (!isSearching && selectedReligion === "buddhism") {
        if (buddhismGroupFilter !== "all") {
          if (buddhismGroupFilter === "other") {
            if (b.group) return false;
          } else {
            if (b.group !== buddhismGroupFilter) return false;
          }
        }
      }
    }

    // Jainism-specific collection, group & Svetambara language handling
    if (b.religion === "jainism") {
      const isCatalogJainBook = Boolean(b.jainSource) || (b.group && (JAINISM_GROUPS as readonly string[]).includes(b.group));
      if (!isCatalogJainBook) {
        return false;
      }
      if (selectedReligion === "jainism" && !isSearching) {
        if (jainismGroupFilter !== "all" && b.group !== jainismGroupFilter) {
          return false;
        }
        if (b.group === "Svetambara Agamas" && svetambaraLangFilter !== "all") {
          const bookLang = b.lang || b.language;
          if (bookLang !== svetambaraLangFilter) return false;
        }
      }
    }

    // Christianity-specific canon & group handling
    if (b.religion === "christianity") {
      if (!isSearching) {
        if (selectedReligion === "christianity") {
          // On Christianity tab: strictly show only books from the active canon
          if (b.canon && b.canon !== selectedChristianCanon) {
            return false;
          }
        } else if (selectedReligion === "all") {
          // On All Canons tab: show all unique canon books (e.g. 1 Enoch, Jubilees, Meqabyan, 3/4 Maccabees)
          // while avoiding repeating the standard 66 books 4 times.
          const isStandardProtestantDuplicate = [
            "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy", "Joshua", "Judges", "Ruth",
            "1 Samuel", "2 Samuel", "1 Kings", "2 Kings", "1 Chronicles", "2 Chronicles", "Ezra",
            "Nehemiah", "Esther", "Job", "Psalms", "Proverbs", "Ecclesiastes", "Song of Solomon",
            "Isaiah", "Jeremiah", "Lamentations", "Ezekiel", "Daniel", "Hosea", "Joel", "Amos",
            "Obadiah", "Jonah", "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah",
            "Malachi", "Matthew", "Mark", "Luke", "John", "Acts", "Romans", "1 Corinthians",
            "2 Corinthians", "Galatians", "Ephesians", "Philippians", "Colossians", "1 Thessalonians",
            "2 Thessalonians", "1 Timothy", "2 Timothy", "Titus", "Philemon", "Hebrews", "James",
            "1 Peter", "2 Peter", "1 John", "2 John", "3 John", "Jude", "Revelation"
          ].includes(b.title);

          if (isStandardProtestantDuplicate && b.canon && b.canon !== selectedChristianCanon) {
            return false;
          }
        }
      }
      // When on the Christianity tab, apply group filter
      if (selectedReligion === "christianity" && christianGroupFilter !== "all") {
        if (christianGroupFilter === "gospels") {
          if (b.group !== "Gospel") return false;
        } else if (christianGroupFilter === "epistles") {
          if (!["Pauline Epistle", "General Epistle"].includes(b.group || "")) return false;
        } else if (christianGroupFilter === "ot") {
          if (b.testament !== "Old") return false;
        } else if (christianGroupFilter === "nt") {
          if (b.testament !== "New") return false;
        } else if (christianGroupFilter === "pentateuch") {
          if (b.group !== "Pentateuch") return false;
        } else if (christianGroupFilter === "wisdom") {
          if (b.group !== "Wisdom") return false;
        } else if (christianGroupFilter === "prophets") {
          if (!["Major Prophets", "Minor Prophets"].includes(b.group || "")) return false;
        } else if (christianGroupFilter === "historical") {
          if (b.group !== "Historical") return false;
        } else if (christianGroupFilter === "pseudepigrapha") {
          if (b.group !== "Pseudepigrapha") return false;
        }
      }
    }

    const rawQuery = searchQuery.trim().toLowerCase();
    const normQuery = rawQuery.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const normText = (val?: string) =>
      val ? val.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "") : "";

    const matchesKeyword = rawQuery === "" ||
      b.title.toLowerCase().includes(rawQuery) ||
      normText(b.title).includes(normQuery) ||
      (b.originalTitle && (b.originalTitle.toLowerCase().includes(rawQuery) || normText(b.originalTitle).includes(normQuery))) ||
      b.description.toLowerCase().includes(rawQuery) ||
      (b.group && (b.group.toLowerCase().includes(rawQuery) || normText(b.group).includes(normQuery))) ||
      (b.translator && b.translator.toLowerCase().includes(rawQuery)) ||
      (b.credit && b.credit.toLowerCase().includes(rawQuery)) ||
      (b.license && b.license.toLowerCase().includes(rawQuery)) ||
      (b.canon && b.canon.toLowerCase().includes(rawQuery)) ||
      (b.testament && `${b.testament.toLowerCase()} testament`.includes(rawQuery)) ||
      RELIGION_LABELS[b.religion]?.toLowerCase().includes(rawQuery);
    return matchesKeyword;
  });

  if (selectedReligion === "jainism") {
    filteredBooks.sort((a, b) => {
      const gA = JAIN_GROUP_ORDER[a.group || ""] ?? 99;
      const gB = JAIN_GROUP_ORDER[b.group || ""] ?? 99;
      if (gA !== gB) return gA - gB;
      const oA = typeof a.order === "number" ? a.order : 999;
      const oB = typeof b.order === "number" ? b.order : 999;
      if (oA !== oB) return oA - oB;
      return a.title.localeCompare(b.title);
    });
  }

  return (
    <div className="space-y-8 animate-fade-in text-slate-200">
      {/* Intro and Info Panel */}
      <div className="bg-gradient-to-br from-stone-900/60 to-[#0c0c10] border border-white/10 rounded-2xl p-6 sm:p-8 relative overflow-hidden shadow-2xl">
        <div className="absolute right-0 bottom-0 translate-x-12 translate-y-12 opacity-[0.03] pointer-events-none">
          <BookOpen className="w-96 h-96" />
        </div>
        <div className="max-w-3xl space-y-4 relative z-10">
          <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold font-mono bg-amber-500/10 text-amber-300 border border-amber-500/20">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            <span>AI-Guided Comparative Scripture Platform</span>
          </span>
          <h2 className="text-3xl sm:text-4xl font-display font-light tracking-tight text-white">
            Explore Sacred Wisdom of the World
          </h2>
          <p className="text-slate-300 font-serif leading-relaxed text-sm sm:text-base">
            Throughout history, humanity has written its highest truths upon the parchment of sacred books.
            This open-access interfaith platform maps scripture across major traditions—fostering mutual reverence,
            uncovering universal ethical guidelines, and providing live scholarship powered by generative intelligence.
          </p>
        </div>
      </div>

      {/* SCRIPTURE WORD OF THE DAY */}
      <WordOfTheDayComponent />

      {/* QUICK-ACCESS BOOKMARKS SHELF */}
      {favorites && favorites.length > 0 && (
        <div className="bg-gradient-to-r from-amber-500/5 to-orange-500/5 border border-amber-500/10 rounded-2xl p-5 space-y-4 shadow-lg animate-fade-in">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400 animate-pulse" />
              <h3 className="text-sm font-semibold text-white tracking-wide font-sans">
                Quick-Access Bookmarks Shelf
              </h3>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-[10px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/20 px-2 py-0.5 rounded-full font-bold">
                {favorites.length} {favorites.length === 1 ? "Book" : "Books"} pinned
              </span>
              {onOpenManageBookmarks && (
                <button
                  id="manage-bookmarks-trigger"
                  onClick={onOpenManageBookmarks}
                  className="text-[10px] font-mono bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 px-2.5 py-0.5 rounded-full font-bold hover:text-amber-200 transition-all cursor-pointer flex items-center gap-1"
                >
                  <span>Manage</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-4 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
            {favorites.map((fav, index) => {
              const book = SCRIPTURE_BOOKS.find((b) => b.key === fav.itemKey);
              if (!book) return null;
              const bookImg = resolveBookImage(book);
              const uniqueKey = fav.id ? fav.id : `${book.key}_${index}`;
              return (
                <div
                  id={`shelf-item-${book.key}-${index}`}
                  key={uniqueKey}
                  className="flex-shrink-0 w-64 bg-[#0a0a0f] border border-white/5 hover:border-amber-500/30 rounded-xl p-3 flex items-center gap-3 transition-all duration-200 group relative shadow-md"
                >
                  <div className="w-14 h-16 rounded-lg overflow-hidden shrink-0 bg-white/5">
                    <img
                      src={bookImg.url}
                      alt={book.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = "https://images.unsplash.com/photo-1506784983877-45594efa4cbe?auto=format&fit=crop&w=600&q=80";
                      }}
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <span className="text-[9px] font-mono uppercase bg-amber-500/10 text-amber-300 px-1.5 py-0.5 rounded border border-amber-500/20 block w-max">
                      {RELIGION_LABELS[book.religion]}
                    </span>
                    <h4 className="text-xs font-semibold text-slate-100 truncate group-hover:text-amber-400 transition-colors">
                      {book.title}
                    </h4>
                    <div className="flex items-center gap-1.5">
                      <button
                        id={`shelf-open-${book.key}`}
                        onClick={() => handleSelectBookAction(book)}
                        className="text-[9px] font-mono font-bold bg-amber-500 hover:bg-amber-400 text-black px-2 py-0.5 rounded transition-all cursor-pointer"
                      >
                        Read
                      </button>
                      <button
                        id={`shelf-audio-${book.key}`}
                        onClick={() => handleSelectBookAction(book, undefined, true)}
                        className="text-[9px] font-mono font-bold bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-black px-2 py-0.5 rounded transition-all cursor-pointer border border-emerald-500/20 hover:border-transparent"
                      >
                        Listen
                      </button>
                    </div>
                  </div>
                  {/* Unpin button */}
                  <button
                    id={`shelf-unpin-${book.key}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite?.(book);
                    }}
                    className="absolute top-2 right-2 p-1 rounded-md bg-stone-900/80 hover:bg-rose-950/50 hover:text-rose-400 text-slate-400 border border-white/5 transition-colors cursor-pointer"
                    title="Unpin from Shelf"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search and Filters Panel */}
      <div className="bg-gradient-to-r from-stone-900/40 to-stone-900/60 border border-white/10 rounded-2xl p-5 flex flex-col xl:flex-row gap-5 items-center justify-between">
        <div className="space-y-3 w-full xl:w-auto flex-1">
          <label className="text-xs font-mono text-slate-400 uppercase tracking-widest block font-bold">
            Filter Library by Faith Tradition
          </label>
          <div className="flex flex-wrap gap-1.5">
            <button
              id="tab-all"
              onClick={() => setSelectedReligion("all")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 border cursor-pointer ${
                selectedReligion === "all"
                  ? "bg-amber-500 text-black border-amber-500 shadow-md shadow-amber-950/20"
                  : "bg-white/5 text-slate-300 border-white/10 hover:border-white/20 hover:bg-white/10"
              }`}
            >
              All Canons
            </button>
            {(Object.keys(RELIGION_LABELS) as ReligionType[]).map((religion) => {
              const isSelected = selectedReligion === religion;
              return (
                <button
                  id={`tab-${religion}`}
                  key={religion}
                  onClick={() => setSelectedReligion(religion)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 border cursor-pointer ${
                    isSelected
                      ? "bg-amber-500 text-black border-amber-500 shadow-md shadow-amber-950/20"
                      : "bg-white/5 text-slate-300 border-white/10 hover:border-white/20 hover:bg-white/10"
                  }`}
                >
                  {RELIGION_LABELS[religion]}
                </button>
              );
            })}
            <div className="w-[1.5px] h-5 bg-white/15 self-center hidden sm:block mx-1" />
            <button
              id="tab-system-festivals"
              onClick={() => onNavigateToTab?.("festivals")}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20 hover:text-white transition-all duration-200 cursor-pointer flex items-center gap-1.5 shadow-sm shadow-emerald-950/10"
              title="Open the Interactive Sacred Calendar & Lunar Tracker"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Sacred Festivals & Fasts</span>
            </button>
          </div>
        </div>

        {/* Search Inputs Container */}
        <div className="w-full xl:w-auto flex flex-col sm:flex-row gap-4 shrink-0">
          {/* Search input box */}
          <div className="w-full sm:w-64 space-y-2 shrink-0">
            <label className="text-xs font-mono text-slate-400 uppercase tracking-widest block font-bold font-sans">
              Search Scripture Canon
            </label>
            <div className="relative w-full">
              <Search className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-400" />
              <input
                type="text"
                id="scriptures-library-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search books, terms, descriptions..."
                className="w-full bg-[#0d0d12] border border-white/10 rounded-xl py-2 pl-10 pr-9 text-xs sm:text-sm focus:outline-none focus:border-amber-500 text-slate-200 placeholder-slate-500 font-medium"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-2 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Bible Reference Quick Jump Shortcut box */}
          <div className="w-full sm:w-64 space-y-2 shrink-0">
            <label className="text-xs font-mono text-slate-400 uppercase tracking-widest block font-bold font-sans">
              Bible Reference Jump
            </label>
            <div>
              <form onSubmit={handleBibleJump} className="relative w-full flex gap-2">
                <div className="relative flex-1">
                  <BookOpen className="absolute left-3.5 top-2.5 w-4 h-4 text-amber-500/80" />
                  <input
                    type="text"
                    id="bible-quick-jump-search"
                    value={bibleReference}
                    onChange={(e) => {
                      setBibleReference(e.target.value);
                      if (bibleError) setBibleError("");
                    }}
                    placeholder="John 3:16 or Genesis 1..."
                    className="w-full bg-[#0d0d12] border border-white/10 rounded-xl py-2 pl-10 pr-9 text-xs sm:text-sm focus:outline-none focus:border-amber-500 text-slate-200 placeholder-slate-500 font-medium"
                  />
                  {bibleReference && (
                    <button
                      type="button"
                      onClick={() => {
                        setBibleReference("");
                        setBibleError("");
                      }}
                      className="absolute right-3 top-2 text-slate-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="px-3 py-2 bg-amber-500 hover:bg-amber-400 text-black rounded-xl font-bold flex items-center justify-center transition-all cursor-pointer shadow-md shadow-amber-950/15 shrink-0"
                  title="Go to Bible Reference"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
              {/* Dynamic Error Indicator */}
              {bibleError && (
                <p className="text-[10px] text-red-400 mt-1 animate-pulse font-medium max-w-xs leading-none">
                  {bibleError}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* DYNAMIC CANON NAVIGATOR OVERLAY FOR MULTI-TIER BOOKS */}
      {activeDynamicBook && (
        <div className="mb-8">
          <DynamicCanonNavigator
            book={activeDynamicBook}
            onClose={() => setActiveDynamicBook(null)}
          />
        </div>
      )}

      {/* FIRESTORE SCRIPTURE VIEWER (BHAGAVAD GITA, YAJURVEDA, RIGVEDA, RAMAYANA, MAHABHARATA) */}
      {(selectedReligion === "hinduism" || selectedReligion === "all") && (
        <GitaFirestoreView 
          selectedBook={selectedFirestoreBook}
          onSelectBook={setSelectedFirestoreBook}
          onReadInDesk={(bookKey, divNum) => {
            const baseBook = SCRIPTURE_BOOKS.find(b => b.key === bookKey);
            if (baseBook) {
              onSelectBook(baseBook, String(divNum));
            }
          }}
        />
      )}

      {/* ALL CANONS MASTER REGISTRY (DYNAMIC FIRESTORE SCHEMAS) */}
      {(selectedReligion === "all" || selectedReligion === "hinduism" || selectedReligion === "christianity" || selectedReligion === "judaism" || selectedReligion === "buddhism" || selectedReligion === "jainism" || selectedReligion === "prayers") && masterCanons.length > 0 && (() => {
        const isLegacyJainMasterEntry = (mc: MasterCanonBook) => {
          const relLower = (mc.religion || "").toLowerCase();
          const keyLower = (mc.key || "").toLowerCase();
          const idLower = (mc.id || "").toLowerCase();
          const titleLower = (mc.title || "").toLowerCase();
          if (keyLower === "tattvartha_sutra" || keyLower === "jain_agamas" || keyLower === "bhagavati_sutra") return true;
          if (relLower === "jainism" && (titleLower.includes("abhidhamma") || idLower.includes("abhidhamma") || keyLower.includes("abhidhamma"))) return true;
          if (relLower === "jainism" && (titleLower.includes("bhagavati") || idLower.includes("bhagavati") || titleLower.includes("jain agamas (canonical)"))) return true;
          return false;
        };
        const filteredMasterCanons = masterCanons.filter(mc => !isLegacyJainMasterEntry(mc));
        const visibleMasterCanons = selectedReligion === "all"
          ? filteredMasterCanons
          : filteredMasterCanons.filter(mc => mc.religion.toLowerCase() === selectedReligion.toLowerCase());

        if (visibleMasterCanons.length === 0) return null;

        return (
        <div className="bg-[#0e0e14] border border-amber-500/20 rounded-2xl p-5 sm:p-6 shadow-xl space-y-4 my-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 border border-amber-500/25 rounded-xl text-amber-400">
                <FolderTree className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-serif font-bold text-white flex items-center gap-2">
                  <span>
                    {selectedReligion === "hinduism"
                      ? "Hindu Scriptures Master Registry"
                      : selectedReligion === "christianity"
                      ? "Christian Biblical Canons Master Registry"
                      : selectedReligion === "judaism"
                      ? "Jewish Sacred Texts Master Registry"
                      : selectedReligion === "buddhism"
                      ? "Buddhist Scriptures Master Registry"
                      : selectedReligion === "jainism"
                      ? "Jain Sacred Texts Master Registry"
                      : selectedReligion === "prayers"
                      ? "Prayers & Hymns Master Registry"
                      : "All Canons Master Registry"}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold uppercase">
                    Firestore interfaith-108
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {selectedReligion === "christianity"
                    ? "Historic biblical canons (Protestant, Catholic, Eastern Orthodox) across Old and New Testaments."
                    : selectedReligion === "judaism"
                    ? "Foundational Hebrew sacred texts: Tanakh (Torah, Nevi'im, Ketuvim), Mishnah (63 tractates), and Talmud Bavli (37 tractates)."
                    : selectedReligion === "buddhism"
                    ? "Sacred Buddhist canonical texts: Pali Canon (Sutta, Khuddaka, Abhidhamma) and Mahayana Sutras."
                    : selectedReligion === "jainism"
                    ? "Jain sacred literature: Svetambara Agamas, Jain Narrative and Poetry, Jain Philosophy, Pan-Jain Texts, Digambara Later Works, About Jainism, and Jain Inscriptions."
                    : selectedReligion === "prayers"
                    ? "Sacred liturgical prayers, hymns, and spiritual compositions across faith traditions."
                    : "Metadata-driven hierarchy navigation across canonical scriptures and sacred texts."}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleMasterCanons.map((mc) => {
              const isDharmashastras = mc.key === "dharmashastras" || mc.key.includes("dharmashastra") || mc.title.toLowerCase().includes("dharmashastra") || mc.title.includes("धर्मशास्त्र");
              const isSixDarshans = mc.key === "six_darshans" || mc.key.includes("darshan") || mc.title.toLowerCase().includes("darshan") || mc.title.includes("षड्दर्शन");
              const isHinduSutras = mc.key === "hindu_sutras" || mc.key.includes("hindu_sutra") || (mc.title.toLowerCase().includes("sutra") && !mc.key.includes("gita")) || mc.title.includes("सूत्र");
              const isAgamas = mc.key === "agamas" || mc.key.includes("agama") || mc.title.toLowerCase().includes("agama") || mc.title.toLowerCase().includes("tantra") || mc.title.includes("आगम");
              const isNewHinduCollection = isDharmashastras || isSixDarshans || isHinduSutras || isAgamas;

              const hType = isNewHinduCollection ? "chapters" : (mc.hierarchy_type || "chapters");
              const isMultiTier = !isNewHinduCollection && (hType === "kandas_prashanas" || hType === "multi_tier" || (mc.branches && mc.branches.length > 0));
              const isChristian = mc.religion.toLowerCase() === "christianity" || mc.key.startsWith("bible_") || ["protestant", "catholic", "orthodox"].some(c => mc.key.includes(c));
              const isJudaism = mc.religion.toLowerCase() === "judaism";
              const isPrayers = mc.religion.toLowerCase() === "prayers";
              const isBuddhism = mc.religion.toLowerCase() === "buddhism";
              const isJainism = mc.religion.toLowerCase() === "jainism";
              const isIslam = mc.religion.toLowerCase() === "islam";
              return (
                <div
                  key={mc.id}
                  onClick={() => {
                    if (isChristian) {
                      const canon: "Protestant" | "Catholic" | "EasternOrthodox" | "OrientalOrthodox" =
                        (mc.canon as any) ||
                        (mc.key.includes("oriental") || mc.title.toLowerCase().includes("oriental") ? "OrientalOrthodox" :
                         mc.key.includes("catholic") ? "Catholic" :
                         mc.key.includes("orthodox") ? "EasternOrthodox" : "Protestant");
                      setSelectedChristianCanon(canon);
                      try {
                        localStorage.setItem("preferred_christian_canon", canon);
                      } catch (e) {}

                      // Find matching ScriptureBook
                      let targetBook = SCRIPTURE_BOOKS.find(b => b.key === mc.key || (b as any).docId === mc.key || (b as any).docId === mc.id);
                      if (!targetBook) {
                        targetBook = SCRIPTURE_BOOKS.find(b => b.canon === canon && (b.title.toLowerCase() === (mc.book_title || mc.title).toLowerCase() || b.canonicalBook?.toLowerCase() === (mc.book_title || mc.title).toLowerCase()));
                      }
                      // If mc represents whole canon (e.g. Protestant Bible), start with first book (Genesis or 1 Enoch)
                      if (!targetBook) {
                        targetBook = SCRIPTURE_BOOKS.find(b => b.canon === canon && (b.order === 1 || b.title.toLowerCase() === "genesis" || b.title.toLowerCase() === "1 enoch")) ||
                                     SCRIPTURE_BOOKS.find(b => b.canon === canon);
                      }

                      if (targetBook) {
                        handleSelectBookAction(targetBook, "1");
                        return;
                      }
                    }
                    if (isJudaism) {
                      let targetBook: ScriptureBook | undefined;
                      if (mc.key.includes("tanakh") || mc.id === "Tanakh") {
                        targetBook = JUDAISM_BOOKS.find(b => b.collection === "Tanakh" && (b.order === 1001 || b.docId === "Genesis")) ||
                                     SCRIPTURE_BOOKS.find(b => b.religion === "judaism" && (b.collection === "Tanakh" || b.docId === "Genesis"));
                      } else if (mc.key.includes("mishnah") || mc.id === "Mishnah") {
                        targetBook = JUDAISM_BOOKS.find(b => b.collection === "Mishnah" && (b.order === 2001 || b.docId === "Berakhot")) ||
                                     SCRIPTURE_BOOKS.find(b => b.religion === "judaism" && (b.collection === "Mishnah" || b.docId === "Berakhot"));
                      } else if (mc.key.includes("talmud") || mc.id === "Talmud") {
                        targetBook = JUDAISM_BOOKS.find(b => b.collection === "Talmud" && (b.order === 3001 || b.docId === "Berakhot")) ||
                                     SCRIPTURE_BOOKS.find(b => b.religion === "judaism" && (b.collection === "Talmud" || b.docId === "Berakhot"));
                      } else {
                        targetBook = JUDAISM_BOOKS.find(b => b.key === mc.key || b.docId === mc.id);
                      }
                      if (targetBook) {
                        handleSelectBookAction(targetBook, "1");
                        return;
                      }
                    }
                    if (isPrayers) {
                      let targetBook: ScriptureBook | undefined;
                      if (mc.key.includes("judaism") || mc.id === "Jewish Liturgy") {
                        targetBook = jewishPrayerBooks.find(b => b.docId === "Siddur Ashkenaz - Weekday") ||
                                     jewishPrayerBooks[0] ||
                                     JUDAISM_PRAYER_BOOKS.find(b => b.docId === "Siddur Ashkenaz - Weekday") ||
                                     JUDAISM_PRAYER_BOOKS[0] ||
                                     SCRIPTURE_BOOKS.find(b => b.religion === "prayers" && (b as any).faith === "Judaism");
                      } else {
                        targetBook = SCRIPTURE_BOOKS.find(b => b.key === "hindu_prayers") ||
                                     SCRIPTURE_BOOKS.find(b => b.religion === "prayers" && !HIDDEN_STATIC_PRAYER_KEYS.has(b.key));
                      }
                      if (targetBook) {
                        handleSelectBookAction(targetBook, "1");
                        return;
                      }
                    }
                    if (isBuddhism) {
                      let targetBook: ScriptureBook | undefined;
                      if (mc.key.includes("mahayana") || mc.id === "Mahayana Sutras") {
                        targetBook = BUDDHISM_BOOKS.find(b => b.group === "Mahayana Sutras" || Boolean(b.mahayanaSource)) ||
                                     SCRIPTURE_BOOKS.find(b => b.group === "Mahayana Sutras" || Boolean(b.mahayanaSource));
                      } else if (mc.key.includes("pali") || mc.id === "Pali Canon") {
                        targetBook = BUDDHISM_BOOKS.find(b => b.order === 1 || b.docId === "Digha Nikaya (Long Discourses)") ||
                                     BUDDHISM_BOOKS[0] ||
                                     SCRIPTURE_BOOKS.find(b => b.religion === "buddhism");
                      } else {
                        targetBook = BUDDHISM_BOOKS.find(b => b.key === mc.key || b.docId === mc.id || isBuddhismMatch(b, mc.key)) ||
                                     SCRIPTURE_BOOKS.find(b => b.key === mc.key);
                      }
                      if (targetBook) {
                        handleSelectBookAction(targetBook, "1");
                        return;
                      }
                    }
                    if (isJainism) {
                      const targetBook =
                        JAINISM_BOOKS.find(b => b.group === mc.id || b.group === mc.title) ||
                        (mc.id === "Pre-Jain Texts" || mc.title === "Pre-Jain Texts"
                          ? JAINISM_BOOKS.find(b => b.title.includes("Isibhasiyaim"))
                          : undefined) ||
                        JAINISM_BOOKS.find(b => b.key === mc.key || b.docId === mc.id || isJainismMatch(b, mc.key)) ||
                        SCRIPTURE_BOOKS.find(b => b.religion === "jainism" && (b.group === mc.id || b.group === mc.title || b.key === mc.key)) ||
                        JAINISM_BOOKS[0] ||
                        SCRIPTURE_BOOKS.find(b => b.religion === "jainism");
                      if (targetBook) {
                        handleSelectBookAction(targetBook, "1");
                        return;
                      }
                    }
                    if (isIslam) {
                      const targetBook =
                        ISLAM_DYNAMIC_BOOKS.find(b => b.key === mc.key || b.docId === (mc.docId || mc.id)) ||
                        SCRIPTURE_BOOKS.find(b => b.religion === "islam" && (b.key === mc.key || b.docId === (mc.docId || mc.id)));
                      if (targetBook) {
                        handleSelectBookAction(targetBook, "1");
                        return;
                      }
                    }

                    const isGita = mc.key === "bhagavad_gita" || mc.key.includes("gita") || mc.title.toLowerCase().includes("gita");
                    const isRig = mc.key === "rigveda" || mc.key.includes("rigveda") || mc.title.toLowerCase().includes("rigveda");
                    const isRamayana = mc.key === "ramayana" || mc.key.includes("ramayana") || mc.title.toLowerCase().includes("ramayana");
                    const isMaha = mc.key === "mahabharata" || mc.key.includes("mahabharata") || mc.title.toLowerCase().includes("mahabharata");
                    const isYajur = mc.key.includes("yajurveda") || mc.title.toLowerCase().includes("yajurveda");
                    const isUpapurana = UPAPURANA_KEYS.includes(mc.key) || mc.key.includes("upapurana") || mc.title.toLowerCase().includes("upapurana");
                    const isMahapurana = !isUpapurana && (mc.key.includes("purana") || mc.title.toLowerCase().includes("purana") || mc.key === "mahapuranas");
                    const isUpanishad = mc.key === "upanishads" || mc.key.includes("upanishad") || UPANISHAD_108_KEYS.includes(mc.key);
                    if (isGita) {
                      setSelectedFirestoreBook("bhagavad_gita");
                    } else if (isRig) {
                      setSelectedFirestoreBook("rigveda");
                    } else if (isRamayana) {
                      setSelectedFirestoreBook("ramayana");
                    } else if (isMaha) {
                      setSelectedFirestoreBook("mahabharata");
                    } else if (isYajur) {
                      setSelectedFirestoreBook("yajurveda");
                    } else if (isUpapurana) {
                      setSelectedFirestoreBook("upapuranas");
                    } else if (isMahapurana) {
                      setSelectedFirestoreBook("mahapuranas");
                    } else if (isUpanishad) {
                      setSelectedFirestoreBook("upanishads");
                    } else if (mc.key === "samaveda" || mc.key === "atharvaveda") {
                      setSelectedFirestoreBook(mc.key as any);
                    } else if (isDharmashastras) {
                      setSelectedFirestoreBook("dharmashastras");
                    } else if (isSixDarshans) {
                      setSelectedFirestoreBook("six_darshans");
                    } else if (isHinduSutras) {
                      setSelectedFirestoreBook("hindu_sutras");
                    } else if (isAgamas) {
                      setSelectedFirestoreBook("agamas");
                    }

                    const matchingBook = SCRIPTURE_BOOKS.find(b => 
                      b.key === mc.key || 
                      b.title.toLowerCase() === mc.title.toLowerCase() ||
                      (isDharmashastras && b.key === "dharmashastras") ||
                      (isSixDarshans && b.key === "six_darshans") ||
                      (isHinduSutras && b.key === "hindu_sutras") ||
                      (isAgamas && b.key === "agamas")
                    );
                    const isHinduScripture = isGita || isRig || isRamayana || isMaha || isYajur || isUpapurana || isMahapurana || isUpanishad || isDharmashastras || isSixDarshans || isHinduSutras || isAgamas || mc.key === "samaveda" || mc.key === "atharvaveda";

                    if (isHinduScripture) {
                      const gitaEl = document.getElementById("gita-view-container") || document.getElementById("gita-title-header");
                      if (gitaEl) {
                        gitaEl.scrollIntoView({ behavior: "smooth", block: "start" });
                        return;
                      }
                    }

                    if (matchingBook && !isMultiTier) {
                      handleSelectBookAction(matchingBook, "1");
                      const gitaEl = document.getElementById("gita-view-container") || document.getElementById("gita-title-header");
                      if (gitaEl) {
                        gitaEl.scrollIntoView({ behavior: "smooth", block: "start" });
                      }
                    } else {
                      setActiveDynamicBook(mc);
                    }
                  }}
                  className="p-3.5 bg-white/[0.03] hover:bg-white/[0.07] border border-white/10 hover:border-amber-500/40 rounded-xl transition-all cursor-pointer flex flex-col justify-between group"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <span className="uppercase text-amber-400 font-bold">{mc.religion}</span>
                      <span className={`px-2 py-0.5 rounded uppercase font-bold text-[9px] ${
                        isChristian ? "bg-amber-500/15 text-amber-300 border border-amber-500/30" :
                        isJudaism ? "bg-amber-500/15 text-amber-300 border border-amber-500/30" :
                        isJainism ? "bg-amber-500/15 text-amber-300 border border-amber-500/30" :
                        isIslam ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30" :
                        isPrayers ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30" :
                        isMultiTier ? "bg-purple-500/15 text-purple-300 border border-purple-500/30" : "bg-blue-500/15 text-blue-300 border border-blue-500/30"
                      }`}>
                        {isChristian ? `${mc.canon || "Biblical"} Canon` : isJudaism ? "Hebrew Sacred Text" : isJainism ? "Jain Sacred Canon" : isIslam ? (mc.collection || "Islam") : isPrayers ? "Liturgy & Hymns" : isMultiTier ? "Kandas & Prashanas" : "Chapters & Verses"}
                      </span>
                    </div>
                    <h4 className="text-sm font-serif font-bold text-slate-100 group-hover:text-amber-300 transition-colors">
                      {mc.title}
                    </h4>
                    {isIslam && mc.license && (
                      <div className="pt-0.5">
                        <span className="inline-block text-[10px] font-mono px-2 py-0.5 rounded-md border font-semibold bg-emerald-500/10 text-emerald-300 border-emerald-500/25">
                          {mc.license}
                        </span>
                      </div>
                    )}
                    {isIslam && mc.credit && (
                      <p className="text-[11px] text-slate-400 leading-snug line-clamp-2" title={mc.credit}>
                        {mc.credit}
                      </p>
                    )}
                    {mc.branches && mc.branches.length > 0 && !isNewHinduCollection && (
                      <div className="text-[11px] text-amber-400/80 font-mono flex items-center gap-1">
                        <Layers className="w-3 h-3 text-amber-400" />
                        <span>Branches: {mc.branches.join(", ")}</span>
                      </div>
                    )}
                  </div>
                  <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-[11px] font-mono text-slate-400 group-hover:text-amber-300">
                    <span>{isMultiTier ? "Explore Canon Tree" : "Read Scripture Canon"}</span>
                    <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        );
      })()}

      {/* CHRISTIAN CANON & SACRED DIVISIONS TOOLBAR */}
      {selectedReligion === "christianity" && (
        <div className="bg-[#0e0e14] border border-amber-500/20 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5 my-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 border border-amber-500/25 rounded-xl text-amber-400">
                <ReligiousIcon bookKey="bible" religion="christianity" className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-serif font-bold text-white flex items-center gap-2">
                  <span>Christian Biblical Canons</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold uppercase">
                    {selectedChristianCanon === "EasternOrthodox" ? "Eastern Orthodox" : selectedChristianCanon === "OrientalOrthodox" ? "Oriental Orthodox" : selectedChristianCanon} Canon
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Select a historic canon tradition and filter sacred books by canonical group and genre.
                </p>
              </div>
            </div>

            {/* Canon Switcher */}
            <div className="flex items-center gap-2 bg-black/40 p-1.5 rounded-xl border border-white/10 self-start md:self-auto flex-wrap">
              <button
                id="canon-btn-protestant"
                onClick={() => handleSelectCanon("Protestant")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono transition-all cursor-pointer flex items-center gap-1.5 ${
                  selectedChristianCanon === "Protestant"
                    ? "bg-amber-500 text-black shadow-md shadow-amber-950/20 font-bold"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <span>Protestant</span>
                <span className="text-[10px] opacity-80">(66)</span>
              </button>
              <button
                id="canon-btn-catholic"
                onClick={() => handleSelectCanon("Catholic")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono transition-all cursor-pointer flex items-center gap-1.5 ${
                  selectedChristianCanon === "Catholic"
                    ? "bg-amber-500 text-black shadow-md shadow-amber-950/20 font-bold"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <span>Catholic</span>
                <span className="text-[10px] opacity-80">(73)</span>
              </button>
              <button
                id="canon-btn-orthodox"
                onClick={() => handleSelectCanon("EasternOrthodox")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono transition-all cursor-pointer flex items-center gap-1.5 ${
                  selectedChristianCanon === "EasternOrthodox"
                    ? "bg-amber-500 text-black shadow-md shadow-amber-950/20 font-bold"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <span>Eastern Orthodox</span>
                <span className="text-[10px] opacity-80">({SCRIPTURE_BOOKS.filter(b => b.canon === "EasternOrthodox").length || 76})</span>
              </button>
              <button
                id="canon-btn-oriental-orthodox"
                onClick={() => handleSelectCanon("OrientalOrthodox")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono transition-all cursor-pointer flex items-center gap-1.5 ${
                  selectedChristianCanon === "OrientalOrthodox"
                    ? "bg-amber-500 text-black shadow-md shadow-amber-950/20 font-bold"
                    : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <span>Oriental Orthodox</span>
                <span className="text-[10px] opacity-80">({SCRIPTURE_BOOKS.filter(b => b.canon === "OrientalOrthodox").length || 5})</span>
              </button>
            </div>
          </div>

          {/* Group / Division Filter Ribbon */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
              Filter by Canonical Group & Division:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "all", label: "All Books" },
                { id: "gospels", label: "Gospel of Jesus Christ" },
                { id: "epistles", label: "The Epistles" },
                { id: "ot", label: "Old Testament" },
                { id: "nt", label: "New Testament" },
                { id: "pentateuch", label: "Pentateuch / Law" },
                { id: "wisdom", label: "Wisdom Literature" },
                { id: "prophets", label: "Prophets" },
                { id: "historical", label: "Historical" },
                { id: "pseudepigrapha", label: "Pseudepigrapha" },
              ].map((grp) => {
                const isActive = christianGroupFilter === grp.id;
                return (
                  <button
                    key={grp.id}
                    id={`christian-group-${grp.id}`}
                    onClick={() => setChristianGroupFilter(grp.id)}
                    className={`px-2.5 py-1 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                      isActive
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold shadow-sm shadow-amber-950/20"
                        : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {grp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* JUDAISM SACRED TEXTS TOOLBAR */}
      {selectedReligion === "judaism" && (
        <div className="bg-[#0e0e14] border border-amber-500/20 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5 my-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/10 border border-amber-500/25 rounded-xl text-amber-400">
                <ReligiousIcon bookKey="torah" religion="judaism" className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-serif font-bold text-white flex items-center gap-2">
                  <span>Jewish Sacred Texts</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 font-bold uppercase">
                    {judaismCollectionFilter === "all" ? "All Hebrew Texts" : judaismCollectionFilter}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Explore Tanakh (39 books), Mishnah (63 tractates), and Talmud Bavli (37 tractates) in authentic Hebrew.
                </p>
              </div>
            </div>
            {/* Collection Switcher */}
            <div className="flex items-center gap-2 bg-black/40 p-1.5 rounded-xl border border-white/10 self-start md:self-auto flex-wrap">
              {[
                { id: "all", label: "All Texts", count: (JUDAISM_BOOKS.length || SCRIPTURE_BOOKS.filter(b => b.religion === "judaism").length) || 139 },
                { id: "Tanakh", label: "Tanakh", count: JUDAISM_BOOKS.filter(b => b.collection === "Tanakh").length || 39 },
                { id: "Mishnah", label: "Mishnah", count: JUDAISM_BOOKS.filter(b => b.collection === "Mishnah").length || 63 },
                { id: "Talmud", label: "Talmud Bavli", count: JUDAISM_BOOKS.filter(b => b.collection === "Talmud").length || 37 }
              ].map(tab => (
                <button
                  key={tab.id}
                  id={`judaism-tab-${tab.id.toLowerCase()}`}
                  onClick={() => {
                    setJudaismCollectionFilter(tab.id as any);
                    setJudaismGroupFilter("all");
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono transition-all cursor-pointer flex items-center gap-1.5 ${
                    judaismCollectionFilter === tab.id
                      ? "bg-amber-500 text-black shadow-md shadow-amber-950/20 font-bold"
                      : "text-slate-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="text-[10px] opacity-80">({tab.count})</span>
                </button>
              ))}
            </div>
          </div>
          {/* Group / Division Filter Ribbon */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
              Filter by Division / Seder:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "all", label: "All Divisions" },
                ...(judaismCollectionFilter === "Tanakh"
                  ? [
                      { id: "Torah", label: "Torah (Law)" },
                      { id: "Nevi'im", label: "Nevi'im (Prophets)" },
                      { id: "Ketuvim", label: "Ketuvim (Writings)" }
                    ]
                  : [
                      { id: "Torah", label: "Torah" },
                      { id: "Nevi'im", label: "Nevi'im" },
                      { id: "Ketuvim", label: "Ketuvim" },
                      { id: "Zeraim", label: "Seder Zeraim" },
                      { id: "Moed", label: "Seder Moed" },
                      { id: "Nashim", label: "Seder Nashim" },
                      { id: "Nezikin", label: "Seder Nezikin" },
                      { id: "Kodashim", label: "Seder Kodashim" },
                      { id: "Tahorot", label: "Seder Tahorot" }
                    ])
              ].map(grp => {
                const isActive = judaismGroupFilter === grp.id;
                return (
                  <button
                    key={grp.id}
                    id={`judaism-group-${grp.id.toLowerCase().replace(/[^a-z0-9]/g, '')}`}
                    onClick={() => setJudaismGroupFilter(grp.id)}
                    className={`px-2.5 py-1 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                      isActive
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold shadow-sm shadow-amber-950/20"
                        : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {grp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Buddhism Toolbar: Collection / Pitaka Ribbon */}
      {selectedReligion === "buddhism" && (
        <div className="bg-[#12131a] border border-amber-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <h4 className="text-xs font-mono uppercase tracking-widest text-amber-400 font-bold">
                Pali Canon (Tipiṭaka) & Buddhist Canons
              </h4>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Theravada Pali Canon & Mahayana Classics
            </span>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
              Filter by Collection / Pitaka:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {dynamicBuddhismGroups.map(grp => {
                const isActive = buddhismGroupFilter === grp.id;
                return (
                  <button
                    key={grp.id}
                    id={`buddhism-group-${grp.id.toLowerCase().replace(/[^a-z0-9]/g, '')}`}
                    onClick={() => setBuddhismGroupFilter(grp.id)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                      isActive
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold shadow-sm shadow-amber-950/20"
                        : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {grp.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Jainism Toolbar: Collection Group Ribbon */}
      {selectedReligion === "jainism" && (() => {
        const svetambaraBooks = SCRIPTURE_BOOKS.filter(
          b => b.religion === "jainism" && b.group === "Svetambara Agamas"
        );
        const engCount = svetambaraBooks.filter(b => (b.lang || b.language) === "English").length;
        const prakritCount = svetambaraBooks.filter(b => (b.lang || b.language) === "Prakrit").length;

        return (
          <div className="bg-[#12131a] border border-amber-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
            {!jainCanonicalNoteDismissed && (
              <div
                id="jain-canonical-note"
                role="note"
                className="flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs leading-relaxed"
              >
                <div className="flex items-start gap-2">
                  <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Some canonical texts (for example the Bhagavati, Sthananga and the Upangas) are not yet included.
                  </span>
                </div>
                <button
                  type="button"
                  id="dismiss-jain-canonical-note"
                  onClick={() => {
                    setJainCanonicalNoteDismissed(true);
                    try {
                      window.sessionStorage?.setItem("jain_canonical_note_dismissed", "1");
                    } catch {
                      // sessionStorage optional
                    }
                  }}
                  aria-label="Dismiss note"
                  className="p-0.5 rounded text-amber-300/80 hover:text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <h4 className="text-xs font-mono uppercase tracking-widest text-amber-400 font-bold">
                  Jain Agamas, Philosophy & Sacred Literature
                </h4>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Svetambara Agamas, Prakrit, Apabhramsa & Sanskrit Treatises
              </span>
            </div>

            <div className="space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
                Filter by Collection / Group:
              </span>
              <div className="flex flex-wrap items-start gap-1.5">
                {dynamicJainismGroups.map(grp => {
                  const isActive = jainismGroupFilter === grp.id;
                  const isSecondaryGroup = grp.id === "About Jainism" || grp.id === "Jain Inscriptions";
                  return (
                    <div key={grp.id} className="flex flex-col items-start">
                      <button
                        id={`jainism-group-${grp.id.toLowerCase().replace(/[^a-z0-9]/g, '')}`}
                        onClick={() => setJainismGroupFilter(grp.id)}
                        className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                          isActive
                            ? "bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold shadow-sm shadow-amber-950/20"
                            : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                        }`}
                      >
                        {grp.label}
                      </button>
                      {isSecondaryGroup && (
                        <span className="mt-1 px-0.5 text-[10px] text-slate-400 italic leading-tight max-w-[180px]">
                          Introductory and scholarly works, not scripture.
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {jainismGroupFilter === "Svetambara Agamas" && (
              <div className="pt-3 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold">
                  Svetambara Agamas Edition:
                </span>
                <div className="inline-flex flex-wrap items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                  {[
                    { id: "all", label: `All (${svetambaraBooks.length})` },
                    { id: "English", label: `English translations (${engCount})` },
                    { id: "Prakrit", label: `Prakrit originals (${prakritCount})` }
                  ].map(opt => {
                    const active = svetambaraLangFilter === opt.id;
                    return (
                      <button
                        key={opt.id}
                        id={`svetambara-lang-${opt.id.toLowerCase()}`}
                        onClick={() => setSvetambaraLangFilter(opt.id as "all" | "English" | "Prakrit")}
                        className={`px-3 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                          active
                            ? "bg-amber-500 text-black font-bold shadow-sm"
                            : "text-slate-400 hover:text-white hover:bg-white/5"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* Greek Mythology Toolbar: Collection Filter Ribbon */}
      {selectedReligion === "greek_mythology" && (
        <div className="bg-[#12131a] border border-sky-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse" />
              <h4 className="text-xs font-mono uppercase tracking-widest text-sky-300 font-bold">
                Greek Mythology (Ancient Greek &amp; English)
              </h4>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Holy Scripture Books / Greek Mythology
            </span>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
              Filter by Collection:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                id="greek-myth-collection-all"
                onClick={() => setGreekMythCollectionFilter("all")}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                  greekMythCollectionFilter === "all"
                    ? "bg-sky-500/20 border-sky-500/60 text-sky-300 font-bold shadow-sm"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                }`}
              >
                All Collections ({greekMythologyBooks.length})
              </button>
              {GREEK_MYTHOLOGY_COLLECTIONS.map((colName) => {
                const count = greekMythologyBooks.filter((b) => b.collection === colName).length;
                const isActive = greekMythCollectionFilter === colName;
                return (
                  <button
                    key={colName}
                    type="button"
                    id={`greek-myth-collection-${colName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    onClick={() => setGreekMythCollectionFilter(colName)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                      isActive
                        ? "bg-sky-500/20 border-sky-500/60 text-sky-300 font-bold shadow-sm"
                        : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {colName} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mesopotamian Mythology Toolbar: Collection Filter Ribbon */}
      {selectedReligion === "mesopotamian_mythology" && (
        <div className="bg-[#12131a] border border-teal-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse" />
              <h4 className="text-xs font-mono uppercase tracking-widest text-teal-300 font-bold">
                Mesopotamian Mythology (English Translation)
              </h4>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Holy Scripture Books / Mesopotamian Mythology
            </span>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
              Filter by Collection:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                id="mesopotamian-myth-collection-all"
                onClick={() => setMesopotamianMythCollectionFilter("all")}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                  mesopotamianMythCollectionFilter === "all"
                    ? "bg-teal-500/20 border-teal-500/60 text-teal-300 font-bold shadow-sm"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                }`}
              >
                All Collections ({mesopotamianMythologyBooks.length})
              </button>
              {MESOPOTAMIAN_MYTHOLOGY_COLLECTIONS.map((colName) => {
                const count = mesopotamianMythologyBooks.filter((b) => b.collection === colName).length;
                const isActive = mesopotamianMythCollectionFilter === colName;
                return (
                  <button
                    key={colName}
                    type="button"
                    id={`mesopotamian-myth-collection-${colName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    onClick={() => setMesopotamianMythCollectionFilter(colName)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                      isActive
                        ? "bg-teal-500/20 border-teal-500/60 text-teal-300 font-bold shadow-sm"
                        : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {colName} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Norse Mythology Toolbar: Collection Filter Ribbon */}
      {selectedReligion === "norse_mythology" && (
        <div className="bg-[#12131a] border border-indigo-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
              <h4 className="text-xs font-mono uppercase tracking-widest text-indigo-300 font-bold">
                Norse Mythology (Old Norse &amp; English)
              </h4>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Holy Scripture Books / Norse Mythology
            </span>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
              Filter by Collection:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                id="norse-myth-collection-all"
                onClick={() => setNorseMythCollectionFilter("all")}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                  norseMythCollectionFilter === "all"
                    ? "bg-indigo-500/20 border-indigo-500/60 text-indigo-300 font-bold shadow-sm"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                }`}
              >
                All Collections ({norseMythologyBooks.length})
              </button>
              {NORSE_MYTHOLOGY_COLLECTIONS.map((colName) => {
                const count = norseMythologyBooks.filter((b) => b.collection === colName).length;
                const isActive = norseMythCollectionFilter === colName;
                return (
                  <button
                    key={colName}
                    type="button"
                    id={`norse-myth-collection-${colName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    onClick={() => setNorseMythCollectionFilter(colName)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                      isActive
                        ? "bg-indigo-500/20 border-indigo-500/60 text-indigo-300 font-bold shadow-sm"
                        : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {colName} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* World Mythology & Epics Toolbar: Collection Filter Ribbon */}
      {selectedReligion === "world_mythology_epics" && (
        <div className="bg-[#12131a] border border-red-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
              <h4 className="text-xs font-mono uppercase tracking-widest text-red-300 font-bold">
                World Mythology &amp; Epics
              </h4>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Holy Scripture Books / World Mythology &amp; Epics
            </span>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
              Filter by Collection:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                id="world-myth-collection-all"
                onClick={() => setWorldMythCollectionFilter("all")}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                  worldMythCollectionFilter === "all"
                    ? "bg-red-500/20 border-red-500/60 text-red-300 font-bold shadow-sm"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                }`}
              >
                All Collections ({worldMythologyBooks.length})
              </button>
              {WORLD_MYTHOLOGY_COLLECTIONS.map((colName) => {
                const count = worldMythologyBooks.filter((b) => b.collection === colName).length;
                const isActive = worldMythCollectionFilter === colName;
                return (
                  <button
                    key={colName}
                    type="button"
                    id={`world-myth-collection-${colName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    onClick={() => setWorldMythCollectionFilter(colName)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                      isActive
                        ? "bg-red-500/20 border-red-500/60 text-red-300 font-bold shadow-sm"
                        : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {colName} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Taoism Toolbar: Collection Filter Ribbon */}
      {selectedReligion === "taoism" && (
        <div className="bg-[#12131a] border border-emerald-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <h4 className="text-xs font-mono uppercase tracking-widest text-emerald-300 font-bold">
                Taoism
              </h4>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Holy Scripture Books / Taoism
            </span>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
              Filter by Collection:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                id="taoism-collection-all"
                onClick={() => setTaoismCollectionFilter("all")}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                  taoismCollectionFilter === "all"
                    ? "bg-emerald-500/20 border-emerald-500/60 text-emerald-300 font-bold shadow-sm"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                }`}
              >
                All Collections ({taoismBooks.length})
              </button>
              {TAOISM_COLLECTIONS.map((colName) => {
                const count = taoismBooks.filter((b) => b.collection === colName).length;
                const isActive = taoismCollectionFilter === colName;
                return (
                  <button
                    key={colName}
                    type="button"
                    id={`taoism-collection-${colName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    onClick={() => setTaoismCollectionFilter(colName)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                      isActive
                        ? "bg-emerald-500/20 border-emerald-500/60 text-emerald-300 font-bold shadow-sm"
                        : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {colName} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Egyptian Mythology Toolbar: Collection Filter Ribbon */}
      {selectedReligion === "egyptian_mythology" && (
        <div className="bg-[#12131a] border border-amber-500/25 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <h4 className="text-xs font-mono uppercase tracking-widest text-amber-300 font-bold">
                Egyptian Mythology
              </h4>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Holy Scripture Books / Egyptian Mythology
            </span>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
              Filter by Collection:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                id="egyptian-collection-all"
                onClick={() => setEgyptianCollectionFilter("all")}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                  egyptianCollectionFilter === "all"
                    ? "bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold shadow-sm"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                }`}
              >
                All Collections ({egyptianMythologyBooks.length})
              </button>
              {EGYPTIAN_MYTHOLOGY_COLLECTIONS.map((colName) => {
                const count = egyptianMythologyBooks.filter((b) => b.collection === colName).length;
                const isActive = egyptianCollectionFilter === colName;
                return (
                  <button
                    key={colName}
                    type="button"
                    id={`egyptian-collection-${colName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    onClick={() => setEgyptianCollectionFilter(colName)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                      isActive
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold shadow-sm"
                        : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {colName} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Zoroastrianism Toolbar: Collection Filter Ribbon */}
      {selectedReligion === "zoroastrianism" && (
        <div className="bg-[#12131a] border border-orange-500/25 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
              <h4 className="text-xs font-mono uppercase tracking-widest text-orange-300 font-bold">
                Zoroastrianism
              </h4>
            </div>
            <span className="text-[11px] font-mono text-slate-400">
              Holy Scripture Books / Zoroastrianism
            </span>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
              Filter by Collection:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                id="zoroastrian-collection-all"
                onClick={() => setZoroastrianCollectionFilter("all")}
                className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                  zoroastrianCollectionFilter === "all"
                    ? "bg-orange-500/20 border-orange-500/60 text-orange-300 font-bold shadow-sm"
                    : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                }`}
              >
                All Collections ({zoroastrianBooks.length})
              </button>
              {ZOROASTRIANISM_COLLECTIONS.map((colName) => {
                const count = zoroastrianBooks.filter((b) => b.collection === colName).length;
                const isActive = zoroastrianCollectionFilter === colName;
                return (
                  <button
                    key={colName}
                    type="button"
                    id={`zoroastrian-collection-${colName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                    onClick={() => setZoroastrianCollectionFilter(colName)}
                    className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                      isActive
                        ? "bg-orange-500/20 border-orange-500/60 text-orange-300 font-bold shadow-sm"
                        : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    {colName} ({count})
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Prayers & Hymns Toolbar: Filter by Religion */}
      {selectedReligion === "prayers" && (() => {
        const hinduCount = SCRIPTURE_BOOKS.filter(b => b.key === "hindu_prayers").length;
        const jewishCount = (jewishPrayerBooks.length > 0 ? jewishPrayerBooks : JUDAISM_PRAYER_BOOKS).length;
        const sikhCount = sikhNitnemPrayers.length;
        const zoroastrianCount = zoroastrianBooks.filter(
          b => b.collection === "Gathas" || b.collection === "Yashts and Prayers"
        ).length;
        const greekCount = greekMythologyBooks.filter(b => b.collection === "Hymns").length;
        const mesopotamianCount = mesopotamianMythologyBooks.filter(
          b => b.slug === "lifting-of-the-hand" || (b.collection === "Prayers and Incantations" && b.title.toLowerCase().includes("lifting of the hand"))
        ).length;
        const totalCount = hinduCount + jewishCount + sikhCount + zoroastrianCount + greekCount + mesopotamianCount;
        const tabs = [
          { id: "all", label: "All Religions", count: totalCount },
          { id: "hinduism", label: "Hinduism", count: hinduCount },
          { id: "judaism", label: "Judaism", count: jewishCount },
          { id: "sikhism", label: "Sikhism", count: sikhCount },
          { id: "zoroastrianism", label: "Zoroastrianism", count: zoroastrianCount },
          { id: "greek_mythology", label: "Greek Mythology", count: greekCount },
          { id: "mesopotamian_mythology", label: "Mesopotamian Mythology", count: mesopotamianCount }
        ];
        return (
          <div className="bg-[#12131a] border border-amber-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                <h4 className="text-xs font-mono uppercase tracking-widest text-amber-300 font-bold">
                  Prayers &amp; Hymns by Religion
                </h4>
              </div>
              <span className="text-[11px] font-mono text-slate-400">
                Linked directly to existing Firestore canons
              </span>
            </div>
            <div className="space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400 font-bold block">
                Filter by Tradition:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {tabs.map((tab) => {
                  const isActive = prayerReligionFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      id={`prayers-religion-${tab.id}`}
                      onClick={() => setPrayerReligionFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs rounded-lg border transition-all cursor-pointer font-medium ${
                        isActive
                          ? "bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold shadow-sm"
                          : "bg-white/5 border-white/10 text-slate-400 hover:text-slate-200 hover:bg-white/10"
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Books Display Grid or Empty State */}
      {(() => {
        const renderBookCard = (book: ScriptureBook) => {
          const bookImg = resolveBookImage(book);
          const isBookmarked = favorites ? favorites.some((f) => f.itemKey === book.key) : false;
          const liveData = masterCanons.find(mc => mc.key === book.key);
          const sikhMeta = book.sikhSource?.kind === "scripture" ? sikhBookMetaMap[book.sikhSource.docId] : undefined;
          const displayCount = book.religion === "jainism"
            ? (book.chapterCount ?? book.divisionsCount)
            : sikhMeta
            ? sikhMeta.totalChapters
            : (liveData?.chapterCount ?? book.divisionsCount);
          const displayDivisionName = book.divisionsName || (liveData ? "Chapter" : "Section");
          return (
            <div
              id={`book-card-${book.key}`}
              key={book.key}
              className="bg-white/[0.03] border border-white/10 hover:border-amber-500/40 hover:bg-white/[0.06] hover:shadow-xl hover:shadow-black/50 rounded-xl transition-all duration-300 flex flex-col justify-between group overflow-hidden"
            >
              {/* IMAGE HEADER */}
              <div 
                className="relative h-44 overflow-hidden cursor-zoom-in group"
                onClick={() => setLightboxBook(book)}
              >
                <img 
                  src={bookImg.url} 
                  alt={book.title} 
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = "https://images.unsplash.com/photo-1506784983877-45594efa4cbe?auto=format&fit=crop&w=600&q=80";
                  }}
                />
                {/* Overlay shadow gradient */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/20 to-transparent"></div>
                
                {/* Floating Bookmark/Pin Star Button */}
                <button
                  id={`bookmark-btn-${book.key}`}
                  onClick={(e) => {
                    e.stopPropagation(); // Prevent opening the lightbox
                    onToggleFavorite?.(book);
                  }}
                  className={`absolute top-3 right-3 p-2 rounded-full border transition-all duration-200 backdrop-blur-sm shadow-md hover:scale-110 cursor-pointer z-10 ${
                    isBookmarked
                      ? "bg-amber-500 text-black border-amber-500 shadow-amber-500/10"
                      : "bg-black/60 hover:bg-black/85 text-white/80 hover:text-white border-white/10"
                  }`}
                  title={isBookmarked ? "Remove Bookmark" : "Add to Bookmarks Shelf"}
                >
                  <Star className={`w-3.5 h-3.5 ${isBookmarked ? "fill-black" : ""}`} />
                </button>

                {/* Quick-zoom label cover inside corner */}
                <span className="absolute bottom-3 right-3 bg-black/85 hover:bg-black p-1.5 px-2.5 rounded-lg text-[10px] text-amber-400 border border-white/10 transition-colors flex items-center gap-1.5 font-mono shadow-lg">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Sacred Image</span>
                </span>
              </div>

              <div className="p-6 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-4">
                  {/* Book Header Label */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className="text-[10px] font-mono px-2.5 py-0.5 rounded-full border border-white/10 bg-white/5 text-amber-300 inline-flex items-center gap-1.5"
                      >
                        <ReligiousIcon bookKey={book.key} religion={book.religion} className="w-3.5 h-3.5" />
                        <span>{book.faith || RELIGION_LABELS[book.religion]}</span>
                      </span>
                      {book.canon && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20 font-bold">
                          {book.canon}
                        </span>
                      )}
                      {book.testament && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-300 border border-purple-500/20">
                          {book.testament}
                        </span>
                      )}
                      {book.group && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-300 border border-blue-500/20">
                          {book.group}
                        </span>
                      )}
                      {book.religion === "jainism" && (book.lang || book.language) && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-teal-500/10 text-teal-300 border border-teal-500/20">
                          {book.lang || book.language}
                        </span>
                      )}
                      {book.religion === "jainism" && book.agama_class && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/25">
                          {book.agama_class}
                        </span>
                      )}
                      {book.religion === "jainism" && (() => {
                        const badge = getJainLicenseBadge(book);
                        return (
                          <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border font-semibold ${badge.className}`}>
                            {badge.label}
                          </span>
                        );
                      })()}
                      {book.religion === "greek_mythology" && book.license && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border font-semibold bg-sky-500/10 text-sky-300 border-sky-500/25">
                          {book.license}
                        </span>
                      )}
                      {book.religion === "mesopotamian_mythology" && book.license && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border font-semibold bg-teal-500/10 text-teal-300 border-teal-500/25">
                          {book.license}
                        </span>
                      )}
                      {book.religion === "norse_mythology" && book.license && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border font-semibold bg-indigo-500/10 text-indigo-300 border-indigo-500/25">
                          {book.license}
                        </span>
                      )}
                      {book.religion === "world_mythology_epics" && book.license && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border font-semibold bg-red-500/10 text-red-300 border-red-500/25">
                          {book.license}
                        </span>
                      )}
                      {book.religion === "taoism" && book.license && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border font-semibold bg-emerald-500/10 text-emerald-300 border-emerald-500/25">
                          {book.license}
                        </span>
                      )}
                      {book.religion === "egyptian_mythology" && book.license && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border font-semibold bg-amber-500/10 text-amber-300 border-amber-500/25">
                          {book.license}
                        </span>
                      )}
                      {book.religion === "zoroastrianism" && book.license && (
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border font-semibold bg-orange-500/10 text-orange-300 border-orange-500/25">
                          {book.license}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-400 font-mono shrink-0">
                      {displayCount} {displayDivisionName}{displayCount === 1 ? "" : "s"}
                    </span>
                  </div>

                  {/* Title */}
                  <div>
                    <h3
                      onClick={book.religion === "jainism" || book.greekSource || book.mesopotamianSource || book.norseSource || book.worldMythSource || book.taoismSource || book.egyptianSource || book.zoroastrianSource ? () => handleSelectBookAction(book) : undefined}
                      className={`text-xl sm:text-2xl font-bold text-white group-hover:text-amber-400 transition-colors inline-flex items-center gap-2.5 ${
                        book.religion === "jainism" || book.sikhSource || book.greekSource || book.mesopotamianSource || book.norseSource || book.worldMythSource || book.taoismSource || book.egyptianSource || book.zoroastrianSource ? "cursor-pointer" : ""
                      } ${
                        /[\u0A00-\u0A7F]/.test(book.title)
                          ? "font-gurmukhi leading-relaxed"
                          : /[\u0370-\u03FF\u1F00-\u1FFF]/.test(book.title)
                          ? "font-greek leading-relaxed"
                          : /[\u0900-\u097F]/.test(book.title)
                          ? "font-serif leading-relaxed"
                          : "font-serif leading-snug"
                      }`}
                    >
                      <ReligiousIcon bookKey={book.key} religion={book.religion} className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" />
                      <span>{book.title}</span>
                    </h3>
                    {book.originalTitle && (
                      <span className={`text-sm block mt-0.5 ml-1 ${
                        /[\u0A00-\u0A7F]/.test(book.originalTitle)
                          ? "font-gurmukhi not-italic font-normal text-amber-200/80 leading-relaxed py-0.5"
                          : /[\u0900-\u097F]/.test(book.originalTitle)
                          ? "font-hindi italic font-light text-slate-400/90 leading-relaxed py-0.5"
                          : "font-serif italic font-light text-slate-400"
                      }`}>
                        {book.originalTitle}
                      </span>
                    )}
                  </div>

                  {/* Description */}
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed font-serif">
                    {book.description}
                  </p>
                  {book.religion === "greek_mythology" && (book.translator || book.credit || book.license || book.greekSource?.alignment) && (
                    <div className="pt-2 border-t border-white/5 space-y-1 text-[11px] font-mono text-slate-300">
                      {book.translator && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Translator:</span>
                          <span>{book.translator}</span>
                        </div>
                      )}
                      {book.credit && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Source:</span>
                          <span>{book.credit}</span>
                        </div>
                      )}
                      {book.license && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">License:</span>
                          <span className="text-sky-300">{book.license}</span>
                        </div>
                      )}
                      {book.greekSource?.alignment && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Alignment:</span>
                          <span className="text-amber-200/90">{book.greekSource.alignment}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {book.religion === "mesopotamian_mythology" && (book.translator || book.credit || book.license || book.mesopotamianSource?.coverage) && (
                    <div className="pt-2 border-t border-white/5 space-y-1 text-[11px] font-mono text-slate-300">
                      {book.translator && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Translator:</span>
                          <span>{book.translator}</span>
                        </div>
                      )}
                      {book.credit && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Source:</span>
                          <span>{book.credit}</span>
                        </div>
                      )}
                      {book.license && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">License:</span>
                          <span className="text-teal-300">{book.license}</span>
                        </div>
                      )}
                      {book.mesopotamianSource?.coverage && (
                        <div className="pt-1 text-amber-200/90">
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Coverage:</span>
                          <span>{book.mesopotamianSource.coverage}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {book.religion === "norse_mythology" && (book.translator || book.credit || book.license || book.norseSource?.coverage) && (
                    <div className="pt-2 border-t border-white/5 space-y-1 text-[11px] font-mono text-slate-300">
                      {book.translator && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Translator:</span>
                          <span>{book.translator}</span>
                        </div>
                      )}
                      {book.credit && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Source:</span>
                          <span>{book.credit}</span>
                        </div>
                      )}
                      {book.license && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">License:</span>
                          <span className="text-indigo-300">{book.license}</span>
                        </div>
                      )}
                      {book.norseSource?.coverage && (
                        <div className="pt-1 text-amber-200/90">
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Coverage:</span>
                          <span>{book.norseSource.coverage}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {book.religion === "world_mythology_epics" && (book.translator || book.credit || book.license) && (
                    <div className="pt-2 border-t border-white/5 space-y-1 text-[11px] font-mono text-slate-300">
                      {book.translator && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Translator:</span>
                          <span>{book.translator}</span>
                        </div>
                      )}
                      {book.credit && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Source:</span>
                          <span>{book.credit}</span>
                        </div>
                      )}
                      {book.license && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">License:</span>
                          <span className="text-red-300">{book.license}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {book.religion === "taoism" && (book.translator || book.credit || book.license) && (
                    <div className="pt-2 border-t border-white/5 space-y-1 text-[11px] font-mono text-slate-300">
                      {book.translator && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Translator:</span>
                          <span>{book.translator}</span>
                        </div>
                      )}
                      {book.credit && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Source:</span>
                          <span>{book.credit}</span>
                        </div>
                      )}
                      {book.license && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">License:</span>
                          <span className="text-emerald-300">{book.license}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {book.religion === "egyptian_mythology" && (book.translator || book.credit || book.license) && (
                    <div className="pt-2 border-t border-white/5 space-y-1 text-[11px] font-mono text-slate-300">
                      {book.translator && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Translator:</span>
                          <span>{book.translator}</span>
                        </div>
                      )}
                      {book.credit && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Source:</span>
                          <span>{book.credit}</span>
                        </div>
                      )}
                      {book.license && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">License:</span>
                          <span className="text-amber-300">{book.license}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {book.religion === "zoroastrianism" && (book.translator || book.credit || book.license) && (
                    <div className="pt-2 border-t border-white/5 space-y-1 text-[11px] font-mono text-slate-300">
                      {book.translator && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Translator:</span>
                          <span>{book.translator}</span>
                        </div>
                      )}
                      {book.credit && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">Source:</span>
                          <span>{book.credit}</span>
                        </div>
                      )}
                      {book.license && (
                        <div>
                          <span className="text-slate-500 uppercase text-[9px] mr-1.5">License:</span>
                          <span className="text-orange-300">{book.license}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Jainism Per-Book Source & Attribution Info Panel */}
                  {book.religion === "jainism" && (
                    <div className="bg-black/30 rounded-lg border border-white/10 overflow-hidden">
                      <button
                        type="button"
                        id={`jain-info-toggle-${book.key}`}
                        onClick={() =>
                          setExpandedJainInfoKeys(prev => ({
                            ...prev,
                            [book.key]: !prev[book.key]
                          }))
                        }
                        className="w-full px-3.5 py-2 flex items-center justify-between text-[11px] font-mono text-slate-300 hover:text-amber-300 hover:bg-white/5 transition-colors cursor-pointer"
                      >
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <Info className="w-3.5 h-3.5 text-amber-400" />
                          <span>Text Info & Attribution</span>
                        </span>
                        {expandedJainInfoKeys[book.key] ? (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>
                      {expandedJainInfoKeys[book.key] && (
                        <div className="px-3.5 py-3 border-t border-white/10 space-y-2 text-[11px] font-mono text-slate-300 bg-[#0b0b10]">
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] block">Credit</span>
                            <span className="text-slate-200">{book.credit || book.attribution || "Not specified"}</span>
                          </div>
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] block">Source Version</span>
                            <span className="text-slate-200">{book.sourceVersion || "Not specified"}</span>
                          </div>
                          {book.sourceUrl && (
                            <div>
                              <span className="text-slate-400 uppercase tracking-wider text-[10px] block">Source URL</span>
                              <a
                                href={book.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-amber-400 hover:text-amber-300 underline inline-flex items-center gap-1 break-all"
                              >
                                <span>{book.sourceUrl}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                            </div>
                          )}
                          <div>
                            <span className="text-slate-400 uppercase tracking-wider text-[10px] block">License</span>
                            <span className="text-slate-200">
                              {book.license || "Not specified"}
                            </span>
                          </div>
                          {book.translator && (
                            <div>
                              <span className="text-slate-400 uppercase tracking-wider text-[10px] block">Translator</span>
                              <span className="text-slate-200">{book.translator}</span>
                            </div>
                          )}
                          {book.attribution && (
                            <div>
                              <span className="text-slate-400 uppercase tracking-wider text-[10px] block">Attribution</span>
                              <span className="text-slate-200">{book.attribution}</span>
                            </div>
                          )}
                          {book.notes && (
                            <div>
                              <span className="text-slate-400 uppercase tracking-wider text-[10px] block">Notes</span>
                              <span className="text-slate-200 whitespace-pre-line">{book.notes}</span>
                            </div>
                          )}
                          {book.text_quality && (
                            <div>
                              <span className="text-slate-400 uppercase tracking-wider text-[10px] block">Text Quality</span>
                              <span className="text-slate-200">{book.text_quality}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Curated Portions */}
                  {book.featuredPortions && book.featuredPortions.length > 0 && (
                    <div className="bg-black/40 rounded-lg p-4 space-y-2.5 border border-white/5">
                      <span className="text-[10px] font-mono uppercase text-slate-400 flex items-center gap-1.5 font-bold">
                        <Star className="w-3 h-3 text-amber-400 fill-amber-400 animate-pulse" /> Suggested Study Portions
                      </span>
                      <div className="space-y-2 text-xs">
                        {book.featuredPortions.map((portion, idx) => (
                          <button
                            id={`suggested-btn-${book.key}-${idx}`}
                            key={idx}
                            onClick={() => handleSelectBookAction(book, portion.reference)}
                            className="w-full text-left p-2.5 rounded-md hover:bg-white/5 border border-transparent hover:border-white/10 transition-colors block group cursor-pointer"
                          >
                            <div className="font-medium text-slate-200 flex items-center justify-between group-hover:text-amber-300">
                              <span>{portion.name}</span>
                              <span className="text-[10px] text-amber-400/70 group-hover:text-amber-300 font-mono">
                                Quick-Read &rarr;
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5 italic leading-tight">
                              {portion.topicMessage}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Action */}
                <div className="mt-6 pt-4 border-t border-white/5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center space-x-1.5 text-[10px] uppercase font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-md">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span>Knowledge Source</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      id={`audio-btn-${book.key}`}
                      onClick={() => handleSelectBookAction(book, undefined, true)}
                      className="px-3 py-2 rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5 cursor-pointer transition-all bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20"
                      title="Listen in Audio Mode"
                    >
                      <Headphones className="w-3.5 h-3.5" />
                      <span>Audio Mode</span>
                    </button>
                    <button
                      id={`read-btn-${book.key}`}
                      onClick={() => handleSelectBookAction(book)}
                      className="px-4 py-2 rounded-lg text-xs font-semibold shadow-md flex items-center space-x-1 cursor-pointer transition-all bg-amber-500 text-black hover:bg-amber-400 hover:shadow-amber-500/10"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Begin Reading</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        };

        if (selectedReligion === "prayers") {
          const q = searchQuery.toLowerCase().trim();
          const matchesQuery = (fields: (string | undefined)[], extraKeywords = "") => {
            if (!q) return true;
            return (
              fields.some((f) => f && f.toLowerCase().includes(q)) ||
              (extraKeywords ? extraKeywords.toLowerCase().includes(q) : false)
            );
          };

          const showSection = (id: string) =>
            Boolean(q) || prayerReligionFilter === "all" || prayerReligionFilter === id;

          const hinduPrayerBooks = showSection("hinduism")
            ? filteredBooks.filter((b) => b.key === "hindu_prayers")
            : [];

          const matchingJewishPrayers = showSection("judaism")
            ? (jewishPrayerBooks.length > 0 ? jewishPrayerBooks : JUDAISM_PRAYER_BOOKS).filter((b) =>
                matchesQuery(
                  [b.title, b.originalTitle, b.description, b.group, b.faith],
                  "jewish liturgy hebrew prayers judaism siddur"
                )
              )
            : [];

          const matchingNitnemPrayers = showSection("sikhism")
            ? sikhNitnemPrayers
                .filter((b) =>
                  matchesQuery(
                    [b.title, b.docId, b.group, b.description],
                    "nitnem sikh sikhism gurbani prayers daily"
                  )
                )
                .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
            : [];

          // Group Nitnem prayers by `time`, preserving order of earliest `order` in each group
          const nitnemGroups: { time: string; minOrder: number; prayers: ScriptureBook[] }[] = [];
          for (const prayer of matchingNitnemPrayers) {
            const timeLabel = prayer.sikhSource?.time || prayer.group || "Daily";
            let grp = nitnemGroups.find((g) => g.time === timeLabel);
            if (!grp) {
              grp = { time: timeLabel, minOrder: Number(prayer.order) || 0, prayers: [] };
              nitnemGroups.push(grp);
            }
            grp.prayers.push(prayer);
          }
          nitnemGroups.sort((a, b) => a.minOrder - b.minOrder);

          const matchingZoroastrianPrayers = showSection("zoroastrianism")
            ? zoroastrianBooks
                .filter(
                  (b) =>
                    (b.collection === "Gathas" || b.collection === "Yashts and Prayers") &&
                    matchesQuery(
                      [b.title, b.docId, b.collection, b.description, b.translator],
                      "zoroastrian zoroastrianism gathas yashts prayers avesta"
                    )
                )
                .sort((a, b) => {
                  const colRank = (c?: string) => (c === "Gathas" ? 0 : 1);
                  const diff = colRank(a.collection) - colRank(b.collection);
                  if (diff !== 0) return diff;
                  return (Number(a.order) || 999) - (Number(b.order) || 999);
                })
            : [];

          const matchingGreekHymns = showSection("greek_mythology")
            ? greekMythologyBooks
                .filter(
                  (b) =>
                    b.collection === "Hymns" &&
                    matchesQuery(
                      [b.title, b.docId, b.slug, b.collection, b.description, b.translator],
                      "greek mythology hymns homeric orphic callimachus"
                    )
                )
                .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999))
            : [];

          const matchingMesopotamianPrayers = showSection("mesopotamian_mythology")
            ? mesopotamianMythologyBooks
                .filter(
                  (b) =>
                    (b.slug === "lifting-of-the-hand" ||
                      (b.collection === "Prayers and Incantations" &&
                        b.title.toLowerCase().includes("lifting of the hand"))) &&
                    matchesQuery(
                      [b.title, b.docId, b.slug, b.collection, b.description, b.translator],
                      "mesopotamian mythology babylonian prayers lifting of the hand incantations"
                    )
                )
                .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999))
            : [];

          const isAnyLinkedLoading =
            (showSection("zoroastrianism") && zoroastrianLoading && zoroastrianBooks.length === 0) ||
            (showSection("greek_mythology") && greekMythLoading && greekMythologyBooks.length === 0) ||
            (showSection("mesopotamian_mythology") && mesopotamianMythLoading && mesopotamianMythologyBooks.length === 0);

          const totalMatches =
            hinduPrayerBooks.length +
            matchingJewishPrayers.length +
            matchingNitnemPrayers.length +
            matchingZoroastrianPrayers.length +
            matchingGreekHymns.length +
            matchingMesopotamianPrayers.length;

          if (totalMatches === 0 && !isAnyLinkedLoading) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-2xl">
                <Search className="w-10 h-10 text-slate-600 mx-auto mb-3 animate-pulse" />
                <h3 className="font-serif text-lg text-slate-200">No prayer books found</h3>
                <p className="text-sm text-slate-400 mt-1 max-w-sm mx-auto">
                  We couldn&rsquo;t find any prayers matching &ldquo;{searchQuery}&rdquo;. Try modifying your search keywords or switching traditions.
                </p>
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setPrayerReligionFilter("all");
                  }}
                  className="mt-4 px-4 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-semibold text-slate-300 transition-all cursor-pointer"
                >
                  Clear Search Filter
                </button>
              </div>
            );
          }

          return (
            <div className="space-y-12">
              {/* 1. Hinduism — 16 Hindu Mantras, Slokas & Aartis */}
              {hinduPrayerBooks.length > 0 && (
                <div className="space-y-5">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h3 className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2.5">
                        <ReligiousIcon bookKey="hindu_prayers" religion="hinduism" className="w-6 h-6 text-amber-500" />
                        <span>Hinduism</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 font-serif">
                        16 Vedic mantras, Upanishadic peace chants, devotional stotrams, and traditional temple aartis.
                      </p>
                    </div>
                    <span className="text-xs font-mono bg-amber-500/10 text-amber-300 border border-amber-500/20 px-2.5 py-1 rounded-full font-bold">
                      16 Prayers
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {hinduPrayerBooks.map(renderBookCard)}
                  </div>
                </div>
              )}

              {/* 2. Judaism — Jewish liturgy (Hebrew) */}
              {matchingJewishPrayers.length > 0 && (
                <div className="pt-8 border-t border-white/10 space-y-6">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h3 className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2.5">
                        <ReligiousIcon bookKey="jewish_prayers" religion="judaism" className="w-6 h-6 text-amber-500" />
                        <span>Judaism — Jewish Liturgy (Hebrew)</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 font-serif">
                        Sacred Hebrew liturgical prayers, Siddur services, festival Machzor rites, and Piyutim from Firestore.
                      </p>
                    </div>
                    <span className="text-xs font-mono bg-amber-500/10 text-amber-300 border border-amber-500/20 px-2.5 py-1 rounded-full font-bold">
                      {matchingJewishPrayers.length} {matchingJewishPrayers.length === 1 ? "Book" : "Books"}
                    </span>
                  </div>

                  <div className="space-y-4">
                    {JEWISH_PRAYER_GROUPS.map((groupName) => {
                      const groupBooks = matchingJewishPrayers
                        .filter((b) => b.group === groupName)
                        .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

                      if (groupBooks.length === 0) return null;

                      const isCollapsed = !searchQuery.trim()
                        ? (collapsedGroups[groupName] ?? (groupName !== "Siddur Ashkenaz"))
                        : (collapsedGroups[`search_${groupName}`] ?? false);

                      return (
                        <div
                          key={groupName}
                          className="border border-white/10 rounded-xl bg-white/[0.02] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedGroups((prev) => {
                                const key = !searchQuery.trim() ? groupName : `search_${groupName}`;
                                return {
                                  ...prev,
                                  [key]: !isCollapsed
                                };
                              })
                            }
                            className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-white/[0.04] transition-colors cursor-pointer group"
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-serif font-semibold text-lg text-white group-hover:text-amber-300 transition-colors">
                                {groupName}
                              </span>
                              <span className="text-xs font-mono bg-white/5 border border-white/10 px-2 py-0.5 rounded-full text-slate-300 font-semibold">
                                ({groupBooks.length})
                              </span>
                            </div>
                            <div className="text-slate-400 group-hover:text-amber-300 transition-colors">
                              {isCollapsed ? (
                                <ChevronRight className="w-5 h-5" />
                              ) : (
                                <ChevronDown className="w-5 h-5" />
                              )}
                            </div>
                          </button>

                          {!isCollapsed && (
                            <div className="p-5 pt-0 border-t border-white/5">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
                                {groupBooks.map(renderBookCard)}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Sikhism — Nitnem (Sikh Daily Prayers) */}
              {matchingNitnemPrayers.length > 0 && (
                <div className="pt-8 border-t border-white/10 space-y-6">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h3 className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2.5">
                        <ReligiousIcon bookKey="sikh_prayers" religion="sikhism" className="w-6 h-6 text-amber-500" />
                        <span>Sikhism — Nitnem (Daily Prayers)</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 font-serif">
                        Daily Sikh devotional compositions ordered by recitation sequence and grouped by time of day.
                      </p>
                    </div>
                    <span className="text-xs font-mono bg-amber-500/10 text-amber-300 border border-amber-500/20 px-2.5 py-1 rounded-full font-bold">
                      {matchingNitnemPrayers.length} {matchingNitnemPrayers.length === 1 ? "Prayer" : "Prayers"}
                    </span>
                  </div>

                  <div className="space-y-4">
                    {nitnemGroups.map(({ time, prayers }) => {
                      const isCollapsed = collapsedNitnemTimes[time] ?? false;
                      return (
                        <div
                          key={time}
                          className="border border-white/10 rounded-xl bg-white/[0.02] overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedNitnemTimes((prev) => ({
                                ...prev,
                                [time]: !isCollapsed
                              }))
                            }
                            className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-white/[0.04] transition-colors cursor-pointer group"
                          >
                            <div className="flex items-center gap-3">
                              <span className="font-serif font-semibold text-lg text-white group-hover:text-amber-300 transition-colors">
                                {time}
                              </span>
                              <span className="text-xs font-mono bg-white/5 border border-white/10 px-2 py-0.5 rounded-full text-slate-300 font-semibold">
                                ({prayers.length})
                              </span>
                            </div>
                            <div className="text-slate-400 group-hover:text-amber-300 transition-colors">
                              {isCollapsed ? (
                                <ChevronRight className="w-5 h-5" />
                              ) : (
                                <ChevronDown className="w-5 h-5" />
                              )}
                            </div>
                          </button>

                          {!isCollapsed && (
                            <div className="p-5 pt-2 border-t border-white/5">
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                                {prayers.map((prayer) => (
                                  <button
                                    key={prayer.key}
                                    type="button"
                                    onClick={() => handleSelectBookAction(prayer, "1")}
                                    className="text-left p-5 rounded-xl border border-white/10 bg-white/[0.03] hover:border-amber-500/40 hover:bg-white/[0.06] transition-all cursor-pointer group flex flex-col justify-between gap-3"
                                  >
                                    <div className="space-y-1.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-amber-500/25 bg-amber-500/10 text-amber-300 font-semibold">
                                          Order {prayer.order}
                                        </span>
                                        {prayer.sikhSource?.totalVerses !== undefined && (
                                          <span className="text-[11px] font-mono text-slate-400">
                                            {prayer.sikhSource.totalVerses} {prayer.sikhSource.totalVerses === 1 ? "verse" : "verses"}
                                          </span>
                                        )}
                                      </div>
                                      <h4 className="text-lg font-gurmukhi font-semibold text-white group-hover:text-amber-300 transition-colors leading-relaxed">
                                        {prayer.title}
                                      </h4>
                                    </div>
                                    <div className="flex items-center justify-between text-xs font-mono text-amber-400/90 pt-2 border-t border-white/5">
                                      <span>{prayer.sikhSource?.time || time}</span>
                                      <span className="inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                                        Read <ArrowRight className="w-3.5 h-3.5" />
                                      </span>
                                    </div>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 4. Zoroastrianism — The Gathas & Yashts and Prayers */}
              {showSection("zoroastrianism") && (matchingZoroastrianPrayers.length > 0 || (zoroastrianLoading && zoroastrianBooks.length === 0)) && (
                <div className="pt-8 border-t border-white/10 space-y-6">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h3 className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-orange-400" />
                        <span>Zoroastrianism — Gathas &amp; Yashts</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 font-serif">
                        Sacred hymns of Zarathushtra (Gathas) and Avestan hymns and prayers (Yashts and Prayers) linked directly from the Zoroastrianism canon.
                      </p>
                    </div>
                    <span className="text-xs font-mono bg-orange-500/10 text-orange-300 border border-orange-500/20 px-2.5 py-1 rounded-full font-bold">
                      {matchingZoroastrianPrayers.length} {matchingZoroastrianPrayers.length === 1 ? "Book" : "Books"}
                    </span>
                  </div>
                  {zoroastrianLoading && zoroastrianBooks.length === 0 ? (
                    <div className="py-8 text-center text-xs font-mono text-slate-400 flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 text-orange-400 animate-spin" />
                      <span>Loading Gathas and Yashts from Firestore...</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {matchingZoroastrianPrayers.map(renderBookCard)}
                    </div>
                  )}
                </div>
              )}

              {/* 5. Greek Mythology — Homeric, Orphic & Callimachus Hymns */}
              {showSection("greek_mythology") && (matchingGreekHymns.length > 0 || (greekMythLoading && greekMythologyBooks.length === 0)) && (
                <div className="pt-8 border-t border-white/10 space-y-6">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h3 className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                        <span>Greek Mythology — Sacred Hymns</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 font-serif">
                        The Homeric Hymns, Orphic Hymns, and Hymns of Callimachus linked directly from the Greek Mythology canon.
                      </p>
                    </div>
                    <span className="text-xs font-mono bg-sky-500/10 text-sky-300 border border-sky-500/20 px-2.5 py-1 rounded-full font-bold">
                      {matchingGreekHymns.length} {matchingGreekHymns.length === 1 ? "Book" : "Books"}
                    </span>
                  </div>
                  {greekMythLoading && greekMythologyBooks.length === 0 ? (
                    <div className="py-8 text-center text-xs font-mono text-slate-400 flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 text-sky-400 animate-spin" />
                      <span>Loading Greek hymns from Firestore...</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {matchingGreekHymns.map(renderBookCard)}
                    </div>
                  )}
                </div>
              )}

              {/* 6. Mesopotamian Mythology — Prayers of the Lifting of the Hand */}
              {showSection("mesopotamian_mythology") && (matchingMesopotamianPrayers.length > 0 || (mesopotamianMythLoading && mesopotamianMythologyBooks.length === 0)) && (
                <div className="pt-8 border-t border-white/10 space-y-6">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h3 className="text-2xl font-serif font-bold text-white tracking-tight flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-teal-400" />
                        <span>Mesopotamian Mythology — Prayers</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 font-serif">
                        Prayers of the Lifting of the Hand linked directly from the Mesopotamian Mythology canon.
                      </p>
                    </div>
                    <span className="text-xs font-mono bg-teal-500/10 text-teal-300 border border-teal-500/20 px-2.5 py-1 rounded-full font-bold">
                      {matchingMesopotamianPrayers.length} {matchingMesopotamianPrayers.length === 1 ? "Book" : "Books"}
                    </span>
                  </div>
                  {mesopotamianMythLoading && mesopotamianMythologyBooks.length === 0 ? (
                    <div className="py-8 text-center text-xs font-mono text-slate-400 flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 text-teal-400 animate-spin" />
                      <span>Loading Prayers of the Lifting of the Hand from Firestore...</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {matchingMesopotamianPrayers.map(renderBookCard)}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        }

        // Standard Grid for non-prayers or All view
        if (filteredBooks.length === 0) {
          return (
            <div className="py-16 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-2xl">
              <Search className="w-10 h-10 text-slate-600 mx-auto mb-3 animate-pulse" />
              <h3 className="font-serif text-lg text-slate-200">No scripture canons found</h3>
              <p className="text-sm text-slate-400 mt-1 max-w-sm mx-auto">
                We couldn&rsquo;t find any books matching &ldquo;{searchQuery}&rdquo;. Try modifying your search keywords or switching traditions.
              </p>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedReligion("all");
                }}
                className="mt-4 px-4 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-xs font-semibold text-slate-300 transition-all cursor-pointer"
              >
                Clear Search Filter
              </button>
            </div>
          );
        }

        if (selectedReligion === "buddhism" && searchQuery.trim() === "" && buddhismGroupFilter === "all") {
          const groupMap = new Map<string, ScriptureBook[]>();
          const otherBooks: ScriptureBook[] = [];

          for (const b of filteredBooks) {
            if (b.group) {
              if (!groupMap.has(b.group)) {
                groupMap.set(b.group, []);
              }
              groupMap.get(b.group)!.push(b);
            } else {
              otherBooks.push(b);
            }
          }

          const sortedGroups = Array.from(groupMap.entries()).sort((a, b) => {
            const minA = Math.min(...a[1].map(x => typeof x.order === "number" ? x.order : 999));
            const minB = Math.min(...b[1].map(x => typeof x.order === "number" ? x.order : 999));
            return minA - minB;
          });

          const GROUP_CONFIG: Record<string, { color: string; title: string; subtitle: string }> = {
            "Vinaya Pitaka": {
              color: "bg-indigo-400",
              title: "Vinaya Pitaka (Monastic Rules & Discipline)",
              subtitle: "Khandhaka, Parivāra & Monastic Code"
            },
            "Sutta Pitaka": {
              color: "bg-amber-400",
              title: "Sutta Pitaka (The Major Discourses)",
              subtitle: "Dīgha, Majjhima, Saṁyutta & Aṅguttara Nikāyas"
            },
            "Khuddaka Nikaya": {
              color: "bg-emerald-400",
              title: "Khuddaka Nikaya (Minor Collection & Verses)",
              subtitle: "Dhammapada, Udāna, Itivuttaka, Sutta Nipāta & Verses of Elders"
            },
            "Abhidhamma Pitaka": {
              color: "bg-purple-400",
              title: "Abhidhamma Pitaka (Higher Teachings & Psychological Philosophy)",
              subtitle: "Dhammasaṅgaṇī, Vibhaṅga, Dhātukathā, Puggalapaññatti, Kathāvatthu, Yamaka & Paṭṭhāna"
            },
            "Mahayana Sutras": {
              color: "bg-sky-400",
              title: "Mahayana Sutras (महायान सूत्र)",
              subtitle: "The Lotus Sutra, The Heart Sutra & Lalitavistara Sutra"
            }
          };

          return (
            <div className="space-y-10">
              {sortedGroups.map(([groupName, booksInGroup]) => {
                const conf = GROUP_CONFIG[groupName] || {
                  color: "bg-amber-400",
                  title: groupName,
                  subtitle: `${groupName} Canonical Collections`
                };
                return (
                  <div key={groupName} className="space-y-4">
                    <div className="flex items-center justify-between border-b border-amber-500/20 pb-2">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-2.5 h-2.5 rounded-full ${conf.color}`} />
                        <h3 className="font-serif text-lg font-bold text-amber-200">
                          {conf.title}
                        </h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                          {booksInGroup.length} Books
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                        {conf.subtitle}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {booksInGroup.map(renderBookCard)}
                    </div>
                  </div>
                );
              })}

              {otherBooks.length > 0 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                      <h3 className="font-serif text-lg font-bold text-slate-200">
                        Mahayana & Classic Buddhist Literature
                      </h3>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                        {otherBooks.length} Works
                      </span>
                    </div>
                    <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                      Heart Sutra, Lotus Sutra & Classics
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {otherBooks.map(renderBookCard)}
                  </div>
                </div>
              )}
            </div>
          );
        }

        if (selectedReligion === "jainism" && searchQuery.trim() === "" && jainismGroupFilter === "all") {
          const groupMap = new Map<string, ScriptureBook[]>();
          for (const grp of JAINISM_GROUPS) {
            groupMap.set(grp, []);
          }

          for (const b of filteredBooks) {
            if (b.group && groupMap.has(b.group)) {
              groupMap.get(b.group)!.push(b);
            }
          }

          const sortedGroups = Array.from(groupMap.entries())
            .filter(([, list]) => list.length > 0)
            .sort((a, b) => (JAIN_GROUP_ORDER[a[0]] ?? 99) - (JAIN_GROUP_ORDER[b[0]] ?? 99))
            .map(([grpName, list]) => [
              grpName,
              [...list].sort((x, y) => {
                const oX = typeof x.order === "number" ? x.order : 999;
                const oY = typeof y.order === "number" ? y.order : 999;
                return oX !== oY ? oX - oY : x.title.localeCompare(y.title);
              })
            ] as [string, ScriptureBook[]]);

          const JAIN_GROUP_CONFIG: Record<string, { color: string; title: string; subtitle: string }> = {
            "Svetambara Agamas": {
              color: "bg-amber-400",
              title: "Svetambara Agamas (श्वेताम्बर आगम)",
              subtitle: "Angas, Mulasutras, Chedasutras & Prakrit Root Texts"
            },
            "Jain Narrative and Poetry": {
              color: "bg-rose-400",
              title: "Jain Narrative and Poetry",
              subtitle: "Prakrit Satire, Apabhramsa Epics & Classical Stories"
            },
            "Jain Philosophy": {
              color: "bg-indigo-400",
              title: "Jain Philosophy & Logic (Nyāya & Darśana)",
              subtitle: "Anekantavada, Syadvada, Pramana & Philosophical Q&A"
            },
            "Pan-Jain Texts": {
              color: "bg-emerald-400",
              title: "Pan-Jain Texts",
              subtitle: "Universal Jain Philosophical Classics Across Traditions"
            },
            "Digambara Later Works": {
              color: "bg-sky-400",
              title: "Digambara Later Works",
              subtitle: "Classical Digambara Ethics & Spiritual Treatises"
            },
            "About Jainism": {
              color: "bg-teal-400",
              title: "About Jainism",
              subtitle: "Introductory and scholarly works, not scripture."
            },
            "Jain Inscriptions": {
              color: "bg-purple-400",
              title: "Jain Inscriptions",
              subtitle: "Introductory and scholarly works, not scripture."
            }
          };

          const allSvetambaraBooks = SCRIPTURE_BOOKS.filter(
            b => b.religion === "jainism" && b.group === "Svetambara Agamas"
          );
          const svetEngCount = allSvetambaraBooks.filter(b => (b.lang || b.language) === "English").length;
          const svetPrakritCount = allSvetambaraBooks.filter(b => (b.lang || b.language) === "Prakrit").length;

          return (
            <div className="space-y-10">
              {sortedGroups.map(([groupName, booksInGroup]) => {
                const conf = JAIN_GROUP_CONFIG[groupName] || {
                  color: "bg-amber-400",
                  title: groupName,
                  subtitle: `${groupName} Jain Texts`
                };
                return (
                  <div key={groupName} className="space-y-4">
                    <div className="flex flex-col gap-3 border-b border-amber-500/20 pb-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <div className={`w-2.5 h-2.5 rounded-full ${conf.color}`} />
                          <h3 className="font-serif text-lg font-bold text-amber-200">
                            {conf.title}
                          </h3>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                            {booksInGroup.length} {booksInGroup.length === 1 ? "Book" : "Books"}
                          </span>
                        </div>
                        <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                          {conf.subtitle}
                        </span>
                      </div>

                      {groupName === "Svetambara Agamas" && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                            Edition Filter:
                          </span>
                          <div className="inline-flex flex-wrap items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                            {[
                              { id: "all", label: `All (${allSvetambaraBooks.length})` },
                              { id: "English", label: `English translations (${svetEngCount})` },
                              { id: "Prakrit", label: `Prakrit originals (${svetPrakritCount})` }
                            ].map(opt => {
                              const active = svetambaraLangFilter === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  onClick={() => setSvetambaraLangFilter(opt.id as "all" | "English" | "Prakrit")}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-mono transition-all cursor-pointer ${
                                    active
                                      ? "bg-amber-500 text-black font-bold shadow-sm"
                                      : "text-slate-400 hover:text-white hover:bg-white/5"
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {booksInGroup.map(renderBookCard)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }

        if (selectedReligion === "greek_mythology") {
          if (greekMythLoading && greekMythologyBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-sky-500/20 rounded-2xl space-y-3">
                <Loader2 className="w-8 h-8 text-sky-400 animate-spin mx-auto" />
                <p className="text-sm font-mono text-slate-400">Loading Greek Mythology collections from Firestore...</p>
              </div>
            );
          }

          if (filteredBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-2xl space-y-2">
                <Search className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <h3 className="font-serif text-lg text-slate-200">No Greek Mythology books found</h3>
                <p className="text-sm text-slate-400 max-w-sm mx-auto">
                  Try clearing your search or selecting another collection.
                </p>
              </div>
            );
          }

          const collectionsToShow = GREEK_MYTHOLOGY_COLLECTIONS.filter(
            (colName) => filteredBooks.some((b) => b.collection === colName)
          );

          return (
            <div className="space-y-10">
              {collectionsToShow.map((colName) => {
                const booksInCol = filteredBooks
                  .filter((b) => b.collection === colName)
                  .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
                const subtitle =
                  colName === "Hymns"
                    ? "Homeric, Orphic & Callimachus hymns with hymn titles & English translations"
                    : colName === "Mythological Handbook"
                    ? "Systematic handbook of Greek myths with chapter titles and section references"
                    : colName === "Epics"
                    ? "Homeric epics in Ancient Greek & English with line numbers"
                    : "Ancient Greek cosmogony and didactic poetry with English translation";
                return (
                  <div key={colName} className="space-y-4">
                    <div className="flex items-center justify-between border-b border-sky-500/25 pb-2.5 flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                        <h3 className="font-serif text-xl font-bold text-sky-200">
                          {colName}
                        </h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-300 border border-sky-500/25">
                          {booksInCol.length} {booksInCol.length === 1 ? "Book" : "Books"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                        {subtitle}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {booksInCol.map(renderBookCard)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }

        if (selectedReligion === "mesopotamian_mythology") {
          if (mesopotamianMythLoading && mesopotamianMythologyBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-teal-500/20 rounded-2xl space-y-3">
                <Loader2 className="w-8 h-8 text-teal-400 animate-spin mx-auto" />
                <p className="text-sm font-mono text-slate-400">Loading Mesopotamian Mythology collections from Firestore...</p>
              </div>
            );
          }

          if (filteredBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-2xl space-y-2">
                <Search className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <h3 className="font-serif text-lg text-slate-200">No Mesopotamian Mythology books found</h3>
                <p className="text-sm text-slate-400 max-w-sm mx-auto">
                  Try clearing your search or selecting another collection.
                </p>
              </div>
            );
          }

          const collectionsToShow = MESOPOTAMIAN_MYTHOLOGY_COLLECTIONS.filter(
            (colName) => filteredBooks.some((b) => b.collection === colName)
          );

          return (
            <div className="space-y-10">
              {collectionsToShow.map((colName) => {
                const booksInCol = filteredBooks
                  .filter((b) => b.collection === colName)
                  .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
                const subtitle =
                  colName === "Creation"
                    ? "Babylonian creation myth in English translation across seven tablets"
                    : colName === "Underworld"
                    ? "Mesopotamian underworld poem in English translation"
                    : colName === "Prayers and Incantations"
                    ? "Ancient Babylonian prayers and incantations in English translation with line, column, and section references"
                    : "Ancient Mesopotamian heroic epic in English translation with column and line references";
                return (
                  <div key={colName} className="space-y-4">
                    <div className="flex items-center justify-between border-b border-teal-500/25 pb-2.5 flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-teal-400" />
                        <h3 className="font-serif text-xl font-bold text-teal-200">
                          {colName}
                        </h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-300 border border-teal-500/25">
                          {booksInCol.length} {booksInCol.length === 1 ? "Book" : "Books"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                        {subtitle}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {booksInCol.map(renderBookCard)}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }

        if (selectedReligion === "norse_mythology") {
          if (norseMythLoading && norseMythologyBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-indigo-500/20 rounded-2xl space-y-3">
                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
                <p className="text-sm font-mono text-slate-400">Loading Norse Mythology collections from Firestore...</p>
              </div>
            );
          }

          if (filteredBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-2xl space-y-2">
                <Search className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <h3 className="font-serif text-lg text-slate-200">No Norse Mythology books found</h3>
                <p className="text-sm text-slate-400 max-w-sm mx-auto">
                  Try clearing your search or selecting another collection.
                </p>
              </div>
            );
          }

          const collectionsToShow = NORSE_MYTHOLOGY_COLLECTIONS.filter(
            (colName) => filteredBooks.some((b) => b.collection === colName)
          );

          return (
            <div className="space-y-10">
              {collectionsToShow.map((colName) => {
                const booksInCol = filteredBooks
                  .filter((b) => b.collection === colName)
                  .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
                return (
                  <div key={colName} className="space-y-6">
                    <div className="flex items-center justify-between border-b border-indigo-500/25 pb-2.5 flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-indigo-400" />
                        <h3 className="font-serif text-xl font-bold text-indigo-200">
                          {colName}
                        </h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/25">
                          {booksInCol.length} {booksInCol.length === 1 ? "Book" : "Books"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                        Old Norse &amp; English Eddic texts, grouped by cycle or part
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {booksInCol.map(renderBookCard)}
                    </div>

                    {/* Grouped chapter directory for each book in collection */}
                    {booksInCol.map((book) => {
                      const chapterGroups = book.norseSource?.chapterGroups || [];
                      if (chapterGroups.length === 0) return null;
                      const groupOrder: string[] = [];
                      const grouped = new Map<string, typeof chapterGroups>();
                      for (const ch of chapterGroups) {
                        const g = ch.group || book.collection || "Poems";
                        if (!grouped.has(g)) {
                          grouped.set(g, []);
                          groupOrder.push(g);
                        }
                        grouped.get(g)!.push(ch);
                      }
                      const groupLabel = book.norseSource?.chapterGroupLabel || "Group";
                      const isPartGrouped = groupLabel === "Part";
                      return (
                        <div key={`${book.key}-chapters`} className="bg-[#12131a] border border-indigo-500/20 rounded-2xl p-4 sm:p-5 space-y-6 shadow-xl">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
                            <h4 className="font-serif text-base font-bold text-white">
                              {book.title} — Chapters by {groupLabel}
                            </h4>
                            <span className="text-[11px] font-mono text-indigo-300">
                              {chapterGroups.length} {isPartGrouped ? (chapterGroups.length === 1 ? "Chapter" : "Chapters") : (chapterGroups.length === 1 ? "Poem" : "Poems")}
                            </span>
                          </div>
                          {groupOrder.map((groupName) => {
                            const items = grouped.get(groupName) || [];
                            return (
                              <div key={groupName} className="space-y-3">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-indigo-400/80" />
                                  <h5 className="font-serif text-sm font-bold text-indigo-200 tracking-wide">
                                    {groupName}
                                  </h5>
                                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/25">
                                    {items.length}
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                  {items.map((ch) => (
                                    <button
                                      key={ch.number}
                                      type="button"
                                      id={`norse-ch-btn-${book.slug || book.key}-${ch.number}`}
                                      onClick={() => handleSelectBookAction(book, String(ch.number))}
                                      className="text-left px-3 py-2.5 rounded-xl bg-white/[0.02] hover:bg-indigo-500/15 border border-white/5 hover:border-indigo-500/40 transition-all flex items-start gap-2.5 cursor-pointer group/ch"
                                    >
                                      <span className="text-[10px] font-mono font-bold text-indigo-300 bg-indigo-500/10 border border-indigo-500/25 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                                        {ch.number}
                                      </span>
                                      <span className="text-xs font-serif text-slate-200 group-hover/ch:text-white leading-snug">
                                        {ch.title}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        }

        if (selectedReligion === "world_mythology_epics") {
          if (worldMythLoading && worldMythologyBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-red-500/20 rounded-2xl space-y-3">
                <Loader2 className="w-8 h-8 text-red-400 animate-spin mx-auto" />
                <p className="text-sm font-mono text-slate-400">Loading World Mythology &amp; Epics collections from Firestore...</p>
              </div>
            );
          }

          if (filteredBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-2xl space-y-2">
                <Search className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <h3 className="font-serif text-lg text-slate-200">No World Mythology &amp; Epics books found</h3>
                <p className="text-sm text-slate-400 max-w-sm mx-auto">
                  Try clearing your search or selecting another collection.
                </p>
              </div>
            );
          }

          const collectionsToShow = WORLD_MYTHOLOGY_COLLECTIONS.filter(
            (colName) => filteredBooks.some((b) => b.collection === colName)
          );

          return (
            <div className="space-y-10">
              {collectionsToShow.map((colName) => {
                const booksInCol = filteredBooks
                  .filter((b) => b.collection === colName)
                  .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
                return (
                  <div key={colName} className="space-y-6">
                    <div className="flex items-center justify-between border-b border-red-500/25 pb-2.5 flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-red-400" />
                        <h3 className="font-serif text-xl font-bold text-red-200">
                          {colName}
                        </h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-red-500/10 text-red-300 border border-red-500/25">
                          {booksInCol.length} {booksInCol.length === 1 ? "Book" : "Books"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                        English translations grouped by volume
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {booksInCol.map(renderBookCard)}
                    </div>

                    {/* Grouped chapter directory for each book in collection */}
                    {booksInCol.map((book) => {
                      const chapterGroups = book.worldMythSource?.chapterGroups || [];
                      if (chapterGroups.length === 0) return null;
                      const groupOrder: string[] = [];
                      const grouped = new Map<string, typeof chapterGroups>();
                      for (const ch of chapterGroups) {
                        const g = ch.group || book.collection || "Chapters";
                        if (!grouped.has(g)) {
                          grouped.set(g, []);
                          groupOrder.push(g);
                        }
                        grouped.get(g)!.push(ch);
                      }
                      const groupLabel = book.worldMythSource?.chapterGroupLabel || "Volume";
                      return (
                        <div key={`${book.key}-chapters`} className="bg-[#12131a] border border-red-500/20 rounded-2xl p-4 sm:p-5 space-y-6 shadow-xl">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
                            <h4 className="font-serif text-base font-bold text-white">
                              {book.title} — Chapters by {groupLabel}
                            </h4>
                            <span className="text-[11px] font-mono text-red-300">
                              {chapterGroups.length} {chapterGroups.length === 1 ? "Chapter" : "Chapters"}
                            </span>
                          </div>
                          {groupOrder.map((groupName) => {
                            const items = grouped.get(groupName) || [];
                            return (
                              <div key={groupName} className="space-y-3">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-red-400/80" />
                                  <h5 className="font-serif text-sm font-bold text-red-200 tracking-wide">
                                    {groupName}
                                  </h5>
                                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-red-500/10 text-red-300 border border-red-500/25">
                                    {items.length}
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                  {items.map((ch) => (
                                    <button
                                      key={ch.number}
                                      type="button"
                                      id={`world-myth-ch-btn-${book.slug || book.key}-${ch.number}`}
                                      onClick={() => handleSelectBookAction(book, String(ch.number))}
                                      className="text-left px-3 py-2.5 rounded-xl bg-white/[0.02] hover:bg-red-500/15 border border-white/5 hover:border-red-500/40 transition-all flex items-start gap-2.5 cursor-pointer group/ch"
                                    >
                                      <span className="text-[10px] font-mono font-bold text-red-300 bg-red-500/10 border border-red-500/25 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                                        {ch.number}
                                      </span>
                                      <span className="text-xs font-serif text-slate-200 group-hover/ch:text-white leading-snug">
                                        {ch.title}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        }

        if (selectedReligion === "taoism") {
          if (taoismLoading && taoismBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-emerald-500/20 rounded-2xl space-y-3">
                <Loader2 className="w-8 h-8 text-emerald-400 animate-spin mx-auto" />
                <p className="text-sm font-mono text-slate-400">Loading Taoism collections from Firestore...</p>
              </div>
            );
          }

          if (filteredBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-2xl space-y-2">
                <Search className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <h3 className="font-serif text-lg text-slate-200">No Taoism books found</h3>
                <p className="text-sm text-slate-400 max-w-sm mx-auto">
                  Try clearing your search or selecting another collection.
                </p>
              </div>
            );
          }

          const collectionsToShow = TAOISM_COLLECTIONS.filter(
            (colName) => filteredBooks.some((b) => b.collection === colName)
          );

          return (
            <div className="space-y-10">
              {collectionsToShow.map((colName) => {
                const booksInCol = filteredBooks
                  .filter((b) => b.collection === colName)
                  .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
                return (
                  <div key={colName} className="space-y-6">
                    <div className="flex items-center justify-between border-b border-emerald-500/25 pb-2.5 flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                        <h3 className="font-serif text-xl font-bold text-emerald-200">
                          {colName}
                        </h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                          {booksInCol.length} {booksInCol.length === 1 ? "Book" : "Books"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                        English translations grouped by part
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {booksInCol.map(renderBookCard)}
                    </div>

                    {/* Grouped chapter directory for each book in collection */}
                    {booksInCol.map((book) => {
                      const chapterGroups = book.taoismSource?.chapterGroups || [];
                      if (chapterGroups.length === 0) return null;
                      const groupOrder: string[] = [];
                      const grouped = new Map<string, typeof chapterGroups>();
                      for (const ch of chapterGroups) {
                        const g = ch.group || book.collection || "Chapters";
                        if (!grouped.has(g)) {
                          grouped.set(g, []);
                          groupOrder.push(g);
                        }
                        grouped.get(g)!.push(ch);
                      }
                      const groupLabel = book.taoismSource?.chapterGroupLabel || "Part";
                      return (
                        <div key={`${book.key}-chapters`} className="bg-[#12131a] border border-emerald-500/20 rounded-2xl p-4 sm:p-5 space-y-6 shadow-xl">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
                            <h4 className="font-serif text-base font-bold text-white">
                              {book.title} — Chapters by {groupLabel}
                            </h4>
                            <span className="text-[11px] font-mono text-emerald-300">
                              {chapterGroups.length} {chapterGroups.length === 1 ? "Chapter" : "Chapters"}
                            </span>
                          </div>
                          {groupOrder.map((groupName) => {
                            const items = grouped.get(groupName) || [];
                            return (
                              <div key={groupName} className="space-y-3">
                                <div className="flex items-center gap-2">
                                  <span className="w-2 h-2 rounded-full bg-emerald-400/80" />
                                  <h5 className="font-serif text-sm font-bold text-emerald-200 tracking-wide">
                                    {groupName}
                                  </h5>
                                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-300 border border-emerald-500/25">
                                    {items.length}
                                  </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                  {items.map((ch) => (
                                    <button
                                      key={ch.number}
                                      type="button"
                                      id={`taoism-ch-btn-${book.slug || book.key}-${ch.number}`}
                                      onClick={() => handleSelectBookAction(book, String(ch.number))}
                                      className="text-left px-3 py-2.5 rounded-xl bg-white/[0.02] hover:bg-emerald-500/15 border border-white/5 hover:border-emerald-500/40 transition-all flex items-start gap-2.5 cursor-pointer group/ch"
                                    >
                                      <span className="text-[10px] font-mono font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                                        {ch.number}
                                      </span>
                                      <span className="text-xs font-serif text-slate-200 group-hover/ch:text-white leading-snug">
                                        {ch.title}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        }

        if (selectedReligion === "egyptian_mythology") {
          if (egyptianLoading && egyptianMythologyBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-amber-500/20 rounded-2xl space-y-3">
                <Loader2 className="w-8 h-8 text-amber-400 animate-spin mx-auto" />
                <p className="text-sm font-mono text-slate-400">Loading Egyptian Mythology collections from Firestore...</p>
              </div>
            );
          }

          if (filteredBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-2xl space-y-2">
                <Search className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <h3 className="font-serif text-lg text-slate-200">No Egyptian Mythology books found</h3>
                <p className="text-sm text-slate-400 max-w-sm mx-auto">
                  Try clearing your search or selecting another collection.
                </p>
              </div>
            );
          }

          const collectionsToShow = EGYPTIAN_MYTHOLOGY_COLLECTIONS.filter(
            (colName) => filteredBooks.some((b) => b.collection === colName)
          );

          return (
            <div className="space-y-10">
              {collectionsToShow.map((colName) => {
                const booksInCol = filteredBooks
                  .filter((b) => b.collection === colName)
                  .sort((a, b) => (Number(a.order) || 999) - (Number(b.order) || 999));
                return (
                  <div key={colName} className="space-y-6">
                    <div className="flex items-center justify-between border-b border-amber-500/25 pb-2.5 flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                        <h3 className="font-serif text-xl font-bold text-amber-200">
                          {colName}
                        </h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/25">
                          {booksInCol.length} {booksInCol.length === 1 ? "Book" : "Books"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                        English translations read one chapter at a time
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {booksInCol.map(renderBookCard)}
                    </div>

                    {/* Chapter directory showing each chapter title and translator */}
                    {booksInCol.map((book) => {
                      const chapters = book.egyptianSource?.chapters || [];
                      if (chapters.length === 0) return null;
                      return (
                        <div key={`${book.key}-chapters`} className="bg-[#12131a] border border-amber-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
                            <h4 className="font-serif text-base font-bold text-white">
                              {book.title} — Chapters
                            </h4>
                            <span className="text-[11px] font-mono text-amber-300">
                              {chapters.length} {chapters.length === 1 ? "Chapter" : "Chapters"}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {chapters.map((ch) => (
                              <button
                                key={ch.number}
                                type="button"
                                id={`egyptian-ch-btn-${book.slug || book.key}-${ch.number}`}
                                onClick={() => handleSelectBookAction(book, String(ch.number))}
                                className="text-left px-3 py-2.5 rounded-xl bg-white/[0.02] hover:bg-amber-500/15 border border-white/5 hover:border-amber-500/40 transition-all flex items-start gap-2.5 cursor-pointer group/ch"
                              >
                                <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-500/10 border border-amber-500/25 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                                  {ch.number}
                                </span>
                                <span className="min-w-0 flex-1 flex flex-col gap-0.5">
                                  <span className="text-xs font-serif text-slate-200 group-hover/ch:text-white leading-snug">
                                    {ch.title}
                                  </span>
                                  {ch.translator && (
                                    <span className="text-[10px] font-mono text-amber-300/80 leading-tight">
                                      {ch.translator}
                                    </span>
                                  )}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        }

        if (selectedReligion === "zoroastrianism") {
          if (zoroastrianLoading && zoroastrianBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-orange-500/20 rounded-2xl space-y-3">
                <Loader2 className="w-8 h-8 text-orange-400 animate-spin mx-auto" />
                <p className="text-sm font-mono text-slate-400">Loading Zoroastrianism collections from Firestore...</p>
              </div>
            );
          }

          if (filteredBooks.length === 0) {
            return (
              <div className="py-16 text-center bg-white/[0.01] border border-dashed border-white/10 rounded-2xl space-y-2">
                <Search className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                <h3 className="font-serif text-lg text-slate-200">No Zoroastrianism books found</h3>
                <p className="text-sm text-slate-400 max-w-sm mx-auto">
                  Try clearing your search or selecting another collection.
                </p>
              </div>
            );
          }

          const collectionsToShow = ZOROASTRIANISM_COLLECTIONS.filter(
            (colName) => filteredBooks.some((b) => b.collection === colName)
          );

          return (
            <div className="space-y-10">
              {collectionsToShow.map((colName) => {
                const booksInCol = filteredBooks
                  .filter((b) => b.collection === colName)
                  .sort((a, b) => (typeof a.order === "number" ? a.order : 999) - (typeof b.order === "number" ? b.order : 999));
                return (
                  <div key={colName} className="space-y-6">
                    <div className="flex items-center justify-between border-b border-orange-500/25 pb-2.5 flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-orange-400" />
                        <h3 className="font-serif text-xl font-bold text-orange-200">
                          {colName}
                        </h3>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-300 border border-orange-500/25">
                          {booksInCol.length} {booksInCol.length === 1 ? "Book" : "Books"}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 font-mono hidden sm:inline">
                        English translations read one chapter at a time
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {booksInCol.map(renderBookCard)}
                    </div>

                    {/* Chapter directory for each book in collection */}
                    {booksInCol.map((book) => {
                      const rawIntro = book.zoroastrianSource?.introduction?.trim() || "";
                      const introBy = book.zoroastrianSource?.introduction_by?.trim() || "";
                      const introParagraphs = rawIntro ? rawIntro.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) : [];
                      const introSection = introParagraphs.length > 0 ? (
                        <details className="rounded-xl border border-orange-500/25 bg-orange-500/[0.03] overflow-hidden group/zintro">
                          <summary className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer select-none hover:bg-orange-500/[0.06] transition-colors list-none [&::-webkit-details-marker]:hidden">
                            <span className="flex items-center gap-2 min-w-0">
                              <BookOpen className="w-4 h-4 text-orange-400 shrink-0" />
                              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-orange-200">
                                Introduction
                              </span>
                              {introBy && (
                                <span className="text-[11px] font-serif italic text-slate-400 truncate">
                                  by {introBy}
                                </span>
                              )}
                            </span>
                            <ChevronDown className="w-4 h-4 text-orange-300 shrink-0 transition-transform group-open/zintro:rotate-180" />
                          </summary>
                          <div className="px-4 py-4 border-t border-orange-500/15 bg-black/20 space-y-3 text-sm text-slate-200 font-serif leading-relaxed">
                            {introParagraphs.map((para, idx) => (
                              <p key={idx} className="whitespace-pre-line">
                                {para}
                              </p>
                            ))}
                            {introBy && (
                              <p className="pt-2 border-t border-white/5 text-xs font-mono text-orange-300/90">
                                — Introduction by {introBy}
                              </p>
                            )}
                          </div>
                        </details>
                      ) : null;

                      const chapterGroups = book.zoroastrianSource?.chapterGroups || [];
                      if (chapterGroups.length > 0) {
                        const groupOrder: string[] = [];
                        const grouped = new Map<string, typeof chapterGroups>();
                        for (const ch of chapterGroups) {
                          const g = ch.group || book.collection || "Chapters";
                          if (!grouped.has(g)) {
                            grouped.set(g, []);
                            groupOrder.push(g);
                          }
                          grouped.get(g)!.push(ch);
                        }
                        const groupLabel = book.zoroastrianSource?.chapterGroupLabel || "Part";
                        return (
                          <div key={`${book.key}-chapters`} className="bg-[#12131a] border border-orange-500/20 rounded-2xl p-4 sm:p-5 space-y-6 shadow-xl">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
                              <h4 className="font-serif text-base font-bold text-white">
                                {book.title} — Chapters by {groupLabel}
                              </h4>
                              <span className="text-[11px] font-mono text-orange-300">
                                {chapterGroups.length} {chapterGroups.length === 1 ? "Chapter" : "Chapters"}
                              </span>
                            </div>
                            {introSection}
                            {groupOrder.map((groupName) => {
                              const items = grouped.get(groupName) || [];
                              return (
                                <div key={groupName} className="space-y-3">
                                  <div className="flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-orange-400/80" />
                                    <h5 className="font-serif text-sm font-bold text-orange-200 tracking-wide">
                                      {groupName}
                                    </h5>
                                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-orange-500/10 text-orange-300 border border-orange-500/25">
                                      {items.length}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                    {items.map((ch) => (
                                      <button
                                        key={ch.number}
                                        type="button"
                                        id={`zoroastrian-ch-btn-${book.slug || book.key}-${ch.number}`}
                                        onClick={() => handleSelectBookAction(book, String(ch.number))}
                                        className="text-left px-3 py-2.5 rounded-xl bg-white/[0.02] hover:bg-orange-500/15 border border-white/5 hover:border-orange-500/40 transition-all flex items-start gap-2.5 cursor-pointer group/ch"
                                      >
                                        <span className="text-[10px] font-mono font-bold text-orange-300 bg-orange-500/10 border border-orange-500/25 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                                          {ch.number}
                                        </span>
                                        <span className="text-xs font-serif text-slate-200 group-hover/ch:text-white leading-snug">
                                          {ch.title}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        );
                      }

                      const chapters = book.zoroastrianSource?.chapters || [];
                      if (chapters.length === 0) return null;
                      return (
                        <div key={`${book.key}-chapters`} className="bg-[#12131a] border border-orange-500/20 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xl">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
                            <h4 className="font-serif text-base font-bold text-white">
                              {book.title} — Chapters
                            </h4>
                            <span className="text-[11px] font-mono text-orange-300">
                              {chapters.length} {chapters.length === 1 ? "Chapter" : "Chapters"}
                            </span>
                          </div>
                          {introSection}
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {chapters.map((ch) => (
                              <button
                                key={ch.number}
                                type="button"
                                id={`zoroastrian-ch-btn-${book.slug || book.key}-${ch.number}`}
                                onClick={() => handleSelectBookAction(book, String(ch.number))}
                                className="text-left px-3 py-2.5 rounded-xl bg-white/[0.02] hover:bg-orange-500/15 border border-white/5 hover:border-orange-500/40 transition-all flex items-start gap-2.5 cursor-pointer group/ch"
                              >
                                <span className="text-[10px] font-mono font-bold text-orange-300 bg-orange-500/10 border border-orange-500/25 px-1.5 py-0.5 rounded shrink-0 mt-0.5">
                                  {ch.number}
                                </span>
                                <span className="text-xs font-serif text-slate-200 group-hover/ch:text-white leading-snug">
                                  {ch.title}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        }

        if (selectedReligion === "all") {
          const preJainReligions = new Set(["hinduism", "islam", "christianity", "judaism", "buddhism"]);
          const preJainBooks = filteredBooks.filter(b => preJainReligions.has(b.religion));
          const postJainBooks = filteredBooks.filter(b => b.religion !== "jainism" && !preJainReligions.has(b.religion));

          const seenJainKeys = new Set<string>();
          const jainBooks = filteredBooks.filter(b => {
            if (b.religion !== "jainism") return false;
            if (seenJainKeys.has(b.key)) return false;
            seenJainKeys.add(b.key);
            return true;
          });

          const jainGroupMap = new Map<string, ScriptureBook[]>();
          for (const grp of JAINISM_GROUPS) {
            jainGroupMap.set(grp, []);
          }
          for (const jb of jainBooks) {
            if (jb.group && jainGroupMap.has(jb.group)) {
              jainGroupMap.get(jb.group)!.push(jb);
            }
          }
          const sortedJainGroups = Array.from(jainGroupMap.entries())
            .filter(([, list]) => list.length > 0)
            .sort((a, b) => (JAIN_GROUP_ORDER[a[0]] ?? 99) - (JAIN_GROUP_ORDER[b[0]] ?? 99))
            .map(([grpName, list]) => [
              grpName,
              [...list].sort((x, y) => {
                const oX = typeof x.order === "number" ? x.order : 999;
                const oY = typeof y.order === "number" ? y.order : 999;
                return oX !== oY ? oX - oY : x.title.localeCompare(y.title);
              })
            ] as [string, ScriptureBook[]]);

          const JAIN_ALL_CANONS_GROUP_DOT: Record<string, string> = {
            "Svetambara Agamas": "bg-amber-400",
            "Jain Narrative and Poetry": "bg-rose-400",
            "Jain Philosophy": "bg-indigo-400",
            "Pan-Jain Texts": "bg-emerald-400",
            "Digambara Later Works": "bg-sky-400",
            "About Jainism": "bg-teal-400",
            "Jain Inscriptions": "bg-purple-400"
          };

          return (
            <div className="space-y-12">
              {preJainBooks.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {preJainBooks.map(renderBookCard)}
                </div>
              )}

              {sortedJainGroups.length > 0 && (
                <section id="all-canons-jainism-section" className="space-y-8 pt-2">
                  <div className="flex items-center justify-between gap-3 border-b border-amber-500/30 pb-3 flex-wrap">
                    <div className="flex items-center gap-3">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                      <h2 className="font-serif text-2xl font-bold text-amber-300 tracking-wide">
                        Jainism
                      </h2>
                      <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        {jainBooks.length} {jainBooks.length === 1 ? "Book" : "Books"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-8">
                    {sortedJainGroups.map(([groupName, booksInGroup]) => (
                      <div key={groupName} className="space-y-4">
                        <div className="flex items-center gap-2.5 border-b border-white/10 pb-2.5">
                          <span className={`w-2 h-2 rounded-full ${JAIN_ALL_CANONS_GROUP_DOT[groupName] || "bg-amber-400"}`} />
                          <h3 className="font-serif text-lg font-bold text-amber-100">
                            {groupName}
                          </h3>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-slate-300 border border-white/10">
                            {booksInGroup.length} {booksInGroup.length === 1 ? "Book" : "Books"}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          {booksInGroup.map(renderBookCard)}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {postJainBooks.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {postJainBooks.map(renderBookCard)}
                </div>
              )}
            </div>
          );
        }

        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredBooks.map(renderBookCard)}
          </div>
        );
      })()}

      {/* BOOK LIGHTBOX MODAL */}
      {lightboxBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="bg-[#0c0c10] border border-amber-500/30 max-w-2xl w-full rounded-2xl overflow-hidden relative shadow-2xl flex flex-col max-h-[90vh]">
            
            {/* Full-width image header */}
            <div className="relative h-80 sm:h-96 w-full shrink-0">
              <img
                src={resolveBookImage(lightboxBook).url}
                alt={lightboxBook.title}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src = "https://images.unsplash.com/photo-1506784983877-45594efa4cbe?auto=format&fit=crop&w=600&q=80";
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0c0c10] via-[#0c0c10]/30 to-transparent"></div>
              
              {/* Close Button */}
              <button
                onClick={() => setLightboxBook(null)}
                className="absolute top-4 right-4 bg-black/80 hover:bg-black text-slate-300 hover:text-white p-2 rounded-full border border-white/10 transition-colors cursor-pointer"
              >
                <span className="text-lg font-bold block px-2 leading-none">&times;</span>
              </button>
            </div>

            {/* Core Info & Scholarly Caption */}
            <div className="p-6 sm:p-8 space-y-4 overflow-y-auto">
              <div>
                <span className="text-[10px] uppercase tracking-wider font-mono bg-amber-500/10 text-amber-400 border border-amber-500/20 px-2.5 py-0.5 rounded-full font-bold inline-flex items-center gap-1.5">
                  <ReligiousIcon bookKey={lightboxBook.key} religion={lightboxBook.religion} className="w-3.5 h-3.5" />
                  <span>{RELIGION_LABELS[lightboxBook.religion]}</span>
                </span>
                <h3 className="text-2xl sm:text-3xl font-serif font-bold text-white mt-2 flex items-center gap-2.5">
                  <ReligiousIcon bookKey={lightboxBook.key} religion={lightboxBook.religion} className="w-7 h-7 shrink-0" />
                  <span>{lightboxBook.title}</span>
                </h3>
                {lightboxBook.originalTitle && (
                  <p className={`text-base mt-0.5 italic ${
                    /[\u0900-\u097F]/.test(lightboxBook.originalTitle) ? "font-hindi text-amber-200/80 leading-relaxed py-0.5" : "font-serif text-amber-200/60"
                  }`}>
                    {lightboxBook.originalTitle}
                  </p>
                )}
              </div>

              {/* Visual Symbolism Explanation */}
              <div className="bg-white/[0.02] border border-white/5 rounded-xl p-4 space-y-1.5">
                <span className="text-[10px] font-mono uppercase text-amber-500 font-bold tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Interactive Artwork Symbolism
                </span>
                <p className="text-xs sm:text-sm font-serif italic text-slate-200 leading-relaxed">
                  &ldquo;{resolveBookImage(lightboxBook).caption}&rdquo;
                </p>
              </div>

              {/* Scholarly summary */}
              <p className="text-xs sm:text-sm font-serif text-slate-300 leading-relaxed">
                {lightboxBook.description}
              </p>

              {/* Begin Reading shortcut button */}
              <div className="pt-2 flex flex-wrap justify-end gap-3.5">
                {/* Dynamic Lightbox Bookmark button */}
                <button
                  onClick={() => {
                    onToggleFavorite?.(lightboxBook);
                  }}
                  className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-md transition-transform active:scale-95 flex items-center gap-1.5 cursor-pointer border ${
                    favorites && favorites.some((f) => f.itemKey === lightboxBook.key)
                      ? "bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border-amber-500/30"
                      : "bg-white/5 hover:bg-white/10 text-slate-300 border-white/10"
                  }`}
                  title={favorites && favorites.some((f) => f.itemKey === lightboxBook.key) ? "Remove Bookmark" : "Add Bookmark"}
                >
                  <Star className={`w-4 h-4 ${favorites && favorites.some((f) => f.itemKey === lightboxBook.key) ? "fill-amber-400 text-amber-400" : "text-slate-400"}`} />
                  <span>{favorites && favorites.some((f) => f.itemKey === lightboxBook.key) ? "Bookmarked" : "Bookmark"}</span>
                </button>

                <button
                  onClick={() => {
                    handleSelectBookAction(lightboxBook, undefined, true);
                    setLightboxBook(null);
                  }}
                  className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/25 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-md transition-transform active:scale-95 flex items-center gap-1.5 cursor-pointer"
                >
                  <Headphones className="w-4 h-4 text-emerald-400" />
                  <span>Audio Mode</span>
                </button>
                <button
                  onClick={() => {
                    handleSelectBookAction(lightboxBook);
                    setLightboxBook(null);
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-black px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-lg transition-transform active:scale-95 flex items-center gap-1.5 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>Begin Reading Canon Text</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

