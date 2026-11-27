const fs = require('fs');

let content = fs.readFileSync('src/firebase.ts', 'utf8');

// 1. Export fetchMasterCanons alias
if (!content.includes('export const fetchMasterCanons = fetchMasterCanonsAndRoute;')) {
  content = content.replace(
    'export async function fetchMasterCanonsAndRoute(): Promise<CanonsControllerResult> {',
    'export const fetchMasterCanons = fetchMasterCanonsAndRoute;\nexport async function fetchMasterCanonsAndRoute(): Promise<CanonsControllerResult> {'
  );
}

// 2. Cache invalidation in fetchMasterCanonsAndRoute
const oldSessCheck = `      const hasNewSubs = parsed?.allCanons?.some((c: any) => c.key === "dharmashastras" || c.key === "six_darshans");
      if (hasNewSubs && parsed.allCanons.length > 0) {`;

const newSessCheck = `      const hasNewSubs = parsed?.allCanons?.some((c: any) => c.key === "dharmashastras" || c.key === "six_darshans");
      const hasJudaismAndPrayers = parsed?.allCanons?.some((c: any) => c.key === "judaism_tanakh" || c.religion === "judaism") &&
                                   parsed?.allCanons?.some((c: any) => c.religion === "prayers");
      if (hasNewSubs && hasJudaismAndPrayers && parsed.allCanons.length > 0) {`;

if (content.includes(oldSessCheck)) {
  content = content.replace(oldSessCheck, newSessCheck);
}

// 3. Add Judaism & Prayers to _fetchMasterCanonsAndRouteUncached
const targetBeforeAllCanons = '  const allCanons = Array.from(allCanonsMap.values());';
const judaismMasterCode = `  // Ensure Tanakh, Mishnah, and Talmud Bavli exist in Master Registry for Judaism
  if (!allCanonsMap.has("Tanakh") && !allCanonsMap.has("judaism_tanakh")) {
    processDoc("Tanakh", {
      title: "Tanakh (תנ״ך)",
      book_title: "Tanakh (תנ״ך)",
      religion: "judaism",
      hierarchy_type: "chapters",
      key: "judaism_tanakh",
      description: "The complete Hebrew Bible (Torah, Nevi'im, Ketuvim) comprising 39 sacred books.",
      language: "Hebrew",
      chapterCount: 39,
      branches: [
        "Genesis", "Exodus", "Leviticus", "Numbers", "Deuteronomy",
        "Joshua", "Judges", "1 Samuel", "2 Samuel", "1 Kings", "2 Kings",
        "Isaiah", "Jeremiah", "Ezekiel", "Hosea", "Joel", "Amos", "Obadiah", "Jonah",
        "Micah", "Nahum", "Habakkuk", "Zephaniah", "Haggai", "Zechariah", "Malachi",
        "Psalms", "Proverbs", "Job", "Song of Songs", "Ruth", "Lamentations",
        "Ecclesiastes", "Esther", "Daniel", "Ezra", "Nehemiah", "1 Chronicles", "2 Chronicles"
      ]
    }, "Holy Scripture Books/Judaism/Tanakh", "Judaism");
  }

  if (!allCanonsMap.has("Mishnah") && !allCanonsMap.has("judaism_mishnah")) {
    processDoc("Mishnah", {
      title: "Mishnah (משने)",
      book_title: "Mishnah (משנה)",
      religion: "judaism",
      hierarchy_type: "chapters",
      key: "judaism_mishnah",
      description: "The foundational Rabbinic oral law across the Six Orders (Zeraim, Moed, Nashim, Nezikin, Kodashim, Tahorot) comprising 63 tractates.",
      language: "Hebrew",
      chapterCount: 63,
      branches: [
        "Berakhot", "Peah", "Demai", "Kilayim", "Sheviit", "Terumot", "Maasrot", "Maaser Sheni", "Challah", "Orlah", "Bikkurim",
        "Shabbat", "Eruvin", "Pesachim", "Shekalim", "Yoma", "Sukkah", "Beitzah", "Rosh Hashanah", "Taanit", "Megillah", "Moed Katan", "Chagigah",
        "Yevamot", "Ketubot", "Nedarim", "Nazir", "Sotah", "Gittin", "Kiddushin",
        "Bava Kamma", "Bava Metzia", "Bava Batra", "Sanhedrin", "Makkot", "Shevuot", "Eduyot", "Avodah Zarah", "Avot", "Horayot",
        "Zevachim", "Menachot", "Chullin", "Bekhorot", "Arakhin", "Temurah", "Keritot", "Meilah", "Tamid", "Middot", "Kinnim",
        "Kelim", "Oholot", "Negaim", "Parah", "Tahorot", "Mikvaot", "Niddah", "Makhshirin", "Zavim", "Tevul Yom", "Yadayim", "Uktzin"
      ]
    }, "Holy Scripture Books/Judaism/Mishnah", "Judaism");
  }

  if (!allCanonsMap.has("Talmud") && !allCanonsMap.has("judaism_talmud")) {
    processDoc("Talmud", {
      title: "Talmud Bavli (תלמוד בבלי)",
      book_title: "Talmud Bavli (תלמוד בבלי)",
      religion: "judaism",
      hierarchy_type: "chapters",
      key: "judaism_talmud",
      description: "The Babylonian Talmud comprising 37 tractates of in-depth Rabbinic analysis and Gemara across the Six Orders.",
      language: "Hebrew / Aramaic",
      chapterCount: 37,
      branches: [
        "Berakhot", "Shabbat", "Eruvin", "Pesachim", "Yoma", "Sukkah", "Beitzah", "Rosh Hashanah", "Taanit", "Megillah", "Moed Katan", "Chagigah",
        "Yevamot", "Ketubot", "Nedarim", "Nazir", "Sotah", "Gittin", "Kiddushin",
        "Bava Kamma", "Bava Metzia", "Bava Batra", "Sanhedrin", "Makkot", "Shevuot", "Avodah Zarah", "Horayot",
        "Zevachim", "Menachot", "Chullin", "Bekhorot", "Arakhin", "Temurah", "Keritot", "Meilah", "Tamid", "Niddah"
      ]
    }, "Holy Scripture Books/Judaism/Talmud", "Judaism");
  }

  // Ensure Jewish Liturgy & Interfaith Prayers exist in Master Registry for Prayers & Hymns
  if (!allCanonsMap.has("Jewish Liturgy") && !allCanonsMap.has("prayers_judaism")) {
    processDoc("Jewish Liturgy", {
      title: "Jewish Liturgy & Prayers (תפילות)",
      book_title: "Jewish Liturgy & Prayers (תפילות)",
      religion: "prayers",
      hierarchy_type: "chapters",
      key: "prayers_judaism",
      description: "Traditional Jewish daily and festival prayers across Siddur Ashkenaz, Pesach Haggadah, High Holidays, and classical Piyutim.",
      language: "Hebrew",
      chapterCount: 19,
      branches: [
        "Siddur Ashkenaz - Weekday", "Siddur Ashkenaz - Shabbat", "Pesach Haggadah", "Lekha Dodi",
        "Birkat Hamazon", "Kaddish", "Shema", "Amidah"
      ]
    }, "Holy Scripture Books/Prayers/Judaism", "Prayers");
  }

  if (!allCanonsMap.has("Interfaith Prayers") && !allCanonsMap.has("prayers_interfaith")) {
    processDoc("Interfaith Prayers", {
      title: "Interfaith Prayers, Slokas & Hymns",
      book_title: "Interfaith Prayers, Slokas & Hymns",
      religion: "prayers",
      hierarchy_type: "chapters",
      key: "prayers_interfaith",
      description: "Traditional prayers, sacred mantras, chants, and devotional hymns across the world's religions.",
      language: "Multilingual",
      chapterCount: 7,
      branches: [
        "Gayatri Mantra", "Maha Mrityunjaya Mantra", "Surah Al-Fatiha", "The Lord's Prayer",
        "Metta Sutta (Loving Kindness)", "Mool Mantar", "Navkar Mantra"
      ]
    }, "Holy Scripture Books/Prayers", "Prayers");
  }

`;

