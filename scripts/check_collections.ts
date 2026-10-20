import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, getDoc } from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function main() {
  console.log("Checking all collections and docs that could match Mahapuranas in Firestore:");

  // Check Holy Scripture Books/Hinduism
  const hinduDoc = await getDoc(doc(db, "Holy Scripture Books", "Hinduism"));
  if (hinduDoc.exists()) {
    console.log("Holy Scripture Books/Hinduism data:", hinduDoc.data());
  }

  // Check subcollections under Holy Scripture Books
  const testPaths = [
    "Holy Scripture Books/Hinduism/Mahapuranas",
    "Holy Scripture Books/Hinduism/Mahapuranas (महापुराणाणि)",
    "Holy Scripture Books/Hinduism/Puranas",
    "Holy Scripture Books/Mahapuranas",
    "Holy Scripture Books/Mahapuranas (महापुराणाणि)",
    "canons",
    "master_canons",
    "registries",
    "registry"
  ];

  for (const p of testPaths) {
    try {
      const snap = await getDocs(collection(db, p));
      console.log(`Path [${p}]: size = ${snap.size}`);
      if (snap.size > 0 && snap.size <= 20) {
        snap.forEach(d => console.log(`   doc: ${d.id}`, d.data()));
      }
    } catch (e: any) {
      console.log(`Path [${p}]: error: ${e.message}`);
    }
  }

  process.exit(0);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
