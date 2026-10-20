import { initializeApp } from 'firebase/app';
import { initializeFirestore, collection, getDocs } from 'firebase/firestore';
import * as fs from 'fs';
import { buildOrthodoxRegistryFromDocs } from './src/data/christianityRegistry';
import { detectScriptAndFont } from './src/utils/scriptDetect';

const config = JSON.parse(fs.readFileSync('firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const db = initializeFirestore(app, { experimentalForceLongPolling: true }, config.firestoreDatabaseId);

async function runVerification() {
  console.log("=== STARTING FIRESTORE VERIFICATION ===");

  // 1. Total counts in EasternOrthodox & OrientalOrthodox
  const eoCol = collection(db, "Holy Scripture Books", "Christianity", "EasternOrthodox");
  const eoSnap = await getDocs(eoCol);
  const eoRawDocs = eoSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  const ooCol = collection(db, "Holy Scripture Books", "Christianity", "OrientalOrthodox");
  const ooSnap = await getDocs(ooCol);
  const ooRawDocs = ooSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  console.log(`EasternOrthodox collection document count: ${eoRawDocs.length}`);
  console.log(`OrientalOrthodox collection document count: ${ooRawDocs.length}`);

  const eoBooks = buildOrthodoxRegistryFromDocs("EasternOrthodox", eoRawDocs);
  const ooBooks = buildOrthodoxRegistryFromDocs("OrientalOrthodox", ooRawDocs);

  let totalEoEditions = 0;
  eoBooks.forEach(b => { totalEoEditions += (b.editions?.length || 1); });
  let totalOoEditions = 0;
  ooBooks.forEach(b => { totalOoEditions += (b.editions?.length || 1); });

  console.log(`EasternOrthodox books grouped: ${eoBooks.length}, total edition entries: ${totalEoEditions}`);
  console.log(`OrientalOrthodox books grouped: ${ooBooks.length}, total edition entries: ${totalOoEditions}`);

  // Check if every raw doc appears in an edition entry
  const eoDocIds = new Set(eoRawDocs.map(d => d.id));
  const appEoDocIds = new Set<string>();
  eoBooks.forEach(b => b.editions?.forEach(e => appEoDocIds.add(e.docId)));

  const missingEo = [...eoDocIds].filter(id => !appEoDocIds.has(id));
  console.log(`Missing EO docIds in app editions: ${missingEo.length}`, missingEo);

  const ooDocIds = new Set(ooRawDocs.map(d => d.id));
  const appOoDocIds = new Set<string>();
  ooBooks.forEach(b => b.editions?.forEach(e => appOoDocIds.add(e.docId)));
  const missingOo = [...ooDocIds].filter(id => !appOoDocIds.has(id));
  console.log(`Missing OO docIds in app editions: ${missingOo.length}`, missingOo);

  // Helper to fetch chapters
  async function getChaptersAndVerses(canon: string, docId: string) {
    const chCol = collection(db, "Holy Scripture Books", "Christianity", canon, docId, "chapters");
    const snap = await getDocs(chCol);
    const sorted = [...snap.docs].sort((a, b) => Number(a.data().chapter ?? a.id) - Number(b.data().chapter ?? b.id));
    
    let totalVerses = 0;
    const chVerses: Record<number, number> = {};
    let areChaptersNumericAscending = true;
    let areVersesAscendingInAllChapters = true;

    let prevChNum = 0;
    for (const d of sorted) {
      const chNum = Number(d.data().chapter ?? d.id);
      if (chNum <= prevChNum) {
        areChaptersNumericAscending = false;
      }
      prevChNum = chNum;

      const rawVerses = Array.isArray(d.data().verses) ? d.data().verses : [];
      chVerses[chNum] = rawVerses.length;
      totalVerses += rawVerses.length;

      let prevVNum = -1;
      for (const v of rawVerses) {
        const vNum = Number(v.verse ?? v.number ?? 0);
        if (vNum <= prevVNum) {
          areVersesAscendingInAllChapters = false;
        }
        prevVNum = vNum;
      }
    }

    return {
      chaptersCount: sorted.length,
      totalVerses,
      chVerses,
      areChaptersNumericAscending,
      areVersesAscendingInAllChapters,
      firstVerse: sorted[0]?.data().verses?.[0]
    };
  }

  // 2. 1 Maccabees (Syriac Peshitta)
  const macc1 = await getChaptersAndVerses("EasternOrthodox", "1 Maccabees (Syriac Peshitta)");
  const macc1Rtl = detectScriptAndFont(macc1.firstVerse?.text || macc1.firstVerse?.translation || "", "Syriac", "Syriac Peshitta");
  console.log(`1 Maccabees (Syriac Peshitta): chapters=${macc1.chaptersCount}, verses=${macc1.totalVerses}, isRtl=${macc1Rtl.isRtl}, fontClass=${macc1Rtl.fontClass}`);

  // 3. 3 Maccabees
  const macc3Swete = await getChaptersAndVerses("EasternOrthodox", "3 Maccabees (English - Swete LXX)");
  const macc3Greek = await getChaptersAndVerses("EasternOrthodox", "3 Maccabees (Greek LXX)");
  console.log(`3 Maccabees (English - Swete LXX): chapters=${macc3Swete.chaptersCount}, verses=${macc3Swete.totalVerses}`);
  console.log(`3 Maccabees (Greek LXX): chapters=${macc3Greek.chaptersCount}, verses=${macc3Greek.totalVerses}`);

  // 4. 4 Maccabees
  const macc4Swete = await getChaptersAndVerses("EasternOrthodox", "4 Maccabees (English - Swete LXX)");
  const macc4Greek = await getChaptersAndVerses("EasternOrthodox", "4 Maccabees (Greek LXX)");
  console.log(`4 Maccabees (English - Swete LXX): chapters=${macc4Swete.chaptersCount}, verses=${macc4Swete.totalVerses}`);
  console.log(`4 Maccabees (Greek LXX): chapters=${macc4Greek.chaptersCount}, verses=${macc4Greek.totalVerses}`);

  const macc4Diffs: Record<number, { swete: number; greek: number }> = {};
  for (let ch = 1; ch <= 18; ch++) {
    const sweteCount = macc4Swete.chVerses[ch] ?? 0;
    const greekCount = macc4Greek.chVerses[ch] ?? 0;
    if (sweteCount !== greekCount) {
      macc4Diffs[ch] = { swete: sweteCount, greek: greekCount };
    }
  }
  console.log("4 Maccabees per-chapter verse differences (Swete vs Greek):", macc4Diffs);

  // 5. Oriental Orthodox books
  const enoch = await getChaptersAndVerses("OrientalOrthodox", "1 Enoch");
  const jubilees = await getChaptersAndVerses("OrientalOrthodox", "Jubilees");
  const meq1 = await getChaptersAndVerses("OrientalOrthodox", "1 Meqabyan");
  const meq2 = await getChaptersAndVerses("OrientalOrthodox", "2 Meqabyan");
  const meq3 = await getChaptersAndVerses("OrientalOrthodox", "3 Meqabyan");

  console.log(`1 Enoch: chapters=${enoch.chaptersCount}, verses=${enoch.totalVerses}`);
  console.log(`Jubilees: chapters=${jubilees.chaptersCount}, verses=${jubilees.totalVerses}`);
  console.log(`1 Meqabyan: chapters=${meq1.chaptersCount}, verses=${meq1.totalVerses}`);
  console.log(`2 Meqabyan: chapters=${meq2.chaptersCount}, verses=${meq2.totalVerses}`);
  console.log(`3 Meqabyan: chapters=${meq3.chaptersCount}, verses=${meq3.totalVerses}`);

  // 6. Check chapter and verse ordering across sample of all books
  console.log("Checking chapter ascending and verse ascending for tested books:");
  const testList = [
    { name: "1 Maccabees", res: macc1 },
    { name: "3 Maccabees Swete", res: macc3Swete },
    { name: "3 Maccabees Greek", res: macc3Greek },
    { name: "4 Maccabees Swete", res: macc4Swete },
    { name: "4 Maccabees Greek", res: macc4Greek },
    { name: "1 Enoch", res: enoch },
    { name: "Jubilees", res: jubilees },
    { name: "1 Meqabyan", res: meq1 },
    { name: "2 Meqabyan", res: meq2 },
    { name: "3 Meqabyan", res: meq3 }
  ];

  for (const t of testList) {
    console.log(`${t.name}: numeric chapters=${t.res.areChaptersNumericAscending}, ascending verses=${t.res.areVersesAscendingInAllChapters}`);
  }

  process.exit(0);
}

runVerification().catch(err => {
  console.error("Verification failed:", err);
  process.exit(1);
});