if (!content.includes('key: "judaism_tanakh"')) {
  content = content.replace(targetBeforeAllCanons, judaismMasterCode + targetBeforeAllCanons);
}

// 4. Update fetchScriptureFromFirestore header check
const oldFetchScriptureHeader = `export async function fetchScriptureFromFirestore(
  canonOrBookKey: string,
  docIdOrDiv?: string | number,
  chapterOrOptions?: any
): Promise<any | null> {
  // Direct call for EasternOrthodox and OrientalOrthodox`;

const newFetchScriptureHeader = `export async function fetchScriptureFromFirestore(
  canonOrBookKey: string,
  docIdOrDiv?: string | number,
  chapterOrOptions?: any
): Promise<any | null> {
  const options = typeof chapterOrOptions === "object" ? chapterOrOptions : undefined;

  // Direct Hebrew text loader route
  const hs = options?.book?.hebrewSource ?? options?.hebrewSource;
  if (hs?.basePath && hs?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchHebrewChapter(hs.basePath, hs.docId, chapter);
  }

  if (canonOrBookKey.startsWith("judaism_") || canonOrBookKey.startsWith("prayers_judaism_")) {
    const exactDocId = options?.docId || options?.book?.docId || options?.canonicalBook || options?.bookName || options?.book?.title || "";
    let basePath: string[] = ["Holy Scripture Books", "Judaism", "Tanakh"];
    if (canonOrBookKey.startsWith("judaism_mishnah")) {
      basePath = ["Holy Scripture Books", "Judaism", "Mishnah"];
    } else if (canonOrBookKey.startsWith("judaism_talmud")) {
      basePath = ["Holy Scripture Books", "Judaism", "Talmud"];
    } else if (canonOrBookKey.startsWith("prayers_judaism")) {
      basePath = ["Holy Scripture Books", "Prayers", "Judaism"];
    }
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    if (exactDocId) {
      return fetchHebrewChapter(basePath, exactDocId, chapter);
    }
  }

  // Direct call for EasternOrthodox and OrientalOrthodox`;

if (content.includes(oldFetchScriptureHeader)) {
  content = content.replace(oldFetchScriptureHeader, newFetchScriptureHeader);
}

fs.writeFileSync('src/firebase.ts', content, 'utf8');
console.log('Successfully updated src/firebase.ts');
