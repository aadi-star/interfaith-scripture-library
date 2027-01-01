/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from "firebase/app";
import { 
  initializeAuth,
  browserLocalPersistence,
  indexedDBLocalPersistence,
  browserSessionPersistence,
  inMemoryPersistence,
  getAuth,
  GoogleAuthProvider, 
  signInWithPopup, 
  signInAnonymously,
  signOut, 
  User, 
  onAuthStateChanged 
} from "firebase/auth";
import { 
  getFirestore,
  initializeFirestore, 
  doc, 
  getDoc,
  collection,
  addDoc,
  setDoc,
  getDocs,
  query,
  where,
  deleteDoc,
  serverTimestamp,
  updateDoc,
  orderBy
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";
import { UPANISHADS_108 } from "./data/upanishads";
import { loadHinduDivision, HinduDivision } from "./hinduismLoader";

function toHinduAppShape(hindu: HinduDivision) {
  const verses = hindu.verses.map((v) => ({
    number: v.number != null ? v.number : 1,
    originalText: v.text || "",
    transliteration: v.transliteration || "",
    translation: v.text || "",
    itx: v.transliteration || "",
    section: v.section,
    commentary: v.commentary,
    reference: v.reference || (v.number != null ? `${hindu.chapterNumber}.${v.number}` : undefined),
    verse_number: v.number
  }));

  const traditionInfo = hindu.tradition ? ` (${hindu.tradition})` : "";
  const titleDevaInfo = hindu.titleDeva ? ` / ${hindu.titleDeva}` : "";

  return {
    introSummary: `Loaded ${hindu.title}${titleDevaInfo}${traditionInfo} — Chapter ${hindu.chapterNumber}: ${hindu.chapterTitle} from 'interfaith-108' in Firestore.`,
    verses,
    commentary: `### Scholarly Commentary\n\n**${hindu.title}**${titleDevaInfo}\n\nChapter ${hindu.chapterNumber}: ${hindu.chapterTitle}\n\nRetrieved directly from your custom uploaded repository inside Firestore ('interfaith-108').`,
    interfaithParallels: [
      {
        religion: "Interfaith Insights",
        source: "Academy Ledger",
        similarity: "Matches with verified spiritual insights from world traditions.",
        lesson: "Uphold dharma, moral rectitude, and sacred contemplation."
      }
    ],
    chapters: hindu.chapters,
    chapterNumber: hindu.chapterNumber,
    chapterTitle: hindu.chapterTitle,
    bookTitle: hindu.title,
    titleDeva: hindu.titleDeva,
    tradition: hindu.tradition,
    hasMore: hindu.hasMore,
    lastVerseNumber: hindu.lastVerseNumber,
    bookKey: hindu.bookKey,
    bookId: hindu.bookId,
    docId: hindu.docId
  };
}

// Initialize Firebase App
const app = initializeApp(firebaseConfig);

// Initialize services with experimental long-polling to prevent connection errors inside restricted iframes
let firestoreDb;
try {
  firestoreDb = initializeFirestore(app, {
    experimentalForceLongPolling: true,
  }, firebaseConfig.firestoreDatabaseId);
} catch (e) {
  console.warn("initializeFirestore with settings failed, falling back to standard getFirestore:", e);
  firestoreDb = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}
export const db = firestoreDb; /* CRITICAL */

let authInstance: any;
try {
  // Try to get existing Auth instance if already initialized to avoid "already-initialized" errors
  authInstance = getAuth(app);
} catch (e) {
  try {
    let isIndexedDBSupported = false;
    try {
      if (typeof window !== "undefined" && window.indexedDB) {
        isIndexedDBSupported = true;
      }
    } catch (err) {
      isIndexedDBSupported = false;
    }

    let isLocalStorageSupported = false;
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem("__firebase_test__", "1");
        window.localStorage.removeItem("__firebase_test__");
        isLocalStorageSupported = true;
      }
    } catch (err) {
      isLocalStorageSupported = false;
    }

    let isSessionStorageSupported = false;
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        window.sessionStorage.setItem("__firebase_test__", "1");
        window.sessionStorage.removeItem("__firebase_test__");
        isSessionStorageSupported = true;
      }
    } catch (err) {
      isSessionStorageSupported = false;
    }

    const persistences = [];
    if (isIndexedDBSupported) {
      persistences.push(indexedDBLocalPersistence);
    }
    if (isLocalStorageSupported) {
      persistences.push(browserLocalPersistence);
    }
    if (isSessionStorageSupported) {
      persistences.push(browserSessionPersistence);
    }

    if (persistences.length === 0) {
      persistences.push(inMemoryPersistence);
    }

    authInstance = initializeAuth(app, {
      persistence: persistences
    });
  } catch (errInit) {
    console.warn("Failed to initializeAuth carefully, falling back to simple getAuth:", errInit);
    authInstance = getAuth(app);
  }
}
export const auth = authInstance;

// Authentication Provider
const provider = new GoogleAuthProvider();
provider.setCustomParameters({
  prompt: "select_account"
});

// Authentication Helpers
export async function loginWithGoogle(): Promise<User> {
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (error: any) {
    const isPopupClosed = error?.code === "auth/popup-closed-by-user" || 
                          String(error?.message || "").includes("popup-closed-by-user") ||
                          String(error || "").includes("popup-closed-by-user");
    if (isPopupClosed) {
      console.warn("Google Login Popup closed by user or blocked by iframe environment:", error);
    } else {
      console.error("Google Login Error:", error);
    }
    throw error;
  }
}

export async function loginAnonymously(): Promise<User> {
  try {
    const result = await signInAnonymously(auth);
    return result.user;
  } catch (error) {
    console.error("Anonymous Sign-In Error:", error);
    throw error;
  }
}

export async function logoutUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Logout Error:", error);
    throw error;
  }
}

// Ensure first-connection connection test (from firebase-integration skill)
async function testConnection() {
  try {
    await safeGetDoc(doc(db, "test", "connection"));
  } catch (error) {
    console.warn("Firebase test connection warning:", error);
  }
}
// Commented out automatic call to avoid unsolicited network requests on load inside iframe
// testConnection();

// FIRESTORE OPERATIONS ERROR WRAPPER & QUOTA SAFEGUARDS
enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  };
}

let isFirestoreQuotaExhausted = false;

export function isQuotaExhaustedError(err: any): boolean {
  if (!err) return false;
  const code = String(err?.code || "").toLowerCase();
  const msg = String(err?.message || "").toLowerCase();
  return code.includes("resource-exhausted") || msg.includes("quota exceeded") || msg.includes("resource-exhausted");
}

export function markQuotaExhausted() {
  if (!isFirestoreQuotaExhausted) {
    isFirestoreQuotaExhausted = true;
    console.warn("[Firestore] Daily quota reached (resource-exhausted). Switching to local fallback mode.");
  }
}

export function checkIsQuotaExhausted(): boolean {
  return isFirestoreQuotaExhausted;
}

export async function safeGetDocs(queryOrRef: any): Promise<any> {
  if (isFirestoreQuotaExhausted) {
    return { empty: true, docs: [], size: 0, forEach: () => {} };
  }
  try {
    const snap = await getDocs(queryOrRef);
    return snap;
  } catch (err: any) {
    if (isQuotaExhaustedError(err)) {
      markQuotaExhausted();
      return { empty: true, docs: [], size: 0, forEach: () => {} };
    }
    console.warn("[Firestore] Query error caught safely in safeGetDocs:", err);
    return { empty: true, docs: [], size: 0, forEach: () => {} };
  }
}

export async function safeGetDoc(docRef: any): Promise<any> {
  if (isFirestoreQuotaExhausted) {
    return { exists: () => false, data: () => null };
  }
  try {
    return await getDoc(docRef);
  } catch (err: any) {
    if (isQuotaExhaustedError(err)) {
      markQuotaExhausted();
      return { exists: () => false, data: () => null };
    }
    console.warn("[Firestore] Doc error caught safely in safeGetDoc:", err);
    return { exists: () => false, data: () => null };
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  if (isQuotaExhaustedError(error)) {
    markQuotaExhausted();
    console.warn(`[Firestore Quota Exceeded] Operation '${operationType}' on path '${path}' failed due to daily quota limits. Continuing in local fallback mode.`);
    return;
  }
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
}

// --- DATABASE HANDLERS ---

// 1. Bookmarks/Favorites

export interface FirestoreFavorite {
  id?: string;
  userId: string;
  type: "scripture" | "character";
  itemKey: string;
  portion?: string;
  title: string;
  savedAt: any;
  religion?: string;
}

export async function addFavorite(
  type: "scripture" | "character",
  itemKey: string,
  title: string,
  portion: string = "",
  religion: string = ""
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be logged in to save bookmarks.");
  }

  const path = "favorites";
  try {
    const key = doc(collection(db, path)).id;
    const favData: FirestoreFavorite = {
      userId: user.uid,
      type,
      itemKey,
      title,
      savedAt: serverTimestamp(),
    };
    if (portion) {
      favData.portion = portion;
    }
    if (religion) {
      favData.religion = religion;
    }

    await setDoc(doc(db, path, key), favData);
    return key;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return "";
  }
}

export async function removeFavorite(favId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const path = `favorites/${favId}`;
  try {
    await deleteDoc(doc(db, "favorites", favId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateFavorite(favId: string, newTitle: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const path = `favorites/${favId}`;
  try {
    const docRef = doc(db, "favorites", favId);
    await updateDoc(docRef, {
      title: newTitle
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getFavorites(): Promise<FirestoreFavorite[]> {
  const user = auth.currentUser;
  if (!user) return [];

  const path = "favorites";
  try {
    const q = query(
      collection(db, path),
      where("userId", "==", user.uid)
    );
    const snapshot = await safeGetDocs(q);
    const favorites: FirestoreFavorite[] = [];
    snapshot.forEach((docSnap: any) => {
      favorites.push({
        id: docSnap.id,
        ...docSnap.data()
      } as FirestoreFavorite);
    });
    return favorites;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// 2. Personal Journal/Study Notes

export interface FirestoreNote {
  id?: string;
  userId: string;
  itemKey: string;
  portion?: string;
  title: string;
  content: string;
  createdAt: any;
  updatedAt: any;
}

export async function createNote(
  itemKey: string,
  title: string,
  content: string,
  portion: string = ""
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be logged in to create notes.");
  }

  const path = "notes";
  try {
    const noteId = doc(collection(db, path)).id;
    const noteData: FirestoreNote = {
      userId: user.uid,
      itemKey,
      title,
      content,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if (portion) {
      noteData.portion = portion;
    }

    await setDoc(doc(db, path, noteId), noteData);
    return noteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return "";
  }
}

export async function updateNoteInFirestore(
  noteId: string,
  title: string,
  content: string
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const path = `notes/${noteId}`;
  try {
    const docRef = doc(db, "notes", noteId);
    await updateDoc(docRef, {
      title,
      content,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNoteFromFirestore(noteId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const path = `notes/${noteId}`;
  try {
    await deleteDoc(doc(db, "notes", noteId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getNotesFromFirestore(): Promise<FirestoreNote[]> {
  const user = auth.currentUser;
  if (!user) return [];

  const path = "notes";
  try {
    const q = query(
      collection(db, path),
      where("userId", "==", user.uid)
    );
    const snapshot = await safeGetDocs(q);
    const notesList: FirestoreNote[] = [];
    snapshot.forEach((docSnap) => {
      notesList.push({
        id: docSnap.id,
        ...docSnap.data()
      } as FirestoreNote);
    });
    return notesList;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// 3. Portion/Verse-level Threaded Comments

export interface FirestoreComment {
  id?: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  verseRef: string;
  content: string;
  isPrivate: boolean;
  parentId: string | null;
  createdAt: any;
}

export async function addComment(
  verseRef: string,
  content: string,
  isPrivate: boolean,
  parentId: string | null = null
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be logged in to participate in the discussions.");
  }

  const path = "comments";
  try {
    const commentId = doc(collection(db, path)).id;
    const commentData: FirestoreComment = {
      userId: user.uid,
      userName: user.displayName || user.email || "Anonymous Seeker",
      userPhoto: user.photoURL || undefined,
      verseRef,
      content,
      isPrivate,
      parentId,
      createdAt: serverTimestamp()
    };

    await setDoc(doc(db, path, commentId), commentData);
    return commentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return "";
  }
}

export async function updateCommentInFirestore(
  commentId: string,
  content: string,
  isPrivate: boolean
): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const path = `comments/${commentId}`;
  try {
    const docRef = doc(db, "comments", commentId);
    await updateDoc(docRef, {
      content,
      isPrivate
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommentFromFirestore(commentId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const path = `comments/${commentId}`;
  try {
    await deleteDoc(doc(db, "comments", commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getCommentsForVerse(verseRef: string): Promise<FirestoreComment[]> {
  const user = auth.currentUser;
  const path = "comments";
  
  try {
    // 1. Fetch public comments for this verse
    const publicQ = query(
      collection(db, path),
      where("verseRef", "==", verseRef),
      where("isPrivate", "==", false)
    );
    const publicSnapshot = await safeGetDocs(publicQ);
    const commentsList: FirestoreComment[] = [];
    
    publicSnapshot.forEach((docSnap) => {
      commentsList.push({
        id: docSnap.id,
        ...docSnap.data()
      } as FirestoreComment);
    });

    // 2. Fetch private comments of the current user if logged in
    if (user) {
      const privateQ = query(
        collection(db, path),
        where("verseRef", "==", verseRef),
        where("isPrivate", "==", true),
        where("userId", "==", user.uid)
      );
      const privateSnapshot = await safeGetDocs(privateQ);
      privateSnapshot.forEach((docSnap) => {
        commentsList.push({
          id: docSnap.id,
          ...docSnap.data()
        } as FirestoreComment);
      });
    }

    // Sort by createdAt in memory to avoid dynamic composite query indexing errors
    commentsList.sort((a, b) => {
      const aTime = a.createdAt?.seconds || a.createdAt?.toMillis?.() || (typeof a.createdAt === "string" ? new Date(a.createdAt).getTime() : 0);
      const bTime = b.createdAt?.seconds || b.createdAt?.toMillis?.() || (typeof b.createdAt === "string" ? new Date(b.createdAt).getTime() : 0);
      return aTime - bTime;
    });

    return commentsList;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// 4. Custom thematic folders (Collections) & Collection Verses

export interface FirestoreCollection {
  id?: string;
  userId: string;
  name: string;
  description?: string;
  createdAt: any;
}

export interface FirestoreCollectionVerse {
  id?: string;
  collectionId: string;
  userId: string;
  bookKey: string;
  bookTitle: string;
  religion: string;
  divisionNum: number;
  divisionName: string;
  verseNumber: string | number;
  translation: string;
  originalText?: string;
  savedAt: any;
}

export async function createCollection(name: string, description: string = ""): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be logged in to create custom collections.");
  }

  const path = "collections";
  try {
    const colId = doc(collection(db, path)).id;
    const colData: FirestoreCollection = {
      userId: user.uid,
      name,
      description,
      createdAt: serverTimestamp()
    };
    await setDoc(doc(db, path, colId), colData);
    return colId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return "";
  }
}

export async function deleteCollectionFromFirestore(collectionId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const path = `collections/${collectionId}`;
  try {
    // 1. Delete collection document
    await deleteDoc(doc(db, "collections", collectionId));
    
    // 2. Also delete all items within this collection
    const itemsPath = "collection_verses";
    const q = query(
      collection(db, itemsPath),
      where("collectionId", "==", collectionId)
    );
    const snapshot = await safeGetDocs(q);
    snapshot.forEach(async (docSnap) => {
      await deleteDoc(doc(db, itemsPath, docSnap.id));
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getCollectionsFromFirestore(): Promise<FirestoreCollection[]> {
  const user = auth.currentUser;
  if (!user) return [];

  const path = "collections";
  try {
    const q = query(
      collection(db, path),
      where("userId", "==", user.uid)
    );
    const snapshot = await safeGetDocs(q);
    const list: FirestoreCollection[] = [];
    snapshot.forEach((docSnap) => {
      list.push({
        id: docSnap.id,
        ...docSnap.data()
      } as FirestoreCollection);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

export async function addVerseToCollectionFirestore(
  collectionId: string,
  verse: Omit<FirestoreCollectionVerse, "userId" | "savedAt">
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be logged in to save verses to your collections.");
  }

  const path = "collection_verses";
  try {
    const itemId = doc(collection(db, path)).id;
    const itemData: FirestoreCollectionVerse = {
      ...verse,
      userId: user.uid,
      savedAt: serverTimestamp()
    };
    await setDoc(doc(db, path, itemId), itemData);
    return itemId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return "";
  }
}

export async function removeVerseFromCollectionFirestore(itemId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const path = `collection_verses/${itemId}`;
  try {
    await deleteDoc(doc(db, "collection_verses", itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getCollectionVersesFirestore(): Promise<FirestoreCollectionVerse[]> {
  const user = auth.currentUser;
  if (!user) return [];

  const path = "collection_verses";
  try {
    const q = query(
      collection(db, path),
      where("userId", "==", user.uid)
    );
    const snapshot = await safeGetDocs(q);
    const list: FirestoreCollectionVerse[] = [];
    snapshot.forEach((docSnap) => {
      list.push({
        id: docSnap.id,
        ...docSnap.data()
      } as FirestoreCollectionVerse);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

// 5. Custom Overridden Images
export interface FirestoreUserCustomImage {
  id?: string;
  userId: string;
  itemKey: string;
  type: "scripture" | "character";
  imageUrl: string;
  updatedAt: any;
}

/**
 * Saves or updates a custom overridden image for a scripture book / character.
 * Uses an idempotent, predictable document ID to prevent duplication.
 */
export async function saveUserCustomImage(
  itemKey: string,
  type: "scripture" | "character",
  imageUrl: string,
  skipAuditLog = false
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be logged in to sync custom images with the cloud.");
  }

  const path = "user_custom_images";
  try {
    const docId = `${user.uid}_${itemKey}`;
    const data: FirestoreUserCustomImage = {
      userId: user.uid,
      itemKey,
      type,
      imageUrl,
      updatedAt: serverTimestamp()
    };
    await setDoc(doc(db, path, docId), data);

    if (!skipAuditLog) {
      await createAdminAuditLog(
        "UPDATE_IMAGE",
        `Updated image for ${type} '${itemKey}' to URL: ${imageUrl}`
      );
    }

    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return "";
  }
}

/**
 * Reverts a custom overridden image, deleting it from Firestore.
 */
export async function deleteUserCustomImage(itemKey: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const path = `user_custom_images/${user.uid}_${itemKey}`;
  try {
    await deleteDoc(doc(db, "user_custom_images", `${user.uid}_${itemKey}`));

    await createAdminAuditLog(
      "RESET_IMAGE",
      `Reset custom image for '${itemKey}' back to system default.`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Fetches all custom overridden images (globally configured by the administrator).
 */
export async function getUserCustomImages(): Promise<FirestoreUserCustomImage[]> {
  const path = "user_custom_images";
  try {
    const snapshot = await safeGetDocs(collection(db, path));
    const list: FirestoreUserCustomImage[] = [];
    snapshot.forEach((docSnap) => {
      list.push({
        id: docSnap.id,
        ...docSnap.data()
      } as FirestoreUserCustomImage);
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
    return [];
  }
}

/**
 * Saves the gallery lock setting to Firestore. Only the administrator can perform this action.
 */
export async function saveGalleryLockSetting(isLocked: boolean): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.email !== "adarshshuklagarg@gmail.com") {
    throw new Error("Unauthorized: Only the administrator can modify security settings.");
  }

  const path = "system_settings/gallery";
  try {
    await setDoc(doc(db, "system_settings", "gallery"), {
      isLocked,
      updatedBy: user.uid,
      updatedAt: serverTimestamp()
    });

    // Write administrative audit log
    await createAdminAuditLog(
      "TOGGLE_LOCK",
      `Gallery was ${isLocked ? "LOCKED" : "UNLOCKED"} for general users.`
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Fetches the gallery lock setting from Firestore.
 */
export async function getGalleryLockSetting(): Promise<boolean> {
  const path = "system_settings/gallery";
  try {
    const docSnap = await safeGetDoc(doc(db, "system_settings", "gallery"));
    if (docSnap.exists()) {
      return !!docSnap.data().isLocked;
    }
    return false; // Default is unlocked
  } catch (error) {
    console.warn("Failed to fetch gallery lock setting:", error);
    return false;
  }
}

// 6. Administrative Audit Logs Settings
export interface AdminAuditLog {
  id: string;
  action: string;
  details: string;
  userEmail: string;
  userId: string;
  timestamp: any;
}

/**
 * Creates an administrative audit log entry in Firestore.
 */
export async function createAdminAuditLog(action: string, details: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || user.email !== "adarshshuklagarg@gmail.com") {
    return; // Silent bypass if not admin or not logged in
  }
  const path = "admin_audit_logs";
  try {
    const logId = doc(collection(db, path)).id;
    await setDoc(doc(db, path, logId), {
      action,
      details,
      userEmail: user.email || "",
      userId: user.uid,
      timestamp: serverTimestamp()
    });
  } catch (error) {
    console.error("Failed to write administrative audit log:", error);
  }
}

/**
 * Retrieves administrative audit logs ordered by timestamp descending.
 */
export async function getAdminAuditLogs(): Promise<AdminAuditLog[]> {
  const user = auth.currentUser;
  if (!user || user.email !== "adarshshuklagarg@gmail.com") {
    return [];
  }
  const path = "admin_audit_logs";
  try {
    const q = query(
      collection(db, path),
      orderBy("timestamp", "desc")
    );
    const snapshot = await safeGetDocs(q);
    const logs: AdminAuditLog[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data();
      logs.push({
        id: docSnap.id,
        action: data.action || "",
        details: data.details || "",
        userEmail: data.userEmail || "",
        userId: data.userId || "",
        timestamp: data.timestamp
      });
    });
    return logs;
  } catch (error) {
    console.error("Failed to fetch administrative audit logs:", error);
    return [];
  }
}

/**
 * Migrates all user bookmarks, notes, comments, collections, and custom images
 * from the old database ID to the new active database ID.
 * Since the user is authenticated, the client-side session is fully authorized
 * to read from the old DB and write to the new DB.
 */
export async function migrateDataToNewDatabase(
  sourceDatabaseId: string,
  statusCallback: (status: string) => void
): Promise<number> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be logged in to migrate your study data.");
  }

  const dbIdToUse = sourceDatabaseId.trim() === "(default)" || sourceDatabaseId.trim() === "" 
    ? "" 
    : sourceDatabaseId.trim();

  statusCallback(`🔌 Connecting to the legacy database ID: '${dbIdToUse || "(default)"}'...`);
  // Initialize a separate named app to avoid conflicts with the primary app's Firestore instance
  const sourceAppName = `migration-source-${Date.now()}`;
  const oldApp = initializeApp(firebaseConfig, sourceAppName);
  
  const oldDb = dbIdToUse 
    ? initializeFirestore(oldApp, { experimentalForceLongPolling: true }, dbIdToUse)
    : initializeFirestore(oldApp, { experimentalForceLongPolling: true });
  
  const newDb = db; // points to interfaith-108

  const COLLECTIONS = [
    "favorites",
    "notes",
    "comments",
    "collections",
    "collection_verses",
    "user_custom_images",
    "system_settings"
  ];

  let totalMigrated = 0;

  // 1. Migrate parent 'scriptures' and their subcollection 'verses'
  statusCallback("📂 Scanning parent 'scriptures' collection...");
  try {
    const oldScripturesSnap = await safeGetDocs(collection(oldDb, "scriptures"));
    if (!oldScripturesSnap.empty) {
      statusCallback(`🔄 Found ${oldScripturesSnap.size} books in 'scriptures'. Migrating parent documents and subcollections...`);
      for (const scriptureDoc of oldScripturesSnap.docs) {
        const bookId = scriptureDoc.id;
        const bookData = scriptureDoc.data();
        
        await setDoc(doc(newDb, "scriptures", bookId), bookData);
        totalMigrated++;
        
        // Query subcollection 'verses'
        const oldVersesSnap = await safeGetDocs(collection(oldDb, "scriptures", bookId, "verses"));
        if (!oldVersesSnap.empty) {
          statusCallback(`  🔄 Migrating ${oldVersesSnap.size} verses for book '${bookId}'...`);
          let verseCount = 0;
          for (const verseDoc of oldVersesSnap.docs) {
            await setDoc(doc(newDb, "scriptures", bookId, "verses", verseDoc.id), verseDoc.data());
            verseCount++;
            totalMigrated++;
          }
          statusCallback(`  ✓ Successfully migrated ${verseCount} subcollection verses for '${bookId}'.`);
        }
      }
    } else {
      statusCallback("✓ Parent 'scriptures' collection is empty in legacy database.");
    }
  } catch (err: any) {
    console.error("Error migrating scriptures and verses:", err);
    statusCallback(`⚠️ Error migrating 'scriptures': ${err.message || err}`);
  }

  // 2. Migrate flat 'verses' collection
  statusCallback("📂 Scanning flat 'verses' collection...");
  try {
    const oldVersesSnap = await safeGetDocs(collection(oldDb, "verses"));
    if (!oldVersesSnap.empty) {
      statusCallback(`🔄 Found ${oldVersesSnap.size} flat verses in 'verses'. Migrating...`);
      let verseCount = 0;
      for (const verseDoc of oldVersesSnap.docs) {
        await setDoc(doc(newDb, "verses", verseDoc.id), verseDoc.data());
        verseCount++;
        totalMigrated++;
        if (verseCount % 20 === 0 || verseCount === oldVersesSnap.size) {
          statusCallback(`  ⚡ Progress for 'verses': ${verseCount}/${oldVersesSnap.size} migrated...`);
        }
      }
      statusCallback(`✓ Successfully migrated ${verseCount} flat verses.`);
    } else {
      statusCallback("✓ Flat 'verses' collection is empty in legacy database.");
    }
  } catch (err: any) {
    console.error("Error migrating flat verses:", err);
    statusCallback(`⚠️ Error migrating 'verses': ${err.message || err}`);
  }

  // 3. Migrate standard collections
  for (const colName of COLLECTIONS) {
    statusCallback(`📂 Scanning collection: '${colName}'...`);
    try {
      let oldSnapshot;
      if (["favorites", "notes", "collections", "collection_verses"].includes(colName)) {
        const q = query(collection(oldDb, colName), where("userId", "==", user.uid));
        oldSnapshot = await safeGetDocs(q);
      } else {
        oldSnapshot = await safeGetDocs(collection(oldDb, colName));
      }

      if (oldSnapshot.empty) {
        statusCallback(`✓ Collection '${colName}' is empty.`);
        continue;
      }

      statusCallback(`🔄 Migrating ${oldSnapshot.size} documents in '${colName}'...`);
      let count = 0;
      for (const docSnap of oldSnapshot.docs) {
        const data = docSnap.data();
        await setDoc(doc(newDb, colName, docSnap.id), data);
        count++;
        totalMigrated++;
        
        if (count % 10 === 0 || count === oldSnapshot.size) {
          statusCallback(`⚡ Progress for '${colName}': ${count}/${oldSnapshot.size} migrated...`);
        }
      }
      statusCallback(`✓ Successfully migrated ${count} documents for '${colName}'.`);
    } catch (err: any) {
      console.error(`Error migrating '${colName}':`, err);
      statusCallback(`⚠️ Error migrating '${colName}': ${err.message || err}`);
    }
  }

  statusCallback(`🎉 Migration completed! Successfully moved ${totalMigrated} items to 'interfaith-108'.`);
  return totalMigrated;
}

export async function fetchYajurvedaBranchNames(): Promise<{ shukla: string; krishna: string }> {
  let shukla = "Shukla (White)";
  let krishna = "Krishna (Black)";
  try {
    const shuklaRef = doc(db, "Holy Scripture Books", "Hinduism", "Yajurveda (यजुर्वेदः)", "shukla");
    const shuklaSnap = await safeGetDoc(shuklaRef);
    if (shuklaSnap.exists() && shuklaSnap.data()?.branch_name) {
      shukla = String(shuklaSnap.data().branch_name);
    }

    const krishnaRef = doc(db, "Holy Scripture Books", "Hinduism", "Yajurveda (यजुर्वेदः)", "krishna");
    const krishnaSnap = await safeGetDoc(krishnaRef);
    if (krishnaSnap.exists() && krishnaSnap.data()?.branch_name) {
      krishna = String(krishnaSnap.data().branch_name);
    }
  } catch (e) {
    console.warn("[Firestore] Error fetching Yajurveda branch names:", e);
  }
  return { shukla, krishna };
}

// Global in-memory and session cache to prevent redundant Firestore reads
const inMemoryScriptureCache = new Map<string, any>();

function getCachedScripture(key: string): any | null {
  if (inMemoryScriptureCache.has(key)) {
    return inMemoryScriptureCache.get(key);
  }
  try {
    const sess = sessionStorage.getItem("scripture_cache_" + key);
    if (sess) {
      const parsed = JSON.parse(sess);
      inMemoryScriptureCache.set(key, parsed);
      return parsed;
    }
  } catch (e) {}
  return null;
}

function setCachedScripture(key: string, data: any): void {
  if (!data) return;
  inMemoryScriptureCache.set(key, data);
  try {
    sessionStorage.setItem("scripture_cache_" + key, JSON.stringify(data));
  } catch (e) {}
}

/**
 * Dynamic Firestore Scripture Loader
 * Checks if the user uploaded canonical scriptures (like Bhagavad Gita or Rigveda)
 * into their Firestore database under 'scriptures/{bookKey}/verses' or 'verses'.
 * If found, displays them instead of calling the Gemini generator.
 */
// Session and in-memory cache for Canon books metadata
const canonBooksSessionCache = new Map<string, any[]>();

/**
 * Returns every book document of that canon (metadata only, no chapters) including its doc id,
 * ordered by the numeric "order" field when present (it can be a decimal such as 153.5), otherwise by name.
 * Cached in memory for the session. Does NOT use orderBy in the Firestore query so documents without
 * an "order" field are not dropped.
 */
export async function fetchCanonBooks(canon: string): Promise<any[]> {
  if (canonBooksSessionCache.has(canon)) {
    return canonBooksSessionCache.get(canon)!;
  }
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const stored = window.sessionStorage.getItem(`canon_books_meta_${canon}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        canonBooksSessionCache.set(canon, parsed);
        return parsed;
      }
    }
  } catch (e) {
    // sessionStorage optional
  }

  try {
    const colRef = collection(db, "Holy Scripture Books", "Christianity", canon);
    const snap = await safeGetDocs(colRef);
    if (!snap || snap.empty) {
      return [];
    }

    const books: any[] = snap.docs.map((d: any) => {
      const data = d.data();
      return {
        id: d.id,
        docId: d.id,
        ...data,
        source: data.source || data.sourceNote || ""
      };
    });

    // Sort by numeric 'order' field when present (can be decimal, e.g. 153.5), otherwise by name
    books.sort((a, b) => {
      const aOrderNum = (a.order !== undefined && a.order !== null && !isNaN(Number(a.order))) ? Number(a.order) : null;
      const bOrderNum = (b.order !== undefined && b.order !== null && !isNaN(Number(b.order))) ? Number(b.order) : null;

      if (aOrderNum !== null && bOrderNum !== null) {
        if (aOrderNum !== bOrderNum) {
          return aOrderNum - bOrderNum;
        }
      } else if (aOrderNum !== null && bOrderNum === null) {
        return -1;
      } else if (aOrderNum === null && bOrderNum !== null) {
        return 1;
      }

      const nameA = String(a.name || a.canonicalBook || a.id || "").toLowerCase();
      const nameB = String(b.name || b.canonicalBook || b.id || "").toLowerCase();
      return nameA.localeCompare(nameB);
    });

    canonBooksSessionCache.set(canon, books);
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        window.sessionStorage.setItem(`canon_books_meta_${canon}`, JSON.stringify(books));
      }
    } catch (e) {
      // sessionStorage optional
    }

    return books;
  } catch (err) {
    console.warn(`[Firestore] Failed to fetch canon books for '${canon}':`, err);
    return [];
  }
}

/**
 * Dedicated loader for EasternOrthodox and OrientalOrthodox scriptures.
 * Reads Holy Scripture Books / Christianity / {canon} / {docId} / chapters / {n}.
 * Always uses the exact document id stored in Firestore (never rebuilds from slug).
 * Sorts chapter ids numerically (1, 2, ... 10), sorts verses by Number(verse),
 * and returns notes, isPartial, translationMethod, language, translation, source, and buildId to the caller.
 */
export async function fetchOrthodoxScripture(
  canon: "EasternOrthodox" | "OrientalOrthodox" | string,
  docId: string,
  chapter?: number | string
): Promise<any | null> {
  const cacheKey = `orthodox_${canon}_${docId}_${chapter ?? "all"}`;
  const cached = getCachedScripture(cacheKey);
  if (cached) {
    return cached;
  }

  try {
    // 1. Fetch exact book document using the exact document id stored in Firestore
    const bookRef = doc(db, "Holy Scripture Books", "Christianity", canon, docId);
    let bookSnap = await safeGetDoc(bookRef);
    let bookData: any = bookSnap.exists() ? bookSnap.data() : null;

    if (!bookData) {
      // If docId was passed as title/name, locate exact doc ID from canon books without slug transformation
      const canonBooks = await fetchCanonBooks(canon);
      const matched = canonBooks.find(b => b.id === docId || b.docId === docId || (b.name && b.name.toLowerCase() === docId.toLowerCase()));
      if (matched) {
        docId = matched.id;
        bookData = matched;
      } else {
        return null;
      }
    }

    // 2. Fetch chapters subcollection
    const chColRef = collection(db, "Holy Scripture Books", "Christianity", canon, docId, "chapters");
    const chSnap = await safeGetDocs(chColRef);
    if (!chSnap || chSnap.empty) {
      return null;
    }

    // Sort chapter ids numerically (1, 2, ... 10)
    const sortedChapterDocs = [...chSnap.docs].sort((a, b) => {
      const numA = Number(a.data().chapter ?? a.id);
      const numB = Number(b.data().chapter ?? b.id);
      return numA - numB;
    });

    const isChapterSpecified = chapter !== undefined && chapter !== null && String(chapter).trim() !== "";
    const targetChNum = isChapterSpecified
      ? Number(chapter)
      : Number(sortedChapterDocs[0].data().chapter ?? sortedChapterDocs[0].id);

    const matchedChDoc = isChapterSpecified
      ? (sortedChapterDocs.find(d => Number(d.data().chapter ?? d.id) === targetChNum || d.id === String(chapter)) || sortedChapterDocs[0])
      : sortedChapterDocs[0];

    const chData = matchedChDoc ? matchedChDoc.data() : {};

    // Sort verses by Number(verse)
    const rawVerses = Array.isArray(chData.verses) ? chData.verses : [];
    const sortedVerses = [...rawVerses].sort((a: any, b: any) => {
      const vA = Number(a.verse !== undefined ? a.verse : (a.number !== undefined ? a.number : 0));
      const vB = Number(b.verse !== undefined ? b.verse : (b.number !== undefined ? b.number : 0));
      return vA - vB;
    });

    const formattedVerses = sortedVerses.map((v: any, idx: number) => {
      const vNum = v.verse !== undefined ? v.verse : (v.number !== undefined ? v.number : idx + 1);
      const numVal = Number(vNum);
      return {
        ...v,
        verse: isNaN(numVal) ? vNum : numVal,
        number: String(vNum),
        text: v.text || v.translation || "",
        translation: v.text || v.translation || "",
        originalText: v.originalText || v.original || "",
        transliteration: v.transliteration || "",
        cross_refs: Array.isArray(v.cross_refs) ? v.cross_refs : (v.cross_refs ? [v.cross_refs] : []),
        notes: Array.isArray(v.notes) ? v.notes : (v.notes ? [v.notes] : []),
        has_annotation: Boolean(v.has_annotation || (v.notes && v.notes.length > 0) || (v.cross_refs && v.cross_refs.length > 0))
      };
    });

    const notes = chData.notes ?? bookData.notes ?? bookData.sourceNote ?? bookData.translatorCaveat ?? bookData.mergeNotes ?? "";
    const isPartial = Boolean(chData.isPartial ?? bookData.isPartial ?? false);
    const translationMethod = chData.translationMethod ?? bookData.translationMethod ?? "";
    const language = chData.language ?? bookData.language ?? "";
    const translation = chData.translation ?? bookData.translation ?? "";
    const source = chData.source ?? bookData.source ?? bookData.sourceNote ?? "";
    const buildId = chData.buildId ?? bookData.buildId ?? "";

    const sortedChaptersList = sortedChapterDocs.map(d => {
      const cdData = d.data();
      const cdVerses = Array.isArray(cdData.verses) ? cdData.verses : [];
      const cdSortedVerses = [...cdVerses].sort((a: any, b: any) => {
        const vA = Number(a.verse !== undefined ? a.verse : (a.number !== undefined ? a.number : 0));
        const vB = Number(b.verse !== undefined ? b.verse : (b.number !== undefined ? b.number : 0));
        return vA - vB;
      });
      return {
        id: d.id,
        chapter: Number(cdData.chapter ?? d.id),
        verseCount: cdData.verseCount ?? cdSortedVerses.length,
        notes: cdData.notes || "",
        verses: cdSortedVerses
      };
    });

    const result = {
      docId,
      id: docId,
      name: bookData.name || docId,
      canonicalBook: bookData.canonicalBook || "",
      testament: bookData.testament,
      group: bookData.group,
      order: bookData.order,
      chapterCount: bookData.chapterCount ?? sortedChapterDocs.length,
      canon,
      chapter: targetChNum,
      chapterNumber: targetChNum,
      notes,
      isPartial,
      translationMethod,
      language,
      translation,
      source,
      buildId,
      chapters: sortedChaptersList,
      chapterList: sortedChapterDocs.map(d => Number(d.data().chapter ?? d.id)),
      verses: formattedVerses,
      rawVerses: sortedVerses,
      introSummary: chData.summary || bookData.sourceNote || `Sacred text of ${bookData.name || docId}, Chapter ${targetChNum} (${canon} canon, ${bookData.testament || ""} Testament).`,
      summary: chData.summary || "",
      summary_notes: chData.summary_notes || [],
      commentary: `The Book of ${bookData.name || docId}, Chapter ${targetChNum} from the ${canon} canon (${bookData.group || "Scripture"}).`,
      interfaithParallels: [
        {
          religion: "judaism",
          source: "Tanakh & Psalms",
          similarity: "Monotheistic devotion, moral righteousness, and steadfast adherence to divine guidance.",
          lesson: "Walk in humility and lovingkindness before God."
        },
        {
          religion: "hinduism",
          source: "Bhagavad Gita",
          similarity: "Sacrifice of self-interest, selfless love, and devotion to divine will.",
          lesson: "Unconditional love and truth elevate the human spirit above earthly strife."
        }
      ]
    };

    setCachedScripture(cacheKey, result);
    return result;
  } catch (err) {
    console.warn(`[Firestore] Error fetching Orthodox scripture for ${canon}/${docId}:`, err);
    return null;
  }
}

// Session and in-memory cache for Hebrew books metadata
const hebrewBooksCache = new Map<string, any[]>();

/**
 * Reads collection(db, ...basePath) with safeGetDocs, sorts by Number(order) then name,
 * and caches in a module-level Map and in sessionStorage under `heb_books_v1_${basePath.join("/")}`.
 */
export async function fetchHebrewBooks(basePath: string[]): Promise<any[]> {
  const pathStr = basePath.join("/");
  const cacheKey = `heb_books_v1_${pathStr}`;
  if (hebrewBooksCache.has(cacheKey)) {
    return hebrewBooksCache.get(cacheKey)!;
  }
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const stored = window.sessionStorage.getItem(cacheKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        hebrewBooksCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch (e) {
    // sessionStorage optional
  }

  try {
    const colRef = (collection as any)(db, ...basePath);
    const snap = await safeGetDocs(colRef);
    if (!snap || snap.empty) {
      return [];
    }

    const books: any[] = snap.docs.map((d: any) => ({
      id: d.id,
      docId: d.id,
      ...d.data()
    }));

    // Sort by Number(order), then by name
    books.sort((a, b) => {
      const aOrder = (a.order !== undefined && a.order !== null && !isNaN(Number(a.order))) ? Number(a.order) : null;
      const bOrder = (b.order !== undefined && b.order !== null && !isNaN(Number(b.order))) ? Number(b.order) : null;

      if (aOrder !== null && bOrder !== null) {
        if (aOrder !== bOrder) {
          return aOrder - bOrder;
        }
      } else if (aOrder !== null && bOrder === null) {
        return -1;
      } else if (aOrder === null && bOrder !== null) {
        return 1;
      }

      const nameA = String(a.name || a.book_title || a.title || a.id || "").toLowerCase();
      const nameB = String(b.name || b.book_title || b.title || b.id || "").toLowerCase();
      return nameA.localeCompare(nameB);
    });

    hebrewBooksCache.set(cacheKey, books);
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        window.sessionStorage.setItem(cacheKey, JSON.stringify(books));
      }
    } catch (e) {
      // sessionStorage optional
    }

    return books;
  } catch (err) {
    console.warn(`[Firestore] Failed to fetch Hebrew books for '${pathStr}':`, err);
    return [];
  }
}

/**
 * Dedicated loader for Hebrew-only Jewish scriptures (Tanakh, Mishnah, Talmud, Prayers).
 * Reads the book doc (using the cached list when present) and ONLY the single requested chapter doc:
 * doc(db, ...basePath, docId, "chapters", String(chapter)). If that single get returns nothing, returns null.
 */
export async function fetchHebrewChapter(
  basePath: string[],
  docId: string,
  chapter: number
): Promise<any | null> {
  try {
    const pathStr = basePath.join("/");
    const booksCacheKey = `heb_books_v1_${pathStr}`;
    let bookData: any = null;

    // Use cached list when present
    if (hebrewBooksCache.has(booksCacheKey)) {
      const list = hebrewBooksCache.get(booksCacheKey)!;
      bookData = list.find((b: any) => b.id === docId || b.docId === docId);
    }
    if (!bookData && typeof window !== "undefined" && window.sessionStorage) {
      try {
        const stored = window.sessionStorage.getItem(booksCacheKey);
        if (stored) {
          const list = JSON.parse(stored);
          bookData = list.find((b: any) => b.id === docId || b.docId === docId);
        }
      } catch (e) {
        // sessionStorage optional
      }
    }
    if (!bookData) {
      const bookRef = (doc as any)(db, ...basePath, docId);
      const bookSnap = await safeGetDoc(bookRef);
      if (bookSnap && bookSnap.exists()) {
        bookData = { id: bookSnap.id, docId: bookSnap.id, ...bookSnap.data() };
      } else {
        bookData = { id: docId, docId };
      }
    }

    // Read ONLY the chapter doc doc(db, ...basePath, docId, "chapters", String(chapter))
    const chRef = (doc as any)(db, ...basePath, docId, "chapters", String(chapter));
    const chSnap = await safeGetDoc(chRef);
    if (!chSnap || !chSnap.exists()) {
      return null;
    }
    const chData = chSnap.data() || {};

    const rawVerses = Array.isArray(chData.verses) ? chData.verses : [];
    const sortedVerses = [...rawVerses].sort((a: any, b: any) => {
      const vA = Number(a.verse !== undefined ? a.verse : 0);
      const vB = Number(b.verse !== undefined ? b.verse : 0);
      return vA - vB;
    });

    const formattedVerses = sortedVerses.map((v: any, idx: number) => {
      const vNum = v.verse !== undefined ? v.verse : idx + 1;
      return {
        number: String(vNum),
        text: v.text,
        originalText: v.text,
        translation: v.text,
        transliteration: "",
        cross_refs: [],
        notes: [],
        has_annotation: false,
        html: v.html,
        textNoCantillation: v.textNoCantillation,
        textConsonantal: v.textConsonantal,
        markers: v.markers,
        ketivQere: v.ketivQere,
        editorialVariants: v.editorialVariants
      };
    });

    const targetChNum = Number(chapter);
    const totalChapters = Number(bookData.chapterCount || chData.chapterCount || chapter || 1);
    const chapterList = Array.from({ length: totalChapters }, (_, i) => i + 1);

    const bTitle = bookData.book_title || bookData.name || docId;
    const bTitleHebrew = bookData.hebrew_title || bookData.title_ar || "";
    const chTitle = chData.title !== undefined ? chData.title : (chData.dafLabel || "");
    const chTitleHebrew = chData.titleHebrew !== undefined ? chData.titleHebrew : "";
    const groupVal = bookData.group || chData.group || "";
    const langVal = chData.language || bookData.language || "Hebrew";
    const isArabic = String(langVal).toLowerCase() === "arabic";
    const creditVal = bookData.credit || chData.credit || "";
    const licenseVal = bookData.license || chData.license || "";
    const srcVerVal = bookData.sourceVersion || chData.sourceVersion || "";
    const srcUrlVal = bookData.sourceUrl || chData.sourceUrl || "";

    const notes = chData.notes ?? bookData.notes ?? "";
    const isPartial = Boolean(chData.isPartial ?? bookData.isPartial ?? false);
    const translationMethod = srcVerVal || `Traditional ${langVal} Text`;
    const translation = srcVerVal || `${langVal} Text`;
    const source = srcUrlVal || srcVerVal;
    const buildId = chData.buildId ?? bookData.buildId ?? "";

    const chapters = [
      {
        id: String(chapter),
        chapter: targetChNum,
        verseCount: chData.verseCount ?? formattedVerses.length,
        notes: chData.notes || "",
        verses: sortedVerses
      }
    ];

    return {
      docId,
      id: docId,
      name: bTitle,
      canonicalBook: bookData.traditionalBook || bookData.canonicalBook || bTitle,
      testament: bookData.testament,
      group: groupVal,
      order: bookData.order,
      chapterCount: totalChapters,
      chapter: targetChNum,
      chapterNumber: targetChNum,
      notes,
      isPartial,
      translationMethod,
      language: langVal,
      translation,
      source,
      buildId,
      chapters,
      chapterList,
      verses: formattedVerses,
      rawVerses: sortedVerses,
      introSummary: chData.summary || bookData.description || `Sacred ${langVal} text of ${bTitle}${bTitleHebrew ? ` (${bTitleHebrew})` : ""}, Chapter ${targetChNum}.`,
      summary: chData.summary || "",
      summary_notes: chData.summary_notes || [],
      commentary: `${bTitle}${bTitleHebrew ? ` (${bTitleHebrew})` : ""} — ${chTitle ? `${chTitle} ` : ""}Chapter ${targetChNum}`,
        interfaithParallels: isArabic
  ? [{
      religion: "islam",
      source: "Hadith literature",
      similarity: "Prophetic guidance on faith, worship, ethics and daily conduct, preserved through chains of narrators.",
      lesson: "Sincere intention and consistent good conduct are central to a life of faith."
    }]
  : [{
      religion: "judaism",
      source: "Torah & Tanakh",
      similarity: "Covenantal faithfulness, ethical monotheism, and sacred study of the Divine word.",
      lesson: "Torah study brings wisdom, peace, and righteous action to everyday life."
    }],
      hebrewOnly: true,
      isRtl: String(langVal).toLowerCase() !== "english",
      bookTitle: bTitle,
      bookTitleHebrew: bTitleHebrew,
      chapterTitle: chTitle,
      chapterTitleHebrew: chTitleHebrew,
      credit: creditVal,
      license: licenseVal,
      sourceVersion: srcVerVal,
      sourceUrl: srcUrlVal
    };
  } catch (err) {
    console.warn(`[Firestore] Failed to fetch Hebrew chapter '${chapter}' for '${docId}':`, err);
    return null;
  }
}

// Session and in-memory cache for Pali Canon books metadata
const paliBooksCache = new Map<string, any[]>();

/**
 * Reads collection Holy Scripture Books / Buddhism / Pali Canon with safeGetDocs,
 * sorts by Number(order) ascending then name, and caches in a module-level Map and in sessionStorage.
 */
export async function fetchPaliBooks(): Promise<any[]> {
  const cacheKey = "pali_books_v2";
  if (paliBooksCache.has(cacheKey)) {
    return paliBooksCache.get(cacheKey)!;
  }
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const stored = window.sessionStorage.getItem(cacheKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        paliBooksCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch (e) {
    // sessionStorage optional
  }

  try {
    const colRef = (collection as any)(db, "Holy Scripture Books", "Buddhism", "Pali Canon");
    const snap = await safeGetDocs(colRef);
    if (!snap || snap.empty) {
      return [];
    }

    const books: any[] = snap.docs.map((d: any) => ({
      id: d.id,
      docId: d.id,
      ...d.data()
    }));

    // Sort by Number(order), then by name
    books.sort((a, b) => {
      const aOrder = (a.order !== undefined && a.order !== null && !isNaN(Number(a.order))) ? Number(a.order) : null;
      const bOrder = (b.order !== undefined && b.order !== null && !isNaN(Number(b.order))) ? Number(b.order) : null;

      if (aOrder !== null && bOrder !== null) {
        if (aOrder !== bOrder) {
          return aOrder - bOrder;
        }
      } else if (aOrder !== null && bOrder === null) {
        return -1;
      } else if (aOrder === null && bOrder !== null) {
        return 1;
      }

      const nameA = String(a.name || a.book_title || a.title || a.id || "").toLowerCase();
      const nameB = String(b.name || b.book_title || b.title || b.id || "").toLowerCase();
      return nameA.localeCompare(nameB);
    });

    paliBooksCache.set(cacheKey, books);
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        window.sessionStorage.setItem(cacheKey, JSON.stringify(books));
      }
    } catch (e) {
      // sessionStorage optional
    }

    return books;
  } catch (err) {
    console.warn("[Firestore] Failed to fetch Pali Canon books:", err);
    return [];
  }
}

// Cache for Mahayana Sutras
const mahayanaBooksCache = new Map<string, any[]>();

/**
 * Dedicated loader for Mahayana Buddhist Sutras.
 * Reads collection Holy Scripture Books / Buddhism / Mahayana Sutras,
 * sorts by Number(order) ascending then name, and caches in a module-level Map and in sessionStorage.
 */
export async function fetchMahayanaBooks(): Promise<any[]> {
  const cacheKey = "mahayana_books_v2";
  if (mahayanaBooksCache.has(cacheKey)) {
    return mahayanaBooksCache.get(cacheKey)!;
  }
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const stored = window.sessionStorage.getItem(cacheKey);
      if (stored) {
        const parsed = JSON.parse(stored);
        mahayanaBooksCache.set(cacheKey, parsed);
        return parsed;
      }
    }
  } catch (e) {}

  try {
    const colRef = (collection as any)(db, "Holy Scripture Books", "Buddhism", "Mahayana Sutras");
    const snap = await safeGetDocs(colRef);
    if (!snap || snap.empty) {
      return [];
    }

    const books: any[] = snap.docs.map((d: any) => ({
      id: d.id,
      docId: d.id,
      ...d.data()
    }));

    // Sort by Number(order), then by name
    books.sort((a, b) => {
      const aOrder = (a.order !== undefined && a.order !== null && !isNaN(Number(a.order))) ? Number(a.order) : null;
      const bOrder = (b.order !== undefined && b.order !== null && !isNaN(Number(b.order))) ? Number(b.order) : null;

      if (aOrder !== null && bOrder !== null) {
        if (aOrder !== bOrder) {
          return aOrder - bOrder;
        }
      } else if (aOrder !== null && bOrder === null) {
        return -1;
      } else if (aOrder === null && bOrder !== null) {
        return 1;
      }

      const nameA = String(a.name || a.book_title || a.title || a.id || "").toLowerCase();
      const nameB = String(b.name || b.book_title || b.title || b.id || "").toLowerCase();
      return nameA.localeCompare(nameB);
    });

    mahayanaBooksCache.set(cacheKey, books);
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        window.sessionStorage.setItem(cacheKey, JSON.stringify(books));
      }
    } catch (e) {}

    return books;
  } catch (err) {
    console.warn("[Firestore] Failed to fetch Mahayana Sutras books:", err);
    return [];
  }
}

/**
 * Dedicated loader for Mahayana Buddhist Sutras chapters.
 * Reads Holy Scripture Books / Buddhism / Mahayana Sutras / {docId} / chapters / {chapter}.
 * These books store English as the main chapter text with no translations subcollection.
 */
export async function fetchMahayanaChapter(
  docId: string,
  chapter: number
): Promise<any | null> {
  try {
    let bookData: any = null;
    if (mahayanaBooksCache.has("mahayana_books_v2")) {
      const list = mahayanaBooksCache.get("mahayana_books_v2")!;
      bookData = list.find((b: any) => b.id === docId || b.docId === docId || b.title === docId || b.book_title === docId);
    }
    if (!bookData && typeof window !== "undefined" && window.sessionStorage) {
      try {
        const stored = window.sessionStorage.getItem("mahayana_books_v2");
        if (stored) {
          const list = JSON.parse(stored);
          bookData = list.find((b: any) => b.id === docId || b.docId === docId || b.title === docId || b.book_title === docId);
        }
      } catch (e) {}
    }

    if (!bookData) {
      const bookRef = (doc as any)(db, "Holy Scripture Books", "Buddhism", "Mahayana Sutras", docId);
      const bookSnap = await safeGetDoc(bookRef);
      if (bookSnap && bookSnap.exists()) {
        bookData = { id: bookSnap.id, docId: bookSnap.id, ...bookSnap.data() };
      } else {
        bookData = { id: docId, docId };
      }
    }

    // Read chapter doc
    const chRef = (doc as any)(db, "Holy Scripture Books", "Buddhism", "Mahayana Sutras", docId, "chapters", String(chapter));
    const chSnap = await safeGetDoc(chRef);
    if (!chSnap || !chSnap.exists()) {
      return null;
    }
    const chData = chSnap.data() || {};

    const rawVerses = Array.isArray(chData.verses) ? chData.verses : [];
    const sortedVerses = [...rawVerses].sort((a: any, b: any) => {
      const vA = Number(a.verse !== undefined ? a.verse : 0);
      const vB = Number(b.verse !== undefined ? b.verse : 0);
      return vA - vB;
    });

    const formattedVerses = sortedVerses.map((pv: any, idx: number) => {
      const vNum = pv.verse !== undefined ? pv.verse : idx + 1;
      const vText = pv.text || "";
      return {
        number: String(vNum),
        verse_number: Number(vNum),
        page: pv.page !== undefined && pv.page !== null ? pv.page : undefined,
        text: vText,
        originalText: vText,
        translation: vText,
        transliteration: "",
        ref: pv.ref || "",
        title: pv.title || "",
        cross_refs: [],
        notes: [],
        has_annotation: false
      };
    });

    const targetChNum = Number(chapter);
    const totalChapters = Number(bookData.chapterCount || chData.chapterCount || (Array.isArray(bookData.chapterTitles) ? bookData.chapterTitles.length : targetChNum) || 1);
    const chapterList = Array.from({ length: totalChapters }, (_, i) => i + 1);

    const chapterTitles: string[] = Array.isArray(bookData.chapterTitles)
      ? bookData.chapterTitles.map((t: any) => (typeof t === "string" ? t : (t.title || t.name || t.chapter_title || JSON.stringify(t))))
      : Array.from({ length: totalChapters }, (_, i) => `Chapter ${i + 1}`);

    const bTitle = bookData.book_title || bookData.title || bookData.name || docId;
    const bTitleOrig = bookData.title_original || "";
    const chTitle = chData.title || (chapterTitles && chapterTitles[targetChNum - 1]) || `Chapter ${targetChNum}`;
    const groupVal = bookData.group || "Mahayana Sutras";

    const language = chData.language || bookData.language || "English";
    const isSanskrit =
      language.toLowerCase() === "sanskrit" ||
      String(chData.script || bookData.script || "").toLowerCase() === "devanagari" ||
      String(chData.text_language || bookData.text_language || "").toLowerCase() === "san";

    // Translator, credit, quality and license from chapter fields (fallback to book)
    const translator = chData.translator || bookData.translator || (isSanskrit ? "" : (bookData.attribution || "English Translation"));
    const license = chData.license || bookData.license || "Public domain";
    const source = chData.source || bookData.source || (isSanskrit ? "Sanskrit Mahayana Edition" : "Sacred Books of the East");
    const sourceUrl = chData.source_url || bookData.source_url || bookData.sourceUrl || "";
    const textQuality = chData.text_quality || bookData.text_quality || "";
    const credit = bookData.credit || chData.attribution || bookData.attribution || (translator ? `English translation by ${translator}` : source);

    const chapters = [
      {
        id: String(chapter),
        chapter: targetChNum,
        verseCount: chData.verseCount ?? formattedVerses.length,
        notes: chData.notes || "",
        verses: sortedVerses
      }
    ];

    console.log(`[Buddhism] Book opened: ${bTitle}, loaded chapter ${chapter} (${formattedVerses.length} verses)`);

    return {
      docId,
      id: docId,
      name: bTitle,
      bookTitle: bTitle,
      canonicalBook: bTitle,
      group: groupVal,
      order: bookData.order,
      chapterCount: totalChapters,
      chapter: targetChNum,
      chapterNumber: targetChNum,
      chapterTitle: chTitle,
      chapterTitles,
      title_sanskrit: chData.title_sanskrit || undefined,
      notes: chData.notes || "",
      isPartial: false,
      translationMethod: isSanskrit ? `${language} Text (${chData.script || "Devanagari"})` : `English Translation by ${translator}`,
      language,
      script: chData.script || bookData.script || (isSanskrit ? "Devanagari" : undefined),
      text_quality: textQuality || undefined,
      ocr: chData.ocr ?? bookData.ocr,
      proofread: chData.proofread ?? bookData.proofread,
      translation: source,
      translator: translator || undefined,
      translationAuthor: translator || undefined,
      license,
      translationLicense: license,
      source,
      sourceUrl,
      sourceVersion: bookData.sourceVersion || source,
      buildId: "",
      chapters,
      chapterList,
      verses: formattedVerses,
      rawVerses: sortedVerses,
      introSummary: chData.summary || bookData.description || `Mahayana Buddhist scripture from ${bTitle}, ${chTitle}.`,
      summary: chData.summary || "",
      summary_notes: chData.summary_notes || [],
      commentary: `${bTitle}${bTitleOrig ? ` (${bTitleOrig})` : ""} — ${chTitle}`,
      interfaithParallels: [
        {
          religion: "buddhism",
          source: "Prajñāpāramitā & Lotus Sutra",
          similarity: "Universal compassion, non-dual emptiness (Śūnyatā), and the Bodhisattva ideal of liberating all living beings.",
          lesson: "True wisdom sees beyond superficial duality and embraces unconditional compassion for all beings."
        }
      ],
      paliCanon: false,
      mahayanaSutra: true,
      hasTranslation: !isSanskrit,
      credit
    };
  } catch (err) {
    console.warn(`[Firestore] Failed to fetch Mahayana chapter '${chapter}' for '${docId}':`, err);
    return null;
  }
}

/**
 * Dedicated loader for Pali Canon Buddhist scriptures.
 * Reads Holy Scripture Books / Buddhism / Pali Canon / {docId} / chapters / {chapter}
 * and translations / en-sujato subcollection doc.
 */
export async function fetchPaliChapter(
  docId: string,
  chapter: number
): Promise<any | null> {
  try {
    let bookData: any = null;

    // Use cached list when present
    if (paliBooksCache.has("pali_books_v2")) {
      const list = paliBooksCache.get("pali_books_v2")!;
      bookData = list.find((b: any) => b.id === docId || b.docId === docId);
    }
    if (!bookData && typeof window !== "undefined" && window.sessionStorage) {
      try {
        const stored = window.sessionStorage.getItem("pali_books_v2");
        if (stored) {
          const list = JSON.parse(stored);
          bookData = list.find((b: any) => b.id === docId || b.docId === docId);
        }
      } catch (e) {}
    }

    if (!bookData) {
      const bookRef = (doc as any)(db, "Holy Scripture Books", "Buddhism", "Pali Canon", docId);
      const bookSnap = await safeGetDoc(bookRef);
      if (bookSnap && bookSnap.exists()) {
        bookData = { id: bookSnap.id, docId: bookSnap.id, ...bookSnap.data() };
      } else {
        bookData = { id: docId, docId };
      }
    }

    // Read chapter doc doc(db, "Holy Scripture Books", "Buddhism", "Pali Canon", docId, "chapters", String(chapter))
    const chRef = (doc as any)(db, "Holy Scripture Books", "Buddhism", "Pali Canon", docId, "chapters", String(chapter));
    const chSnap = await safeGetDoc(chRef);
    if (!chSnap || !chSnap.exists()) {
      return null;
    }
    const chData = chSnap.data() || {};

    // Read English translation doc (translations/en-sujato)
    let transData: any = null;
    try {
      const transRef = (doc as any)(db, "Holy Scripture Books", "Buddhism", "Pali Canon", docId, "chapters", String(chapter), "translations", "en-sujato");
      const transSnap = await safeGetDoc(transRef);
      if (transSnap && transSnap.exists()) {
        transData = transSnap.data();
      }
    } catch (tErr) {
      // Translation doc optional
    }

    const rawVerses = Array.isArray(chData.verses) ? chData.verses : [];
    const sortedVerses = [...rawVerses].sort((a: any, b: any) => {
      const vA = Number(a.verse !== undefined ? a.verse : 0);
      const vB = Number(b.verse !== undefined ? b.verse : 0);
      return vA - vB;
    });

    const transVerses = Array.isArray(transData?.verses) ? transData.verses : [];
    const transMap = new Map<number, any>();
    for (const tv of transVerses) {
      if (tv.verse !== undefined) {
        transMap.set(Number(tv.verse), tv);
      }
    }

    const formattedVerses = sortedVerses.map((pv: any, idx: number) => {
      const vNum = pv.verse !== undefined ? pv.verse : idx + 1;
      const tv = transMap.get(Number(vNum));
      return {
        number: String(vNum),
        verse_number: Number(vNum),
        text: pv.text || "",
        originalText: pv.text || "",
        translation: tv?.text || "",
        transliteration: "",
        ref: pv.ref || "",
        title: pv.title || tv?.title || "",
        cross_refs: [],
        notes: [],
        has_annotation: false
      };
    });

    const targetChNum = Number(chapter);
    const totalChapters = Number(bookData.chapterCount || chData.chapterCount || (Array.isArray(bookData.chapterTitles) ? bookData.chapterTitles.length : targetChNum) || 1);
    const chapterList = Array.from({ length: totalChapters }, (_, i) => i + 1);

    const chapterTitles: string[] = Array.isArray(bookData.chapterTitles)
      ? bookData.chapterTitles.map((t: any) => (typeof t === "string" ? t : (t.title || t.name || JSON.stringify(t))))
      : Array.from({ length: totalChapters }, (_, i) => `Chapter ${i + 1}`);

    const bTitle = bookData.book_title || bookData.title || bookData.name || docId;
    const bTitlePali = bookData.pali_title || bookData.title_pali || "";
    const chTitle = chData.title || (chapterTitles && chapterTitles[targetChNum - 1]) || `Chapter ${targetChNum}`;
    const groupVal = bookData.group || "Pali Canon";
    const hasTranslation = Boolean(transData && formattedVerses.some(v => v.translation && v.translation.trim().length > 0));
    const translationAuthor = transData?.translator || transData?.author || "Bhikkhu Sujato";
    const translationLicense = transData?.license || "CC0 1.0 (public domain dedication)";

    const chapters = [
      {
        id: String(chapter),
        chapter: targetChNum,
        verseCount: chData.verseCount ?? formattedVerses.length,
        notes: chData.notes || "",
        verses: sortedVerses
      }
    ];

    return {
      docId,
      id: docId,
      name: bTitle,
      bookTitle: bTitle,
      canonicalBook: bTitle,
      group: groupVal,
      order: bookData.order,
      chapterCount: totalChapters,
      chapter: targetChNum,
      chapterNumber: targetChNum,
      chapterTitle: chTitle,
      chapterTitles,
      notes: chData.notes || "",
      isPartial: false,
      translationMethod: hasTranslation ? `English Translation by ${translationAuthor}` : "Pali Traditional Text",
      language: hasTranslation ? "Pali / English" : "Pali",
      translation: hasTranslation ? "English Translation" : "Pali Text",
      source: transData?.source || bookData.source || bookData.sourceUrl || "SuttaCentral (Pali Text Society)",
      buildId: "",
      chapters,
      chapterList,
      verses: formattedVerses,
      rawVerses: sortedVerses,
      introSummary: chData.summary || bookData.description || `Pali Canon Buddhist scripture from ${bTitle}, ${chTitle}.`,
      summary: chData.summary || "",
      summary_notes: chData.summary_notes || [],
      commentary: `${bTitle}${bTitlePali ? ` (${bTitlePali})` : ""} — ${chTitle}`,
      interfaithParallels: [
        {
          religion: "buddhism",
          source: "Dhammapada & Nikayas",
          similarity: "Mindfulness, ethical discipline, loving-kindness (Metta), and releasing craving to achieve liberation.",
          lesson: "Right mindfulness and compassionate conduct dissolve sorrow and lead to inner peace."
        }
      ],
      paliCanon: true,
      hasTranslation,
      translationAuthor,
      translationLicense,
      credit: bookData.credit || "SuttaCentral (Pali Text Society)",
      license: bookData.license || translationLicense,
      sourceVersion: bookData.sourceVersion || "Pali Text Society",
      sourceUrl: bookData.sourceUrl || "https://suttacentral.net"
    };
  } catch (err) {
    console.warn(`[Firestore] Failed to fetch Pali chapter '${chapter}' for '${docId}':`, err);
    return null;
  }
}

export const JAINISM_GROUP_SUBCOLLECTIONS = [
  "Svetambara Agamas",
  "Jain Narrative and Poetry",
  "Jain Philosophy",
  "Pan-Jain Texts",
  "Digambara Later Works",
  "About Jainism",
  "Jain Inscriptions"
] as const;

const JAINISM_GROUP_ORDER: Record<string, number> = JAINISM_GROUP_SUBCOLLECTIONS.reduce(
  (acc, grp, idx) => {
    acc[grp] = idx + 1;
    return acc;
  },
  {} as Record<string, number>
);

const JAIN_BOOKS_CACHE_KEY = "jainism_books_v5";

// Small in-memory caches and loading/error state for Jainism scriptures
const jainismBooksCache = new Map<string, any[]>();
const jainChapterCache = new Map<string, any>();

export interface JainLoadingState {
  booksLoading: boolean;
  chapterLoading: boolean;
  error: string | null;
}

const jainLoadingState: JainLoadingState = {
  booksLoading: false,
  chapterLoading: false,
  error: null
};

export function getJainLoadingState(): JainLoadingState {
  return { ...jainLoadingState };
}

export function getJainLastError(): string | null {
  return jainLoadingState.error;
}

export function clearJainCache(): void {
  jainismBooksCache.clear();
  jainChapterCache.clear();
  jainLoadingState.error = null;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(JAIN_BOOKS_CACHE_KEY);
    }
  } catch {
    // sessionStorage optional
  }
}

function sortJainVersesNumerically(rawVerses: any[]): any[] {
  return [...rawVerses].sort((a: any, b: any) => {
    const vA = Number(a?.verse !== undefined ? a.verse : (a?.verse_number ?? 0));
    const vB = Number(b?.verse !== undefined ? b.verse : (b?.verse_number ?? 0));
    if (Number.isFinite(vA) && Number.isFinite(vB) && vA !== vB) {
      return vA - vB;
    }
    return 0;
  });
}

function normalizeJainChapterParts(chData: any): {
  rawVerses: any[];
  orderedParts: any[] | undefined;
  partNumber: number | undefined;
  totalParts: number | undefined;
} {
  // Case 1: Array of part objects embedded on the chapter document
  if (Array.isArray(chData.parts) && chData.parts.length > 0) {
    const orderedParts = [...chData.parts].sort((a: any, b: any) => {
      const pA = Number(a?.part ?? a?.order ?? a?.part_number ?? 0);
      const pB = Number(b?.part ?? b?.order ?? b?.part_number ?? 0);
      return pA - pB;
    });

    const combined: any[] = [];
    for (let pIdx = 0; pIdx < orderedParts.length; pIdx++) {
      const p = orderedParts[pIdx] || {};
      const pLabel = p.title || (p.part !== undefined ? `Part ${p.part}` : `Part ${pIdx + 1}`);
      const pVerses = Array.isArray(p.verses) ? sortJainVersesNumerically(p.verses) : [];
      for (const pv of pVerses) {
        combined.push({
          ...pv,
          part: pv?.part ?? p.part ?? pIdx + 1,
          section: pv?.section || (orderedParts.length > 1 ? pLabel : "")
        });
      }
    }

    if (combined.length > 0) {
      return {
        rawVerses: combined,
        orderedParts: orderedParts.map((p: any, idx: number) => ({
          ...p,
          part: p?.part ?? idx + 1,
          verses: Array.isArray(p?.verses) ? sortJainVersesNumerically(p.verses) : []
        })),
        partNumber: chData.part !== undefined ? Number(chData.part) : undefined,
        totalParts: orderedParts.length
      };
    }
  }

  // Case 2: Standard verses array (with optional numeric part / parts metadata)
  const rawVerses = Array.isArray(chData.verses) ? sortJainVersesNumerically(chData.verses) : [];
  const totalParts =
    chData.parts !== undefined && chData.parts !== null && Number.isFinite(Number(chData.parts))
      ? Number(chData.parts)
      : undefined;
  const partNumber =
    chData.part !== undefined && chData.part !== null && Number.isFinite(Number(chData.part))
      ? Number(chData.part)
      : undefined;

  return {
    rawVerses,
    orderedParts: Array.isArray(chData.parts) ? chData.parts : undefined,
    partNumber,
    totalParts
  };
}

/**
 * Dedicated loader for Jainism sacred texts.
 * Reads all 7 group subcollections under Holy Scripture Books / Jainism / {group},
 * treats empty groups as [] (not an error), preserves exact document IDs,
 * sorts by group order and then by the Firestore "order" field,
 * and caches in a module-level Map and sessionStorage.
 */
export async function fetchJainBooks(): Promise<any[]> {
  if (jainismBooksCache.has(JAIN_BOOKS_CACHE_KEY)) {
    jainLoadingState.error = null;
    return jainismBooksCache.get(JAIN_BOOKS_CACHE_KEY)!;
  }
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const stored = window.sessionStorage.getItem(JAIN_BOOKS_CACHE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          jainismBooksCache.set(JAIN_BOOKS_CACHE_KEY, parsed);
          jainLoadingState.error = null;
          return parsed;
        }
      }
    }
  } catch {
    // sessionStorage optional
  }

  jainLoadingState.booksLoading = true;
  jainLoadingState.error = null;

  try {
    const groupResults = await Promise.all(
      JAINISM_GROUP_SUBCOLLECTIONS.map(async (groupName) => {
        try {
          const colRef = (collection as any)(db, "Holy Scripture Books", "Jainism", groupName);
          const snap = await safeGetDocs(colRef);
          if (!snap || snap.empty) return [];
          return snap.docs.map((d: any) => {
            const data = d.data() || {};
            return {
              id: d.id,
              docId: d.id,
              ...data,
              group: data.group || groupName,
              _collectionGroup: groupName
            };
          });
        } catch (err) {
          console.warn(`[Firestore] Failed to fetch Jainism group '${groupName}':`, err);
          return [];
        }
      })
    );

    const books: any[] = groupResults.flat().filter((b: any) => {
      const idLower = String(b.id || b.docId || "").toLowerCase();
      const titleLower = String(b.title || b.name || b.book_title || "").toLowerCase();
      if (
        idLower.includes("abhidhamma") ||
        titleLower.includes("abhidhamma") ||
        idLower === "bhagavati sutra" ||
        titleLower === "bhagavati sutra" ||
        idLower === "jain agamas (canonical)" ||
        titleLower === "jain agamas (canonical)"
      ) {
        return false;
      }
      return true;
    });

    // Sort by the 7-group display order, then by Firestore numeric "order", then by title/id
    books.sort((a, b) => {
      const grpA = JAINISM_GROUP_ORDER[a._collectionGroup || a.group] ?? 99;
      const grpB = JAINISM_GROUP_ORDER[b._collectionGroup || b.group] ?? 99;
      if (grpA !== grpB) {
        return grpA - grpB;
      }

      const aOrder = (a.order !== undefined && a.order !== null && a.order !== "" && !isNaN(Number(a.order))) ? Number(a.order) : null;
      const bOrder = (b.order !== undefined && b.order !== null && b.order !== "" && !isNaN(Number(b.order))) ? Number(b.order) : null;

      if (aOrder !== null && bOrder !== null) {
        if (aOrder !== bOrder) {
          return aOrder - bOrder;
        }
      } else if (aOrder !== null && bOrder === null) {
        return -1;
      } else if (aOrder === null && bOrder !== null) {
        return 1;
      }

      const nameA = String(a.title || a.book_title || a.name || a.id || "").toLowerCase();
      const nameB = String(b.title || b.book_title || b.name || b.id || "").toLowerCase();
      return nameA.localeCompare(nameB);
    });

    jainismBooksCache.set(JAIN_BOOKS_CACHE_KEY, books);
    try {
      if (typeof window !== "undefined" && window.sessionStorage) {
        window.sessionStorage.setItem(JAIN_BOOKS_CACHE_KEY, JSON.stringify(books));
      }
    } catch {
      // sessionStorage optional
    }

    return books;
  } catch (err) {
    const msg = `Failed to load Jainism book catalog from Firestore: ${err instanceof Error ? err.message : String(err)}`;
    jainLoadingState.error = msg;
    console.warn(`[Firestore] ${msg}`);
    return [];
  } finally {
    jainLoadingState.booksLoading = false;
  }
}

/** Backwards-compatible alias for fetchJainBooks(). */
export async function fetchJainismBooks(): Promise<any[]> {
  return fetchJainBooks();
}

/**
 * Dedicated loader for Jainism chapter documents.
 * Reads Holy Scripture Books / Jainism / {group} / {bookTitle} / chapters / {chapterNumber}.
 * Uses the EXACT bookTitle as the Firestore document ID (never a slug),
 * sorts verses ascending numerically by Number(v.verse), handles part/parts in order,
 * caches chapters in memory, tracks loading state, and sets a clear error message if missing.
 */
export async function fetchJainChapter(
  group: string,
  bookTitle: string,
  chapterNumber: number
): Promise<any | null> {
  const exactTitle = String(bookTitle || "").trim();
  const targetChNum = Number(chapterNumber);
  if (!exactTitle || !Number.isFinite(targetChNum) || targetChNum < 1) {
    const msg = `Invalid Jainism chapter request: book="${bookTitle}", chapter="${chapterNumber}".`;
    jainLoadingState.error = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }

  let resolvedGroup = String(group || "").trim();
  const directCacheKey = resolvedGroup ? `${resolvedGroup}::${exactTitle}::${targetChNum}` : "";
  if (directCacheKey && jainChapterCache.has(directCacheKey)) {
    jainLoadingState.error = null;
    return jainChapterCache.get(directCacheKey)!;
  }

  jainLoadingState.chapterLoading = true;
  jainLoadingState.error = null;

  try {
    let bookData: any = null;

    const findExactJainDoc = (list: any[], target: string, grpFilter?: string) =>
      list.find(
        (b: any) =>
          (b.id === target || b.docId === target || b.title === target || b.book_title === target) &&
          (!grpFilter || b.group === grpFilter || b._collectionGroup === grpFilter)
      ) ||
      list.find((b: any) => b.id === target || b.docId === target || b.title === target || b.book_title === target);

    // 1. Check cached book metadata using EXACT title first (never fuzzy match across books)
    const cachedBooks = jainismBooksCache.get(JAIN_BOOKS_CACHE_KEY);
    if (cachedBooks) {
      bookData = findExactJainDoc(cachedBooks, exactTitle, resolvedGroup);
    }

    if (!bookData && typeof window !== "undefined" && window.sessionStorage) {
      try {
        const stored = window.sessionStorage.getItem(JAIN_BOOKS_CACHE_KEY);
        if (stored) {
          const list = JSON.parse(stored);
          if (Array.isArray(list)) {
            bookData = findExactJainDoc(list, exactTitle, resolvedGroup);
          }
        }
      } catch {
        // sessionStorage optional
      }
    }

    if (bookData && bookData._collectionGroup) {
      resolvedGroup = bookData._collectionGroup;
    } else if (bookData && !resolvedGroup) {
      resolvedGroup = bookData.group || "";
    }

    if (!bookData || !resolvedGroup) {
      const allBooks = await fetchJainBooks();
      const matched = findExactJainDoc(allBooks, exactTitle, resolvedGroup);
      if (matched) {
        bookData = matched;
        resolvedGroup = bookData._collectionGroup || bookData.group || resolvedGroup;
      }
    }

    // Check cache again now that group may have been resolved
    const resolvedCacheKey = resolvedGroup ? `${resolvedGroup}::${exactTitle}::${targetChNum}` : "";
    if (resolvedCacheKey && jainChapterCache.has(resolvedCacheKey)) {
      return jainChapterCache.get(resolvedCacheKey)!;
    }

    // Use the exact bookTitle (or matched doc's exact Firestore id) as document ID
    const exactDocId = bookData?.docId || bookData?.id || exactTitle;

    // 2. Fetch the chapter document using the exact group + exactDocId
    let chSnap: any = null;
    if (resolvedGroup) {
      const chRef = (doc as any)(db, "Holy Scripture Books", "Jainism", resolvedGroup, exactDocId, "chapters", String(targetChNum));
      chSnap = await safeGetDoc(chRef);
    }

    // 3. If not found in the supplied/cached group, check the remaining 7 groups with the EXACT doc ID
    if (!chSnap || !chSnap.exists()) {
      for (const candidateGroup of JAINISM_GROUP_SUBCOLLECTIONS) {
        if (candidateGroup === resolvedGroup) continue;
        const altChRef = (doc as any)(db, "Holy Scripture Books", "Jainism", candidateGroup, exactDocId, "chapters", String(targetChNum));
        const altChSnap = await safeGetDoc(altChRef);
        if (altChSnap && altChSnap.exists()) {
          resolvedGroup = candidateGroup;
          chSnap = altChSnap;
          const altBookRef = (doc as any)(db, "Holy Scripture Books", "Jainism", candidateGroup, exactDocId);
          const altBookSnap = await safeGetDoc(altBookRef);
          if (altBookSnap && altBookSnap.exists()) {
            bookData = { id: altBookSnap.id, docId: altBookSnap.id, _collectionGroup: candidateGroup, ...altBookSnap.data() };
          }
          break;
        }
      }
    }

    if (!chSnap || !chSnap.exists()) {
      const whereLabel = resolvedGroup ? `"${resolvedGroup}"` : "any Jainism group";
      const msg = `Chapter ${targetChNum} of "${exactDocId}" was not found in Firestore under ${whereLabel}.`;
      jainLoadingState.error = msg;
      console.warn(`[Firestore] ${msg}`);
      return null;
    }

    if (!bookData) {
      const bookRef = (doc as any)(db, "Holy Scripture Books", "Jainism", resolvedGroup, exactDocId);
      const bookSnap = await safeGetDoc(bookRef);
      if (bookSnap && bookSnap.exists()) {
        bookData = { id: bookSnap.id, docId: bookSnap.id, _collectionGroup: resolvedGroup, ...bookSnap.data() };
      } else {
        bookData = { id: exactDocId, docId: exactDocId, group: resolvedGroup };
      }
    }

    const chData = chSnap.data() || {};
    let { rawVerses, orderedParts, partNumber, totalParts } = normalizeJainChapterParts(chData);

    // If chapter indicates split numeric parts (> 1) and no embedded parts array, gather sibling part docs in order
    if (!orderedParts && totalParts && totalParts > 1 && chData.chapter_number !== undefined) {
      try {
        const chColRef = (collection as any)(db, "Holy Scripture Books", "Jainism", resolvedGroup, exactDocId, "chapters");
        const chColSnap = await safeGetDocs(chColRef);
        if (chColSnap && !chColSnap.empty) {
          const siblingParts = chColSnap.docs
            .map((d: any) => ({ id: d.id, ...(d.data() || {}) }))
            .filter((d: any) => Number(d.chapter_number) === Number(chData.chapter_number))
            .sort((a: any, b: any) => Number(a.part ?? 1) - Number(b.part ?? 1));
          if (siblingParts.length > 1) {
            orderedParts = siblingParts.map((sp: any, idx: number) => ({
              part: Number(sp.part ?? idx + 1),
              title: sp.title || `Part ${sp.part ?? idx + 1}`,
              verses: Array.isArray(sp.verses) ? sortJainVersesNumerically(sp.verses) : []
            }));
            rawVerses = orderedParts.flatMap((sp: any) =>
              sp.verses.map((v: any) => ({ ...v, part: v?.part ?? sp.part }))
            );
            totalParts = orderedParts.length;
          }
        }
      } catch (partErr) {
        console.warn(`[Firestore] Could not load split parts for '${exactDocId}' chapter ${targetChNum}:`, partErr);
      }
    }

    const sortedVerses = sortJainVersesNumerically(rawVerses);

    const formattedVerses = sortedVerses.map((jv: any, idx: number) => {
      const vNum = jv.verse !== undefined ? jv.verse : idx + 1;
      const vText = typeof jv.text === "string" ? jv.text : String(jv.text || "");
      return {
        number: String(vNum),
        verse_number: Number(vNum),
        text: vText,
        originalText: vText,
        translation: vText,
        transliteration: "",
        ref: jv.ref || "",
        kind: jv.kind || undefined,
        section: jv.section || "",
        section_title: jv.section_title || "",
        part: jv.part !== undefined ? Number(jv.part) : undefined,
        commentary: jv.commentary || "",
        question: typeof jv.question === "string" && jv.question.trim() ? jv.question : undefined,
        footnotes: Array.isArray(jv.footnotes) ? jv.footnotes : (jv.footnotes ? [jv.footnotes] : undefined),
        title: jv.title || "",
        cross_refs: [],
        notes: [],
        has_annotation: Boolean(jv.commentary || (Array.isArray(jv.footnotes) && jv.footnotes.length > 0))
      };
    });

    const totalChapters = Number(
      bookData.chapterCount ??
      bookData.chapter_count ??
      chData.chapterCount ??
      chData.chapter_count ??
      (Array.isArray(bookData.chapterTitles) ? bookData.chapterTitles.length : targetChNum) ??
      1
    );
    const chapterList = Array.from({ length: totalChapters }, (_, i) => i + 1);

    const chapterTitles: string[] = Array.isArray(bookData.chapterTitles)
      ? bookData.chapterTitles.map((t: any) => (typeof t === "string" ? t : (t.title || t.name || t.chapter_title || JSON.stringify(t))))
      : Array.from({ length: totalChapters }, (_, i) => `Chapter ${i + 1}`);

    const bTitle = bookData.book_title || bookData.title || bookData.name || exactDocId;
    const bTitleOrig = bookData.title_original || "";
    const chTitle = chData.title || (chapterTitles && chapterTitles[targetChNum - 1]) || `Chapter ${targetChNum}`;
    const groupVal = bookData.group || resolvedGroup;

    const language = chData.language || bookData.language || "English";
    const license = chData.license || bookData.license || "Public domain";
    const source = chData.source || bookData.sourceVersion || bookData.source || "Sacred Jain Texts";
    const sourceUrl = chData.source_url || bookData.sourceUrl || bookData.source_url || "";
    const translator = chData.translator || bookData.translator || "";
    const textQuality = chData.text_quality || bookData.text_quality || "";

    const chapters = [
      {
        id: String(targetChNum),
        chapter: targetChNum,
        verseCount: chData.verseCount ?? formattedVerses.length,
        notes: Array.isArray(chData.notes) ? chData.notes.join("\n") : (chData.notes || ""),
        verses: sortedVerses
      }
    ];

    const chapterNotes: string[] | undefined = Array.isArray(chData.notes)
      ? chData.notes
      : (typeof chData.notes === "string" && chData.notes.trim() ? [chData.notes] : undefined);

    const colophon: string[] | undefined = Array.isArray(chData.colophon)
      ? chData.colophon
      : (typeof chData.colophon === "string" && chData.colophon.trim() ? [chData.colophon] : undefined);

    const introFootnotes = Array.isArray(chData.intro_footnotes)
      ? chData.intro_footnotes
      : (chData.intro_footnotes ? [chData.intro_footnotes] : undefined);

    console.log(`[Jainism] Book opened: ${bTitle} (${groupVal}), loaded chapter ${targetChNum} (${formattedVerses.length} verses)`);

    const result = {
      docId: exactDocId,
      id: exactDocId,
      name: bTitle,
      bookTitle: bTitle,
      canonicalBook: bTitle,
      group: groupVal,
      order: bookData.order,
      chapterCount: totalChapters,
      chapter: targetChNum,
      chapterNumber: targetChNum,
      chapter_number: chData.chapter_number ?? targetChNum,
      chapterTitle: chTitle,
      chapterTitles,
      notes: Array.isArray(chData.notes) ? chData.notes.join("\n") : (chData.notes || bookData.notes || ""),
      chapterNotes,
      bookNotes: bookData.notes || "",
      isPartial: false,
      translationMethod: translator ? `Translation by ${translator}` : `${language} Text`,
      language,
      translation: source,
      translator: translator || undefined,
      translationAuthor: translator || undefined,
      license,
      translationLicense: license,
      source,
      sourceUrl,
      sourceVersion: bookData.sourceVersion || source,
      buildId: "",
      chapters,
      chapterList,
      verses: formattedVerses,
      rawVerses: sortedVerses,
      introSummary: chData.summary || bookData.description || `${groupVal} sacred text: ${bTitle}${chTitle ? ` — ${chTitle}` : ""}.`,
      summary: chData.summary || "",
      summary_notes: chData.summary_notes || [],
      commentary: `${bTitle}${bTitleOrig ? ` (${bTitleOrig})` : ""} — ${chTitle}`,
      interfaithParallels: [
        {
          religion: "jainism",
          source: "Tattvartha & Agama Tradition",
          similarity: "Ahimsa (non-injury), Anekantavada (many-sided truth), and Aparigraha (non-possessiveness) for spiritual liberation.",
          lesson: "Reverence for all living souls and disciplined self-restraint purify karma and awaken inner clarity."
        }
      ],
      jainText: true,
      hasTranslation: false,
      tradition: bookData.tradition || "Jainism",
      agama_class: bookData.agama_class || "",
      text_quality: textQuality,
      credit: bookData.credit || chData.attribution || bookData.attribution || "",
      attribution: chData.attribution || bookData.attribution || undefined,
      intro: chData.intro || undefined,
      intro_footnotes: introFootnotes,
      epilogue: chData.epilogue || undefined,
      title_page: chData.title_page || undefined,
      colophon,
      part: partNumber ?? chData.part,
      parts: orderedParts ?? totalParts ?? chData.parts,
      lecture: chData.lecture,
      appendix: chData.appendix,
      adhyayana: chData.adhyayana,
      akhyana: chData.akhyana,
      sandhi: chData.sandhi,
      kanda: chData.kanda,
      stabaka: chData.stabaka
    };

    const finalCacheKey = `${groupVal}::${exactDocId}::${targetChNum}`;
    jainChapterCache.set(finalCacheKey, result);
    if (directCacheKey && directCacheKey !== finalCacheKey) {
      jainChapterCache.set(directCacheKey, result);
    }

    return result;
  } catch (err) {
    const msg = `Failed to load chapter ${targetChNum} of "${exactTitle}" (${resolvedGroup || "unknown group"}): ${err instanceof Error ? err.message : String(err)}`;
    jainLoadingState.error = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  } finally {
    jainLoadingState.chapterLoading = false;
  }
}

/** Backwards-compatible alias for fetchJainChapter(). */
export async function fetchJainismChapter(
  group: string,
  docId: string,
  chapter: number
): Promise<any | null> {
  return fetchJainChapter(group, docId, chapter);
}

// =============================================================================
// SIKHISM LOADERS (Holy Scripture Books / Sikhism / Scriptures & Nitnem)
// - Uses exact document IDs (never slugs)
// - Sorts chapters/verses by numeric `number`, Nitnem prayers by numeric `order`
// - Loads strictly one chapter at a time (never a whole book)
// - Preserves verse `text` verbatim as stored
// =============================================================================

export interface SikhScriptureMeta {
  id: string;
  docId: string;
  title: string;
  totalChapters: number;
  source?: string;
}

export interface SikhNitnemMeta {
  id: string;
  docId: string;
  title: string;
  time: string;
  order: number;
  totalVerses?: number;
  source?: string;
}

const SIKH_BOOKS_CACHE_KEY = "sikh_books_cache_v1";
const SIKH_NITNEM_CACHE_KEY = "sikh_nitnem_cache_v1";
let sikhBooksMemoryCache: SikhScriptureMeta[] | null = null;
let sikhNitnemMemoryCache: SikhNitnemMeta[] | null = null;
const sikhChapterCache = new Map<string, any>();
const sikhNitnemPrayerCache = new Map<string, any>();
let sikhLastError: string | null = null;

export function getSikhLastError(): string | null {
  return sikhLastError;
}

/**
 * Fetches metadata for all Sikhism scripture books (4 docs, never chapters/verses).
 */
export async function fetchSikhBooks(): Promise<SikhScriptureMeta[]> {
  if (sikhBooksMemoryCache && sikhBooksMemoryCache.length > 0) {
    return sikhBooksMemoryCache;
  }
  if (typeof window !== "undefined" && window.sessionStorage) {
    try {
      const cached = window.sessionStorage.getItem(SIKH_BOOKS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          sikhBooksMemoryCache = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  try {
    const colRef = collection(db, "Holy Scripture Books", "Sikhism", "Scriptures");
    const snap = await getDocs(colRef);
    const books: SikhScriptureMeta[] = snap.docs.map((d) => {
      const data = d.data() || {};
      return {
        id: d.id,
        docId: d.id,
        title: typeof data.title === "string" && data.title ? data.title : d.id,
        totalChapters: Number(data.totalChapters) || 1,
        source: typeof data.source === "string" ? data.source : undefined
      };
    });

    if (books.length > 0) {
      sikhBooksMemoryCache = books;
      if (typeof window !== "undefined" && window.sessionStorage) {
        try {
          window.sessionStorage.setItem(SIKH_BOOKS_CACHE_KEY, JSON.stringify(books));
        } catch {
          // ignore storage quota errors
        }
      }
    }
    return books;
  } catch (err) {
    const msg = `Failed to load Sikhism books metadata: ${err instanceof Error ? err.message : String(err)}`;
    sikhLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return [];
  }
}

/**
 * Loads strictly ONE chapter of a Sikhism scripture book and its `verses` subcollection.
 * Path: Holy Scripture Books / Sikhism / Scriptures / {bookId} / chapters / {n} / verses / {v}
 */
export async function fetchSikhChapter(
  bookId: string,
  chapterNumber: number
): Promise<any | null> {
  const exactDocId = String(bookId || "").trim();
  const targetChNum = Number(chapterNumber);
  if (!exactDocId || !Number.isFinite(targetChNum) || targetChNum < 1) {
    const msg = `Invalid Sikhism chapter request: bookId="${bookId}", chapter="${chapterNumber}".`;
    sikhLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }

  const cacheKey = `${exactDocId}::${targetChNum}`;
  if (sikhChapterCache.has(cacheKey)) {
    sikhLastError = null;
    return sikhChapterCache.get(cacheKey)!;
  }

  sikhLastError = null;
  try {
    // 1. Resolve book-level metadata (cached after first lookup; never reads all chapters)
    let bookMeta = sikhBooksMemoryCache?.find((b) => b.docId === exactDocId);
    if (!bookMeta) {
      const bookDocRef = doc(db, "Holy Scripture Books", "Sikhism", "Scriptures", exactDocId);
      const bookSnap = await getDoc(bookDocRef);
      if (!bookSnap.exists()) {
        const msg = `Sikhism book "${exactDocId}" was not found in Firestore.`;
        sikhLastError = msg;
        console.warn(`[Firestore] ${msg}`);
        return null;
      }
      const bData = bookSnap.data() || {};
      bookMeta = {
        id: bookSnap.id,
        docId: bookSnap.id,
        title: typeof bData.title === "string" && bData.title ? bData.title : bookSnap.id,
        totalChapters: Number(bData.totalChapters) || 1,
        source: typeof bData.source === "string" ? bData.source : undefined
      };
    }

    // 2. Read ONLY the single requested chapter document
    const chDocRef = doc(
      db,
      "Holy Scripture Books",
      "Sikhism",
      "Scriptures",
      exactDocId,
      "chapters",
      String(targetChNum)
    );
    const chSnap = await getDoc(chDocRef);
    if (!chSnap.exists()) {
      const msg = `Chapter ${targetChNum} of "${exactDocId}" was not found in Firestore.`;
      sikhLastError = msg;
      console.warn(`[Firestore] ${msg}`);
      return null;
    }
    const chData = chSnap.data() || {};
    const resolvedChNum = Number(chData.number ?? targetChNum);
    const chTitle =
      typeof chData.title === "string" && chData.title
        ? chData.title
        : `Chapter ${resolvedChNum}`;

    // 3. Read ONLY this chapter's `verses` subcollection and sort numerically by `number`
    const versesColRef = collection(chDocRef, "verses");
    const versesSnap = await getDocs(versesColRef);
    const sortedVerses = versesSnap.docs
      .map((vd) => {
        const vData = vd.data() || {};
        const num = Number(vData.number ?? vd.id);
        return {
          docId: vd.id,
          number: Number.isFinite(num) ? num : 0,
          text: typeof vData.text === "string" ? vData.text : String(vData.text ?? ""),
          section: typeof vData.section === "string" ? vData.section : undefined,
          page: vData.page !== undefined ? vData.page : undefined,
          line: vData.line !== undefined ? vData.line : undefined,
          sourceId: typeof vData.sourceId === "string" ? vData.sourceId : undefined,
          shabad: typeof vData.shabad === "string" ? vData.shabad : undefined,
          authorCode: typeof vData.authorCode === "string" ? vData.authorCode : undefined
        };
      })
      .sort((a, b) => a.number - b.number);

    const formattedVerses = sortedVerses.map((v) => ({
      number: v.number,
      originalText: v.text,
      text: v.text,
      translation: v.text,
      section: v.section,
      page: v.page ?? undefined,
      line: v.line,
      sourceId: v.sourceId,
      shabad: v.shabad,
      authorCode: v.authorCode
    }));

    const totalVerses = Number(chData.totalVerses ?? formattedVerses.length);
    const result = {
      docId: exactDocId,
      id: exactDocId,
      bookTitle: bookMeta.title,
      canonicalBook: bookMeta.title,
      chapterCount: bookMeta.totalChapters,
      chapterNumber: resolvedChNum,
      chapterTitle: chTitle,
      totalVerses,
      verses: formattedVerses,
      introSummary: `${bookMeta.title} — ${chTitle} (${totalVerses} ${totalVerses === 1 ? "verse" : "verses"}).`,
      commentary: bookMeta.source ? `Source: ${bookMeta.source}.` : "",
      interfaithParallels: [],
      language: "Punjabi (Gurmukhi)",
      script: "Gurmukhi",
      source: bookMeta.source || "Shabad OS",
      tradition: "Sikhism",
      group: "Sikhism Scriptures",
      sikhText: true,
      sikhKind: "scripture" as const,
      hasTranslation: false
    };

    sikhChapterCache.set(cacheKey, result);
    return result;
  } catch (err) {
    const msg = `Failed to load chapter ${targetChNum} of "${exactDocId}": ${err instanceof Error ? err.message : String(err)}`;
    sikhLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }
}

/**
 * Fetches metadata for all Sikhism Nitnem prayers (6 docs, never verses), sorted by numeric `order`.
 * Path: Holy Scripture Books / Sikhism / Nitnem / {prayerId}
 */
export async function fetchSikhNitnemPrayers(): Promise<SikhNitnemMeta[]> {
  if (sikhNitnemMemoryCache && sikhNitnemMemoryCache.length > 0) {
    return sikhNitnemMemoryCache;
  }
  if (typeof window !== "undefined" && window.sessionStorage) {
    try {
      const cached = window.sessionStorage.getItem(SIKH_NITNEM_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          sikhNitnemMemoryCache = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  try {
    const colRef = collection(db, "Holy Scripture Books", "Sikhism", "Nitnem");
    const snap = await getDocs(colRef);
    const prayers: SikhNitnemMeta[] = snap.docs
      .map((d) => {
        const data = d.data() || {};
        return {
          id: d.id,
          docId: d.id,
          title: typeof data.title === "string" && data.title ? data.title : d.id,
          time: typeof data.time === "string" && data.time ? data.time : "Daily",
          order: Number(data.order) || 0,
          totalVerses: data.totalVerses !== undefined ? Number(data.totalVerses) : undefined,
          source: typeof data.source === "string" ? data.source : undefined
        };
      })
      .sort((a, b) => a.order - b.order);

    if (prayers.length > 0) {
      sikhNitnemMemoryCache = prayers;
      if (typeof window !== "undefined" && window.sessionStorage) {
        try {
          window.sessionStorage.setItem(SIKH_NITNEM_CACHE_KEY, JSON.stringify(prayers));
        } catch {
          // ignore storage quota errors
        }
      }
    }
    return prayers;
  } catch (err) {
    const msg = `Failed to load Sikhism Nitnem prayers metadata: ${err instanceof Error ? err.message : String(err)}`;
    sikhLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return [];
  }
}

/**
 * Loads a single Sikhism Nitnem prayer and its `verses` subcollection, sorted numerically by `number`.
 * Path: Holy Scripture Books / Sikhism / Nitnem / {prayerId} / verses / {v}
 */
export async function fetchSikhNitnemPrayer(prayerId: string): Promise<any | null> {
  const exactDocId = String(prayerId || "").trim();
  if (!exactDocId) {
    sikhLastError = "Invalid Nitnem prayer request: missing prayerId.";
    return null;
  }

  if (sikhNitnemPrayerCache.has(exactDocId)) {
    sikhLastError = null;
    return sikhNitnemPrayerCache.get(exactDocId)!;
  }

  sikhLastError = null;
  try {
    const prayerDocRef = doc(db, "Holy Scripture Books", "Sikhism", "Nitnem", exactDocId);
    const prayerSnap = await getDoc(prayerDocRef);
    if (!prayerSnap.exists()) {
      const msg = `Nitnem prayer "${exactDocId}" was not found in Firestore.`;
      sikhLastError = msg;
      console.warn(`[Firestore] ${msg}`);
      return null;
    }

    const pData = prayerSnap.data() || {};
    const title = typeof pData.title === "string" && pData.title ? pData.title : exactDocId;
    const time = typeof pData.time === "string" && pData.time ? pData.time : "Daily";
    const source = typeof pData.source === "string" ? pData.source : "Shabad OS";

    const versesSnap = await getDocs(collection(prayerDocRef, "verses"));
    const sortedVerses = versesSnap.docs
      .map((vd) => {
        const vData = vd.data() || {};
        const num = Number(vData.number ?? vd.id);
        return {
          docId: vd.id,
          number: Number.isFinite(num) ? num : 0,
          text: typeof vData.text === "string" ? vData.text : String(vData.text ?? ""),
          sourceId: typeof vData.sourceId === "string" ? vData.sourceId : undefined
        };
      })
      .sort((a, b) => a.number - b.number);

    const formattedVerses = sortedVerses.map((v) => ({
      number: v.number,
      originalText: v.text,
      text: v.text,
      translation: v.text,
      sourceId: v.sourceId
    }));

    const totalVerses = Number(pData.totalVerses ?? formattedVerses.length);
    const result = {
      docId: exactDocId,
      id: exactDocId,
      bookTitle: title,
      canonicalBook: title,
      chapterCount: 1,
      chapterNumber: 1,
      chapterTitle: `${title} (${time})`,
      totalVerses,
      verses: formattedVerses,
      introSummary: `${title} — ${time} Nitnem prayer (${totalVerses} ${totalVerses === 1 ? "verse" : "verses"}).`,
      commentary: source ? `Source: ${source}.` : "",
      interfaithParallels: [],
      language: "Punjabi (Gurmukhi)",
      script: "Gurmukhi",
      source,
      tradition: "Sikhism",
      group: "Nitnem",
      sikhText: true,
      sikhKind: "nitnem" as const,
      sikhTime: time,
      hasTranslation: false
    };

    sikhNitnemPrayerCache.set(exactDocId, result);
    return result;
  } catch (err) {
    const msg = `Failed to load Nitnem prayer "${exactDocId}": ${err instanceof Error ? err.message : String(err)}`;
    sikhLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }
}

// =============================================================================
// GREEK MYTHOLOGY LOADERS (Holy Scripture Books / Greek Mythology / {collection})
// - Collections: "Gods and Cosmos", "Hymns"
// - Structure (same chapters & verses subcollection structure as Principal Upanishads):
//     Holy Scripture Books / Greek Mythology / {collection} / {docId} / chapters / chapter_{n} / verses / verse_{v}
// - Loads strictly one chapter's verses at a time (never a whole book)
// - Preserves Greek `text`, English `translation`, chapter `title`/`original_title`,
//   and book `translator`, `source`, and `license` verbatim from Firestore
// =============================================================================

export const GREEK_MYTHOLOGY_COLLECTIONS = ["Gods and Cosmos", "Hymns", "Mythological Handbook", "Epics"] as const;

export interface GreekMythologyBookMeta {
  id: string;
  docId: string;
  title: string;
  collection: string;
  category: string;
  slug?: string;
  number: number;
  translator: string;
  source: string;
  license: string;
  alignment?: string;
  chapterCount: number;
  chapterTitles: string[];
  chapterOriginalTitles: string[];
}

const GREEK_MYTH_BOOKS_CACHE_KEY = "greek_mythology_books_cache_v6";
let greekMythBooksMemoryCache: GreekMythologyBookMeta[] | null = null;
const greekMythChapterCache = new Map<string, any>();
let greekMythLastError: string | null = null;

export function getGreekMythologyLastError(): string | null {
  return greekMythLastError;
}

/**
 * Fetches metadata for all Greek Mythology books across GREEK_MYTHOLOGY_COLLECTIONS.
 * Reads book docs and their chapter metadata docs only (never fetches verses).
 */
export async function fetchGreekMythologyBooks(): Promise<GreekMythologyBookMeta[]> {
  if (greekMythBooksMemoryCache && greekMythBooksMemoryCache.length > 0) {
    return greekMythBooksMemoryCache;
  }
  if (typeof window !== "undefined" && window.sessionStorage) {
    try {
      window.sessionStorage.removeItem("greek_mythology_books_cache_v1");
      window.sessionStorage.removeItem("greek_mythology_books_cache_v2");
      window.sessionStorage.removeItem("greek_mythology_books_cache_v3");
      window.sessionStorage.removeItem("greek_mythology_books_cache_v4");
      window.sessionStorage.removeItem("greek_mythology_books_cache_v5");
      const cached = window.sessionStorage.getItem(GREEK_MYTH_BOOKS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          greekMythBooksMemoryCache = parsed;
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  greekMythLastError = null;
  try {
    const books: GreekMythologyBookMeta[] = [];

    for (const colName of GREEK_MYTHOLOGY_COLLECTIONS) {
      const colRef = collection(db, "Holy Scripture Books", "Greek Mythology", colName);
      const snap = await getDocs(colRef);
      for (const d of snap.docs) {
        const data = d.data() || {};
        const chSnap = await getDocs(
          collection(db, "Holy Scripture Books", "Greek Mythology", colName, d.id, "chapters")
        );
        const sortedChapters = chSnap.docs
          .map((cd) => {
            const cData = cd.data() || {};
            const parsedNum = Number(cData.chapter_number ?? cData.number ?? cd.id.replace(/\D/g, ""));
            return {
              num: Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : 0,
              hasHymnNumber: cData.hymn_number !== undefined && cData.hymn_number !== null,
              title: typeof cData.title === "string" ? cData.title.trim() : "",
              originalTitle: typeof cData.original_title === "string" ? cData.original_title.trim() : ""
            };
          })
          .sort((a, b) => a.num - b.num);

        const isHymns = colName === "Hymns";
        const isHandbook = colName === "Mythological Handbook";
        const chapterTitles = sortedChapters.map((c) => {
          if (c.title) {
            if (isHymns) {
              if (/^hymn\b/i.test(c.title) || c.hasHymnNumber) return c.title;
              return `Hymn ${c.num}: ${c.title}`;
            }
            if (isHandbook || /^(book|epitome|chapter)\b/i.test(c.title)) return c.title;
            return `Chapter ${c.num}: ${c.title}`;
          }
          return isHymns ? `Hymn ${c.num}` : `Chapter ${c.num}`;
        });
        const chapterOriginalTitles = sortedChapters.map((c) => c.originalTitle);

        books.push({
          id: d.id,
          docId: d.id,
          title: typeof data.title === "string" && data.title ? data.title : d.id,
          collection: colName,
          category: typeof data.category === "string" && data.category ? data.category : colName,
          slug: typeof data.slug === "string" ? data.slug : undefined,
          number: Number(data.number ?? (Array.isArray(data.numbers) ? data.numbers[0] : 999)) || 999,
          translator: typeof data.translator === "string" ? data.translator : "",
          source: typeof data.source === "string" ? data.source : "",
          license: typeof data.license === "string" ? data.license : "",
          alignment: typeof data.alignment === "string" && data.alignment.trim() ? data.alignment.trim() : undefined,
          chapterCount: sortedChapters.length || 1,
          chapterTitles,
          chapterOriginalTitles
        });
      }
    }

    books.sort((a, b) => a.number - b.number || a.title.localeCompare(b.title));

    if (books.length > 0) {
      greekMythBooksMemoryCache = books;
      if (typeof window !== "undefined" && window.sessionStorage) {
        try {
          window.sessionStorage.setItem(GREEK_MYTH_BOOKS_CACHE_KEY, JSON.stringify(books));
        } catch {
          // ignore storage quota errors
        }
      }
    }
    return books;
  } catch (err) {
    const msg = `Failed to load Greek Mythology books: ${err instanceof Error ? err.message : String(err)}`;
    greekMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return [];
  }
}

/**
 * Loads strictly ONE chapter of a Greek Mythology book and its `verses` subcollection.
 * Path: Holy Scripture Books / Greek Mythology / {collection} / {docId} / chapters / chapter_{n} / verses / {v}
 */
export async function fetchGreekMythologyChapter(
  collectionName: string,
  bookDocId: string,
  chapterNumber: number
): Promise<any | null> {
  const exactCol = String(collectionName || "").trim();
  const exactDocId = String(bookDocId || "").trim();
  const targetChNum = Number(chapterNumber);

  if (!exactCol || !exactDocId || !Number.isFinite(targetChNum) || targetChNum < 1) {
    const msg = `Invalid Greek Mythology request: collection="${collectionName}", docId="${bookDocId}", chapter="${chapterNumber}".`;
    greekMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }

  const cacheKey = `${exactCol}::${exactDocId}::${targetChNum}`;
  if (greekMythChapterCache.has(cacheKey)) {
    greekMythLastError = null;
    return greekMythChapterCache.get(cacheKey)!;
  }

  greekMythLastError = null;
  try {
    // 1. Resolve book metadata (cached after first list fetch)
    let bookMeta = greekMythBooksMemoryCache?.find(
      (b) => b.collection === exactCol && b.docId === exactDocId
    );
    let bookData: Record<string, any> = {};
    if (!bookMeta) {
      const bookSnap = await getDoc(
        doc(db, "Holy Scripture Books", "Greek Mythology", exactCol, exactDocId)
      );
      if (!bookSnap.exists()) {
        const msg = `Greek Mythology book "${exactDocId}" was not found in "${exactCol}".`;
        greekMythLastError = msg;
        console.warn(`[Firestore] ${msg}`);
        return null;
      }
      bookData = bookSnap.data() || {};
    }

    // 2. Read ONLY the single requested chapter document (chapter_{n})
    const chDocRef = doc(
      db,
      "Holy Scripture Books",
      "Greek Mythology",
      exactCol,
      exactDocId,
      "chapters",
      `chapter_${targetChNum}`
    );
    let chSnap = await getDoc(chDocRef);
    let resolvedChRef = chDocRef;
    if (!chSnap.exists()) {
      // Fallback to bare numeric chapter ID just in case
      const altRef = doc(
        db,
        "Holy Scripture Books",
        "Greek Mythology",
        exactCol,
        exactDocId,
        "chapters",
        String(targetChNum)
      );
      const altSnap = await getDoc(altRef);
      if (!altSnap.exists()) {
        const msg = `Chapter ${targetChNum} of "${exactDocId}" was not found in Firestore.`;
        greekMythLastError = msg;
        console.warn(`[Firestore] ${msg}`);
        return null;
      }
      chSnap = altSnap;
      resolvedChRef = altRef;
    }

    const chData = chSnap.data() || {};
    const resolvedChNum = Number(chData.chapter_number ?? chData.number ?? targetChNum);
    const rawChTitle = typeof chData.title === "string" ? chData.title.trim() : "";
    const rawChOrigTitle = typeof chData.original_title === "string" ? chData.original_title.trim() : "";
    const fumigation = typeof chData.fumigation === "string" && chData.fumigation.trim() ? chData.fumigation.trim() : "";
    const hasHymnNumber = chData.hymn_number !== undefined && chData.hymn_number !== null;
    const isHymns = exactCol === "Hymns";
    const isHandbook = exactCol === "Mythological Handbook";
    const formattedChTitle = rawChTitle
      ? isHymns
        ? (/^hymn\b/i.test(rawChTitle) || hasHymnNumber ? rawChTitle : `Hymn ${resolvedChNum}: ${rawChTitle}`)
        : isHandbook || /^(book|epitome|chapter)\b/i.test(rawChTitle)
        ? rawChTitle
        : `Chapter ${resolvedChNum}: ${rawChTitle}`
      : isHymns
      ? `Hymn ${resolvedChNum}`
      : `Chapter ${resolvedChNum}`;

    // 3. Read ONLY this chapter's `verses` subcollection and sort numerically by `verse_number`
    const versesSnap = await getDocs(collection(resolvedChRef, "verses"));
    const sortedVerses = versesSnap.docs
      .map((vd) => {
        const vData = vd.data() || {};
        const parsedNum = Number(vData.verse_number ?? vData.number ?? vd.id.replace(/\D/g, ""));
        return {
          number: Number.isFinite(parsedNum) ? parsedNum : 0,
          line_number: vData.line_number !== undefined ? vData.line_number : undefined,
          section: typeof vData.section === "string" && vData.section.trim() ? vData.section.trim() : undefined,
          text: typeof vData.text === "string" ? vData.text : String(vData.text ?? ""),
          translation: typeof vData.translation === "string" ? vData.translation : String(vData.translation ?? "")
        };
      })
      .sort((a, b) => a.number - b.number);

    const formattedVerses = sortedVerses.map((v) => ({
      number: v.number,
      line_number: v.line_number,
      section: v.section,
      originalText: v.text,
      text: v.text,
      translation: v.translation
    }));

    const title = bookMeta?.title || (typeof bookData.title === "string" ? bookData.title : exactDocId);
    const translator = bookMeta?.translator || (typeof bookData.translator === "string" ? bookData.translator : "");
    const source = bookMeta?.source || (typeof bookData.source === "string" ? bookData.source : "");
    const license = bookMeta?.license || (typeof bookData.license === "string" ? bookData.license : "");
    const alignment = bookMeta?.alignment || (typeof bookData.alignment === "string" && bookData.alignment.trim() ? bookData.alignment.trim() : "");
    const chapterCount = bookMeta?.chapterCount || 1;
    const chapterTitles = bookMeta?.chapterTitles || [];

    const hasOriginalGreek = formattedVerses.some((v) => Boolean((v.text ?? "").trim()));
    const result = {
      docId: exactDocId,
      id: exactDocId,
      bookTitle: title,
      canonicalBook: title,
      group: exactCol,
      tradition: "Greek Mythology",
      chapterCount,
      chapterNumber: resolvedChNum,
      chapterTitle: formattedChTitle,
      chapterOriginalTitle: rawChOrigTitle || undefined,
      fumigation: fumigation || undefined,
      chapterTitles: chapterTitles.length > 0 ? chapterTitles : undefined,
      totalVerses: formattedVerses.length,
      verses: formattedVerses,
      introSummary: `${title} — ${formattedChTitle}${rawChOrigTitle ? ` (${rawChOrigTitle})` : ""} (${formattedVerses.length} ${exactCol === "Epics" ? (formattedVerses.length === 1 ? "block" : "blocks") : (formattedVerses.length === 1 ? "verse" : "verses")}).`,
      commentary: [
        translator ? `Translator: ${translator}` : "",
        source ? `Source: ${source}` : "",
        license ? `License: ${license}` : "",
        alignment ? `Alignment: ${alignment}` : ""
      ].filter(Boolean).join(" • "),
      interfaithParallels: [],
      language: hasOriginalGreek ? "Ancient Greek & English" : "English",
      script: hasOriginalGreek ? "Greek" : "Latin",
      translator,
      translationAuthor: translator,
      source,
      license,
      translationLicense: license,
      alignment: alignment || undefined,
      greekText: true,
      hasTranslation: true
    };

    greekMythChapterCache.set(cacheKey, result);
    return result;
  } catch (err) {
    const msg = `Failed to load chapter ${targetChNum} of "${exactDocId}": ${err instanceof Error ? err.message : String(err)}`;
    greekMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }
}

// =============================================================================
// MESOPOTAMIAN MYTHOLOGY DYNAMIC FIRESTORE LOADER
// Path: Holy Scripture Books / Mesopotamian Mythology / {collection} / {docId} / chapters / chapter_{n} / verses / {v}
// Collections: "Creation", "Heroes", "Underworld", "Prayers and Incantations"
// - Loads strictly one chapter's verses at a time (never a whole book)
// - English-only translations; hides empty original `text`
// - Passes `line`, `column`, `section`, and chapter `editor_note` only when non-empty
// - Preserves book `translator`, `source`, `license`, and `coverage` verbatim from Firestore
// =============================================================================

export const MESOPOTAMIAN_MYTHOLOGY_COLLECTIONS = ["Creation", "Heroes", "Underworld", "Prayers and Incantations"] as const;

export interface MesopotamianMythologyBookMeta {
  id: string;
  docId: string;
  title: string;
  collection: string;
  category: string;
  slug?: string;
  number: number;
  translator: string;
  source: string;
  license: string;
  coverage?: string;
  chapterCount: number;
  chapterTitles: string[];
}

const MESOPOTAMIAN_MYTH_LEGACY_CACHE_PREFIX = "mesopotamian_mythology_books_cache";
const MESOPOTAMIAN_SCRIPTURE_CACHE_PREFIXES = [
  "scripture_cache:mesopotamian_myth_",
  "scripture_cached_divisions:mesopotamian_myth_",
  "scripture_fs_cache:mesopotamian_myth_",
  "scripture_fs_cached_divisions:mesopotamian_myth_"
];
let mesopotamianMythLastError: string | null = null;

/**
 * Purges any previously cached Mesopotamian Mythology book list, chapter, or verse entries
 * from sessionStorage and localStorage (including safe storage shims if present).
 */
export function clearMesopotamianMythologyCache(): void {
  if (typeof window === "undefined") return;
  const sessionStores = [window.sessionStorage, (window as any).safeSessionStorage].filter(Boolean);
  for (const store of sessionStores) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (key && key.startsWith(MESOPOTAMIAN_MYTH_LEGACY_CACHE_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) store.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
  const localStores = [window.localStorage, (window as any).safeLocalStorage].filter(Boolean);
  for (const store of localStores) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (key && MESOPOTAMIAN_SCRIPTURE_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix))) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) store.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}

export function getMesopotamianMythologyLastError(): string | null {
  return mesopotamianMythLastError;
}

/**
 * Fetches fresh metadata for all Mesopotamian Mythology books across MESOPOTAMIAN_MYTHOLOGY_COLLECTIONS.
 * Bypasses and clears all caches so re-uploaded Firestore data is always loaded live.
 */
export async function fetchMesopotamianMythologyBooks(): Promise<MesopotamianMythologyBookMeta[]> {
  clearMesopotamianMythologyCache();
  mesopotamianMythLastError = null;
  try {
    const books: MesopotamianMythologyBookMeta[] = [];

    for (const colName of MESOPOTAMIAN_MYTHOLOGY_COLLECTIONS) {
      const colRef = collection(db, "Holy Scripture Books", "Mesopotamian Mythology", colName);
      const snap = await getDocs(colRef);
      for (const d of snap.docs) {
        const data = d.data() || {};
        const chSnap = await getDocs(
          collection(db, "Holy Scripture Books", "Mesopotamian Mythology", colName, d.id, "chapters")
        );
        const sortedChapters = chSnap.docs
          .map((cd) => {
            const cData = cd.data() || {};
            const parsedNum = Number(cData.chapter_number ?? cData.number ?? cd.id.replace(/\D/g, ""));
            return {
              num: Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : 0,
              title: typeof cData.title === "string" ? cData.title.trim() : ""
            };
          })
          .sort((a, b) => a.num - b.num);

        const unitFallback = colName === "Prayers and Incantations" ? "Prayer" : colName === "Underworld" ? "Chapter" : "Tablet";
        const chapterTitles = sortedChapters.map((c) => c.title || `${unitFallback} ${c.num}`);

        books.push({
          id: d.id,
          docId: d.id,
          title: typeof data.title === "string" && data.title ? data.title : d.id,
          collection: colName,
          category: typeof data.category === "string" && data.category ? data.category : colName,
          slug: typeof data.slug === "string" ? data.slug : undefined,
          number: Number(data.number ?? (Array.isArray(data.numbers) ? data.numbers[0] : 999)) || 999,
          translator: typeof data.translator === "string" ? data.translator : "",
          source: typeof data.source === "string" ? data.source : "",
          license: typeof data.license === "string" ? data.license : "",
          coverage: typeof data.coverage === "string" && data.coverage.trim() ? data.coverage.trim() : undefined,
          chapterCount: sortedChapters.length || 1,
          chapterTitles
        });
      }
    }

    books.sort((a, b) => a.number - b.number || a.title.localeCompare(b.title));
    return books;
  } catch (err) {
    const msg = `Failed to load Mesopotamian Mythology books: ${err instanceof Error ? err.message : String(err)}`;
    mesopotamianMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return [];
  }
}

/**
 * Loads strictly ONE fresh chapter of a Mesopotamian Mythology book and its `verses` subcollection.
 * Bypasses all caches and orders verses numerically by `verse_number`.
 * Path: Holy Scripture Books / Mesopotamian Mythology / {collection} / {docId} / chapters / chapter_{n} / verses / {v}
 */
export async function fetchMesopotamianMythologyChapter(
  collectionName: string,
  bookDocId: string,
  chapterNumber: number
): Promise<any | null> {
  const exactCol = String(collectionName || "").trim();
  const exactDocId = String(bookDocId || "").trim();
  const targetChNum = Number(chapterNumber);

  if (!exactCol || !exactDocId || !Number.isFinite(targetChNum) || targetChNum < 1) {
    const msg = `Invalid Mesopotamian Mythology request: collection="${collectionName}", docId="${bookDocId}", chapter="${chapterNumber}".`;
    mesopotamianMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }

  mesopotamianMythLastError = null;
  try {
    const bookSnap = await getDoc(
      doc(db, "Holy Scripture Books", "Mesopotamian Mythology", exactCol, exactDocId)
    );
    if (!bookSnap.exists()) {
      const msg = `Mesopotamian Mythology book "${exactDocId}" was not found in "${exactCol}".`;
      mesopotamianMythLastError = msg;
      console.warn(`[Firestore] ${msg}`);
      return null;
    }
    const bookData = bookSnap.data() || {};

    // Fetch fresh chapter metadata for accurate count and tablet titles
    const chaptersSnap = await getDocs(
      collection(db, "Holy Scripture Books", "Mesopotamian Mythology", exactCol, exactDocId, "chapters")
    );
    const sortedChapters = chaptersSnap.docs
      .map((cd) => {
        const cData = cd.data() || {};
        const parsedNum = Number(cData.chapter_number ?? cData.number ?? cd.id.replace(/\D/g, ""));
        return {
          num: Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : 0,
          title: typeof cData.title === "string" ? cData.title.trim() : ""
        };
      })
      .sort((a, b) => a.num - b.num);
    const chapterCount = sortedChapters.length || 1;
    const unitFallback = exactCol === "Prayers and Incantations" ? "Prayer" : exactCol === "Underworld" ? "Chapter" : "Tablet";
    const chapterTitles = sortedChapters.map((c) => c.title || `${unitFallback} ${c.num}`);

    const chDocRef = doc(
      db,
      "Holy Scripture Books",
      "Mesopotamian Mythology",
      exactCol,
      exactDocId,
      "chapters",
      `chapter_${targetChNum}`
    );
    let chSnap = await getDoc(chDocRef);
    let resolvedChRef = chDocRef;
    if (!chSnap.exists()) {
      const altRef = doc(
        db,
        "Holy Scripture Books",
        "Mesopotamian Mythology",
        exactCol,
        exactDocId,
        "chapters",
        String(targetChNum)
      );
      const altSnap = await getDoc(altRef);
      if (!altSnap.exists()) {
        const msg = `Chapter ${targetChNum} of "${exactDocId}" was not found in Firestore.`;
        mesopotamianMythLastError = msg;
        console.warn(`[Firestore] ${msg}`);
        return null;
      }
      chSnap = altSnap;
      resolvedChRef = altRef;
    }

    const chData = chSnap.data() || {};
    const resolvedChNum = Number(chData.chapter_number ?? chData.number ?? targetChNum);
    const rawChTitle = typeof chData.title === "string" ? chData.title.trim() : "";
    const formattedChTitle = rawChTitle || `${unitFallback} ${resolvedChNum}`;
    const rawEditorNote = typeof chData.editor_note === "string" ? chData.editor_note.trim() : "";

    const versesSnap = await getDocs(collection(resolvedChRef, "verses"));
    const sortedVerses = versesSnap.docs
      .map((vd) => {
        const vData = vd.data() || {};
        const parsedNum = Number(vData.verse_number ?? vData.number ?? vd.id.replace(/\D/g, ""));
        const rawLine = vData.line !== undefined && vData.line !== null ? String(vData.line).trim() : "";
        const rawColumn = vData.column !== undefined && vData.column !== null ? String(vData.column).trim() : "";
        const rawSection = typeof vData.section === "string" ? vData.section.trim() : String(vData.section ?? "").trim();
        const rawText = typeof vData.text === "string" ? vData.text : String(vData.text ?? "");
        const rawTranslation = typeof vData.translation === "string" ? vData.translation : String(vData.translation ?? "");
        return {
          number: Number.isFinite(parsedNum) ? parsedNum : 0,
          line: rawLine || undefined,
          column: rawColumn || undefined,
          section: rawSection || undefined,
          text: rawText.trim() ? rawText : "",
          translation: rawTranslation
        };
      })
      .sort((a, b) => a.number - b.number);

    const formattedVerses = sortedVerses.map((v) => ({
      number: v.number,
      line: v.line,
      column: v.column,
      section: v.section,
      originalText: v.text,
      text: v.text,
      translation: v.translation
    }));

    const title = typeof bookData.title === "string" && bookData.title ? bookData.title : exactDocId;
    const translator = typeof bookData.translator === "string" ? bookData.translator : "";
    const source = typeof bookData.source === "string" ? bookData.source : "";
    const license = typeof bookData.license === "string" ? bookData.license : "";
    const coverage = typeof bookData.coverage === "string" && bookData.coverage.trim() ? bookData.coverage.trim() : undefined;

    return {
      docId: exactDocId,
      id: exactDocId,
      bookTitle: title,
      canonicalBook: title,
      group: exactCol,
      tradition: "Mesopotamian Mythology",
      chapterCount,
      chapterNumber: resolvedChNum,
      chapterTitle: formattedChTitle,
      chapterTitles: chapterTitles.length > 0 ? chapterTitles : undefined,
      editor_note: rawEditorNote || undefined,
      coverage,
      totalVerses: formattedVerses.length,
      verses: formattedVerses,
      introSummary: `${title} — ${formattedChTitle} (${formattedVerses.length} ${formattedVerses.length === 1 ? "line" : "lines"}).`,
      commentary: [
        translator ? `Translator: ${translator}` : "",
        source ? `Source: ${source}` : "",
        license ? `License: ${license}` : "",
        coverage ? `Coverage: ${coverage}` : ""
      ].filter(Boolean).join(" • "),
      interfaithParallels: [],
      language: "English",
      translator,
      translationAuthor: translator,
      source,
      license,
      translationLicense: license,
      mesopotamianText: true,
      hasTranslation: true
    };
  } catch (err) {
    const msg = `Failed to load chapter ${targetChNum} of "${exactDocId}": ${err instanceof Error ? err.message : String(err)}`;
    mesopotamianMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }
}

// =============================================================================
// NORSE MYTHOLOGY DYNAMIC FIRESTORE LOADER
// Path: Holy Scripture Books / Norse Mythology / {collection} / {docId} / chapters / chapter_{n} / verses / {v}
// Collections: "The Eddas"
// - Loads strictly one chapter's verses at a time (never a whole book)
// - Preserves chapter `group`, `title`, `original_title`, and `introduction`
// - Preserves verse `stanza`, `section`, `type`, `text` (Old Norse), `translation`, `note`, and line breaks
// - Preserves book `translator`, `source`, and `license` verbatim from Firestore
// =============================================================================

export const NORSE_MYTHOLOGY_COLLECTIONS = ["The Eddas"] as const;

export interface NorseMythologyChapterMeta {
  number: number;
  title: string;
  originalTitle?: string;
  group: string;
}

export interface NorseMythologyBookMeta {
  id: string;
  docId: string;
  title: string;
  collection: string;
  category: string;
  slug?: string;
  number: number;
  translator: string;
  source: string;
  license: string;
  coverage?: string;
  chapterCount: number;
  chapterTitles: string[];
  chapterGroupLabel: "Part" | "Group";
  chapterGroups: NorseMythologyChapterMeta[];
}

const NORSE_MYTH_BOOKS_CACHE_KEY = "norse_mythology_books_cache_v2";
let norseMythBooksMemoryCache: NorseMythologyBookMeta[] | null = null;
const norseMythChapterMetaCache = new Map<string, { chapterCount: number; chapterTitles: string[]; chapterGroupLabel: "Part" | "Group"; chapterGroups: NorseMythologyChapterMeta[] }>();
let norseMythLastError: string | null = null;

export function getNorseMythologyLastError(): string | null {
  return norseMythLastError;
}

function readNorseBooksFromSession(): NorseMythologyBookMeta[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(NORSE_MYTH_BOOKS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeNorseBooksToSession(books: NorseMythologyBookMeta[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(NORSE_MYTH_BOOKS_CACHE_KEY, JSON.stringify(books));
  } catch {
    // ignore storage quota errors
  }
}

function buildNorseChapterMeta(
  docs: any[],
  fallbackGroup: string
): { chapterCount: number; chapterTitles: string[]; chapterGroupLabel: "Part" | "Group"; chapterGroups: NorseMythologyChapterMeta[] } {
  let usesPart = false;
  let usesGroup = false;
  const sortedChapters: NorseMythologyChapterMeta[] = docs
    .map((cd) => {
      const cData = cd.data() || {};
      const parsedNum = Number(cData.chapter_number ?? cData.number ?? cd.id.replace(/\D/g, ""));
      const num = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : 0;
      const title = typeof cData.title === "string" ? cData.title.trim() : "";
      const originalTitle = typeof cData.original_title === "string" ? cData.original_title.trim() : "";
      const rawGroup = typeof cData.group === "string" ? cData.group.trim() : "";
      const rawPart = typeof cData.part === "string" ? cData.part.trim() : "";
      if (rawGroup) usesGroup = true;
      else if (rawPart) usesPart = true;
      const group = rawGroup || rawPart || fallbackGroup;
      return {
        number: num,
        title: title || `Chapter ${num}`,
        originalTitle: originalTitle || undefined,
        group
      };
    })
    .sort((a, b) => a.number - b.number);

  return {
    chapterCount: sortedChapters.length || 1,
    chapterTitles: sortedChapters.map((c) => c.title),
    chapterGroupLabel: usesPart && !usesGroup ? "Part" : "Group",
    chapterGroups: sortedChapters
  };
}

/**
 * Fetches metadata (NOT verses) for all Norse Mythology books across NORSE_MYTHOLOGY_COLLECTIONS.
 */
export async function fetchNorseMythologyBooks(): Promise<NorseMythologyBookMeta[]> {
  if (norseMythBooksMemoryCache && norseMythBooksMemoryCache.length > 0) {
    return norseMythBooksMemoryCache;
  }
  const sessionCached = readNorseBooksFromSession();
  if (sessionCached) {
    norseMythBooksMemoryCache = sessionCached;
    for (const b of sessionCached) {
      norseMythChapterMetaCache.set(`${b.collection}::${b.docId}`, {
        chapterCount: b.chapterCount,
        chapterTitles: b.chapterTitles,
        chapterGroupLabel: b.chapterGroupLabel || "Group",
        chapterGroups: b.chapterGroups || []
      });
    }
    return sessionCached;
  }

  norseMythLastError = null;
  try {
    const books: NorseMythologyBookMeta[] = [];

    for (const colName of NORSE_MYTHOLOGY_COLLECTIONS) {
      const colRef = collection(db, "Holy Scripture Books", "Norse Mythology", colName);
      const snap = await getDocs(colRef);
      for (const d of snap.docs) {
        const data = d.data() || {};
        const chSnap = await getDocs(
          collection(db, "Holy Scripture Books", "Norse Mythology", colName, d.id, "chapters")
        );
        const meta = buildNorseChapterMeta(chSnap.docs, colName);
        norseMythChapterMetaCache.set(`${colName}::${d.id}`, meta);

        const coverage = typeof data.coverage === "string" ? data.coverage.trim() : "";

        books.push({
          id: d.id,
          docId: d.id,
          title: typeof data.title === "string" && data.title ? data.title : d.id,
          collection: colName,
          category: typeof data.category === "string" && data.category ? data.category : colName,
          slug: typeof data.slug === "string" ? data.slug : undefined,
          number: Number(data.number ?? (Array.isArray(data.numbers) ? data.numbers[0] : 999)) || 999,
          translator: typeof data.translator === "string" ? data.translator : "",
          source: typeof data.source === "string" ? data.source : "",
          license: typeof data.license === "string" ? data.license : "",
          coverage: coverage || undefined,
          chapterCount: meta.chapterCount,
          chapterTitles: meta.chapterTitles,
          chapterGroupLabel: meta.chapterGroupLabel,
          chapterGroups: meta.chapterGroups
        });
      }
    }

    books.sort((a, b) => a.number - b.number || a.title.localeCompare(b.title));
    if (books.length > 0) {
      norseMythBooksMemoryCache = books;
      writeNorseBooksToSession(books);
    }
    return books;
  } catch (err) {
    const msg = `Failed to load Norse Mythology books: ${err instanceof Error ? err.message : String(err)}`;
    norseMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return [];
  }
}

/**
 * Loads strictly ONE chapter of a Norse Mythology book and its `verses` subcollection.
 * Path: Holy Scripture Books / Norse Mythology / {collection} / {docId} / chapters / chapter_{n} / verses / {v}
 */
export async function fetchNorseMythologyChapter(
  collectionName: string,
  bookDocId: string,
  chapterNumber: number
): Promise<any | null> {
  const exactCol = String(collectionName || "").trim();
  const exactDocId = String(bookDocId || "").trim();
  const targetChNum = Number(chapterNumber);

  if (!exactCol || !exactDocId || !Number.isFinite(targetChNum) || targetChNum < 1) {
    const msg = `Invalid Norse Mythology request: collection="${collectionName}", docId="${bookDocId}", chapter="${chapterNumber}".`;
    norseMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }

  norseMythLastError = null;
  try {
    const bookSnap = await getDoc(
      doc(db, "Holy Scripture Books", "Norse Mythology", exactCol, exactDocId)
    );
    if (!bookSnap.exists()) {
      const msg = `Norse Mythology book "${exactDocId}" was not found in "${exactCol}".`;
      norseMythLastError = msg;
      console.warn(`[Firestore] ${msg}`);
      return null;
    }
    const bookData = bookSnap.data() || {};

    let meta = norseMythChapterMetaCache.get(`${exactCol}::${exactDocId}`);
    if (!meta) {
      const chaptersSnap = await getDocs(
        collection(db, "Holy Scripture Books", "Norse Mythology", exactCol, exactDocId, "chapters")
      );
      meta = buildNorseChapterMeta(chaptersSnap.docs, exactCol);
      norseMythChapterMetaCache.set(`${exactCol}::${exactDocId}`, meta);
    }

    const chDocRef = doc(
      db,
      "Holy Scripture Books",
      "Norse Mythology",
      exactCol,
      exactDocId,
      "chapters",
      `chapter_${targetChNum}`
    );
    let chSnap = await getDoc(chDocRef);
    let resolvedChRef = chDocRef;
    if (!chSnap.exists()) {
      const altRef = doc(
        db,
        "Holy Scripture Books",
        "Norse Mythology",
        exactCol,
        exactDocId,
        "chapters",
        String(targetChNum)
      );
      const altSnap = await getDoc(altRef);
      if (!altSnap.exists()) {
        const msg = `Chapter ${targetChNum} of "${exactDocId}" was not found in Firestore.`;
        norseMythLastError = msg;
        console.warn(`[Firestore] ${msg}`);
        return null;
      }
      chSnap = altSnap;
      resolvedChRef = altRef;
    }

    const chData = chSnap.data() || {};
    const resolvedChNum = Number(chData.chapter_number ?? chData.number ?? targetChNum);
    const rawChTitle = typeof chData.title === "string" ? chData.title.trim() : "";
    const formattedChTitle = rawChTitle || `Chapter ${resolvedChNum}`;
    const originalTitle = typeof chData.original_title === "string" ? chData.original_title.trim() : "";
    const rawChGroup = typeof chData.group === "string" ? chData.group.trim() : "";
    const rawChPart = typeof chData.part === "string" ? chData.part.trim() : "";
    const chapterGroup = rawChGroup || rawChPart || exactCol;
    const introduction = typeof chData.introduction === "string" ? chData.introduction : "";

    const versesSnap = await getDocs(collection(resolvedChRef, "verses"));
    let hasAnyOriginalText = false;
    const sortedVerses = versesSnap.docs
      .map((vd) => {
        const vData = vd.data() || {};
        const parsedNum = Number(vData.verse_number ?? vData.number ?? vd.id.replace(/\D/g, ""));
        const rawStanza = vData.stanza !== undefined && vData.stanza !== null ? String(vData.stanza).trim() : "";
        const rawSection = typeof vData.section === "string" ? vData.section.trim() : "";
        const rawType = typeof vData.type === "string" ? vData.type.trim() : "";
        const rawText = typeof vData.text === "string" ? vData.text : String(vData.text ?? "");
        const cleanedText = rawText.trim() ? rawText : "";
        if (cleanedText) hasAnyOriginalText = true;
        const rawTranslation = typeof vData.translation === "string" ? vData.translation : String(vData.translation ?? "");
        const rawNote = typeof vData.note === "string" ? vData.note : "";
        return {
          number: Number.isFinite(parsedNum) ? parsedNum : 0,
          stanza: rawStanza || undefined,
          section: rawSection || undefined,
          type: rawType || undefined,
          text: cleanedText,
          translation: rawTranslation,
          note: rawNote.trim() ? rawNote : undefined
        };
      })
      .sort((a, b) => a.number - b.number);

    const formattedVerses = sortedVerses.map((v) => ({
      number: v.number,
      stanza: v.stanza,
      section: v.section,
      type: v.type,
      originalText: v.text,
      text: v.text,
      translation: v.translation,
      note: v.note
    }));

    const title = typeof bookData.title === "string" && bookData.title ? bookData.title : exactDocId;
    const translator = typeof bookData.translator === "string" ? bookData.translator : "";
    const source = typeof bookData.source === "string" ? bookData.source : "";
    const license = typeof bookData.license === "string" ? bookData.license : "";
    const coverage = typeof bookData.coverage === "string" ? bookData.coverage.trim() : "";

    return {
      docId: exactDocId,
      id: exactDocId,
      bookTitle: title,
      canonicalBook: title,
      group: exactCol,
      chapterGroup,
      chapterGroupLabel: meta.chapterGroupLabel,
      chapterGroups: meta.chapterGroups.length > 0 ? meta.chapterGroups : undefined,
      tradition: "Norse Mythology",
      chapterCount: meta.chapterCount,
      chapterNumber: resolvedChNum,
      chapterTitle: formattedChTitle,
      chapterOriginalTitle: originalTitle && originalTitle !== formattedChTitle ? originalTitle : undefined,
      chapterTitles: meta.chapterTitles.length > 0 ? meta.chapterTitles : undefined,
      intro: introduction.trim() ? introduction : undefined,
      totalVerses: formattedVerses.length,
      verses: formattedVerses,
      introSummary: `${title} — ${formattedChTitle} (${formattedVerses.length} ${formattedVerses.length === 1 ? "entry" : "entries"}).`,
      commentary: [
        translator ? `Translator: ${translator}` : "",
        source ? `Source: ${source}` : "",
        license ? `License: ${license}` : "",
        coverage ? `Coverage: ${coverage}` : ""
      ].filter(Boolean).join(" • "),
      interfaithParallels: [],
      language: hasAnyOriginalText ? "Old Norse & English" : "English",
      translator,
      translationAuthor: translator,
      source,
      license,
      translationLicense: license,
      coverage: coverage || undefined,
      norseText: true,
      hasTranslation: true
    };
  } catch (err) {
    const msg = `Failed to load chapter ${targetChNum} of "${exactDocId}": ${err instanceof Error ? err.message : String(err)}`;
    norseMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }
}

// =============================================================================
// WORLD MYTHOLOGY & EPICS DYNAMIC FIRESTORE LOADER
// Path: Holy Scripture Books / World Mythology & Epics / {collection} / {docId} / chapters / chapter_{n} / verses / {v}
// Collections: "Shinto"
// - Loads strictly one chapter's verses at a time (never a whole book)
// - Groups chapters by `volume` (or `part`/`group`) and preserves `title` verbatim
// - Hides empty original `text`; preserves `translation`, collapsible `note`, and `latin` flag
// - Preserves book `translator`, `source`, and `license` verbatim from Firestore
// =============================================================================

export const WORLD_MYTHOLOGY_COLLECTIONS = ["Shinto"] as const;

export interface WorldMythologyChapterMeta {
  number: number;
  title: string;
  group: string;
}

export interface WorldMythologyBookMeta {
  id: string;
  docId: string;
  title: string;
  collection: string;
  category: string;
  slug?: string;
  number: number;
  translator: string;
  source: string;
  license: string;
  chapterCount: number;
  chapterTitles: string[];
  chapterGroupLabel: "Volume" | "Part" | "Group";
  chapterGroups: WorldMythologyChapterMeta[];
}

const WORLD_MYTH_BOOKS_CACHE_KEY = "world_mythology_epics_books_cache_v1";
let worldMythBooksMemoryCache: WorldMythologyBookMeta[] | null = null;
const worldMythChapterMetaCache = new Map<
  string,
  { chapterCount: number; chapterTitles: string[]; chapterGroupLabel: "Volume" | "Part" | "Group"; chapterGroups: WorldMythologyChapterMeta[] }
>();
let worldMythLastError: string | null = null;

export function getWorldMythologyLastError(): string | null {
  return worldMythLastError;
}

function readWorldMythBooksFromSession(): WorldMythologyBookMeta[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(WORLD_MYTH_BOOKS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeWorldMythBooksToSession(books: WorldMythologyBookMeta[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(WORLD_MYTH_BOOKS_CACHE_KEY, JSON.stringify(books));
  } catch {
    // ignore storage quota errors
  }
}

function buildWorldMythChapterMeta(
  docs: any[],
  fallbackGroup: string
): { chapterCount: number; chapterTitles: string[]; chapterGroupLabel: "Volume" | "Part" | "Group"; chapterGroups: WorldMythologyChapterMeta[] } {
  let usesVolume = false;
  let usesPart = false;
  let usesGroup = false;
  const sortedChapters: WorldMythologyChapterMeta[] = docs
    .map((cd) => {
      const cData = cd.data() || {};
      const parsedNum = Number(cData.chapter_number ?? cData.number ?? cd.id.replace(/\D/g, ""));
      const num = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : 0;
      const title = typeof cData.title === "string" ? cData.title.trim() : "";
      const rawVolume = typeof cData.volume === "string" ? cData.volume.trim() : "";
      const rawPart = typeof cData.part === "string" ? cData.part.trim() : "";
      const rawGroup = typeof cData.group === "string" ? cData.group.trim() : "";
      if (rawVolume) usesVolume = true;
      else if (rawPart) usesPart = true;
      else if (rawGroup) usesGroup = true;
      const group = rawVolume || rawPart || rawGroup || fallbackGroup;
      return {
        number: num,
        title: title || `Chapter ${num}`,
        group
      };
    })
    .sort((a, b) => a.number - b.number);

  const chapterGroupLabel: "Volume" | "Part" | "Group" =
    usesVolume ? "Volume" : usesPart && !usesGroup ? "Part" : "Group";

  return {
    chapterCount: sortedChapters.length || 1,
    chapterTitles: sortedChapters.map((c) => c.title),
    chapterGroupLabel,
    chapterGroups: sortedChapters
  };
}

/**
 * Fetches metadata (NOT verses) for all World Mythology & Epics books across WORLD_MYTHOLOGY_COLLECTIONS.
 */
export async function fetchWorldMythologyBooks(): Promise<WorldMythologyBookMeta[]> {
  if (worldMythBooksMemoryCache && worldMythBooksMemoryCache.length > 0) {
    return worldMythBooksMemoryCache;
  }
  const sessionCached = readWorldMythBooksFromSession();
  if (sessionCached) {
    worldMythBooksMemoryCache = sessionCached;
    for (const b of sessionCached) {
      worldMythChapterMetaCache.set(`${b.collection}::${b.docId}`, {
        chapterCount: b.chapterCount,
        chapterTitles: b.chapterTitles,
        chapterGroupLabel: b.chapterGroupLabel || "Volume",
        chapterGroups: b.chapterGroups || []
      });
    }
    return sessionCached;
  }

  worldMythLastError = null;
  try {
    const books: WorldMythologyBookMeta[] = [];

    for (const colName of WORLD_MYTHOLOGY_COLLECTIONS) {
      const colRef = collection(db, "Holy Scripture Books", "World Mythology & Epics", colName);
      const snap = await getDocs(colRef);
      for (const d of snap.docs) {
        const data = d.data() || {};
        const chSnap = await getDocs(
          collection(db, "Holy Scripture Books", "World Mythology & Epics", colName, d.id, "chapters")
        );
        const meta = buildWorldMythChapterMeta(chSnap.docs, colName);
        worldMythChapterMetaCache.set(`${colName}::${d.id}`, meta);

        books.push({
          id: d.id,
          docId: d.id,
          title: typeof data.title === "string" && data.title ? data.title : d.id,
          collection: colName,
          category: typeof data.category === "string" && data.category ? data.category : colName,
          slug: typeof data.slug === "string" ? data.slug : undefined,
          number: Number(data.number ?? (Array.isArray(data.numbers) ? data.numbers[0] : 999)) || 999,
          translator: typeof data.translator === "string" ? data.translator : "",
          source: typeof data.source === "string" ? data.source : "",
          license: typeof data.license === "string" ? data.license : "",
          chapterCount: meta.chapterCount,
          chapterTitles: meta.chapterTitles,
          chapterGroupLabel: meta.chapterGroupLabel,
          chapterGroups: meta.chapterGroups
        });
      }
    }

    books.sort((a, b) => a.number - b.number || a.title.localeCompare(b.title));
    if (books.length > 0) {
      worldMythBooksMemoryCache = books;
      writeWorldMythBooksToSession(books);
    }
    return books;
  } catch (err) {
    const msg = `Failed to load World Mythology & Epics books: ${err instanceof Error ? err.message : String(err)}`;
    worldMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return [];
  }
}

/**
 * Loads strictly ONE chapter of a World Mythology & Epics book and its `verses` subcollection.
 * Path: Holy Scripture Books / World Mythology & Epics / {collection} / {docId} / chapters / chapter_{n} / verses / {v}
 */
export async function fetchWorldMythologyChapter(
  collectionName: string,
  bookDocId: string,
  chapterNumber: number
): Promise<any | null> {
  const exactCol = String(collectionName || "").trim();
  const exactDocId = String(bookDocId || "").trim();
  const targetChNum = Number(chapterNumber);

  if (!exactCol || !exactDocId || !Number.isFinite(targetChNum) || targetChNum < 1) {
    const msg = `Invalid World Mythology & Epics request: collection="${collectionName}", docId="${bookDocId}", chapter="${chapterNumber}".`;
    worldMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }

  worldMythLastError = null;
  try {
    const bookSnap = await getDoc(
      doc(db, "Holy Scripture Books", "World Mythology & Epics", exactCol, exactDocId)
    );
    if (!bookSnap.exists()) {
      const msg = `World Mythology & Epics book "${exactDocId}" was not found in "${exactCol}".`;
      worldMythLastError = msg;
      console.warn(`[Firestore] ${msg}`);
      return null;
    }
    const bookData = bookSnap.data() || {};

    let meta = worldMythChapterMetaCache.get(`${exactCol}::${exactDocId}`);
    if (!meta) {
      const chaptersSnap = await getDocs(
        collection(db, "Holy Scripture Books", "World Mythology & Epics", exactCol, exactDocId, "chapters")
      );
      meta = buildWorldMythChapterMeta(chaptersSnap.docs, exactCol);
      worldMythChapterMetaCache.set(`${exactCol}::${exactDocId}`, meta);
    }

    const chDocRef = doc(
      db,
      "Holy Scripture Books",
      "World Mythology & Epics",
      exactCol,
      exactDocId,
      "chapters",
      `chapter_${targetChNum}`
    );
    let chSnap = await getDoc(chDocRef);
    let resolvedChRef = chDocRef;
    if (!chSnap.exists()) {
      const altRef = doc(
        db,
        "Holy Scripture Books",
        "World Mythology & Epics",
        exactCol,
        exactDocId,
        "chapters",
        String(targetChNum)
      );
      const altSnap = await getDoc(altRef);
      if (!altSnap.exists()) {
        const msg = `Chapter ${targetChNum} of "${exactDocId}" was not found in Firestore.`;
        worldMythLastError = msg;
        console.warn(`[Firestore] ${msg}`);
        return null;
      }
      chSnap = altSnap;
      resolvedChRef = altRef;
    }

    const chData = chSnap.data() || {};
    const resolvedChNum = Number(chData.chapter_number ?? chData.number ?? targetChNum);
    const rawChTitle = typeof chData.title === "string" ? chData.title.trim() : "";
    const formattedChTitle = rawChTitle || `Chapter ${resolvedChNum}`;
    const rawVolume = typeof chData.volume === "string" ? chData.volume.trim() : "";
    const rawPart = typeof chData.part === "string" ? chData.part.trim() : "";
    const rawGroup = typeof chData.group === "string" ? chData.group.trim() : "";
    const chapterGroup = rawVolume || rawPart || rawGroup || exactCol;

    const versesSnap = await getDocs(collection(resolvedChRef, "verses"));
    let hasAnyOriginalText = false;
    const sortedVerses = versesSnap.docs
      .map((vd) => {
        const vData = vd.data() || {};
        const parsedNum = Number(vData.verse_number ?? vData.number ?? vd.id.replace(/\D/g, ""));
        const rawText = typeof vData.text === "string" ? vData.text : String(vData.text ?? "");
        const cleanedText = rawText.trim() ? rawText : "";
        if (cleanedText) hasAnyOriginalText = true;
        const rawTranslation = typeof vData.translation === "string" ? vData.translation : String(vData.translation ?? "");
        const rawNote = typeof vData.note === "string" ? vData.note : "";
        return {
          number: Number.isFinite(parsedNum) ? parsedNum : 0,
          text: cleanedText,
          translation: rawTranslation,
          note: rawNote.trim() ? rawNote : undefined,
          latin: vData.latin === true
        };
      })
      .sort((a, b) => a.number - b.number);

    const formattedVerses = sortedVerses.map((v) => ({
      number: v.number,
      originalText: v.text,
      text: v.text,
      translation: v.translation,
      note: v.note,
      latin: v.latin
    }));

    const title = typeof bookData.title === "string" && bookData.title ? bookData.title : exactDocId;
    const translator = typeof bookData.translator === "string" ? bookData.translator : "";
    const source = typeof bookData.source === "string" ? bookData.source : "";
    const license = typeof bookData.license === "string" ? bookData.license : "";

    return {
      docId: exactDocId,
      id: exactDocId,
      bookTitle: title,
      canonicalBook: title,
      group: exactCol,
      chapterGroup,
      chapterGroupLabel: meta.chapterGroupLabel,
      chapterGroups: meta.chapterGroups.length > 0 ? meta.chapterGroups : undefined,
      tradition: "World Mythology & Epics",
      chapterCount: meta.chapterCount,
      chapterNumber: resolvedChNum,
      chapterTitle: formattedChTitle,
      chapterTitles: meta.chapterTitles.length > 0 ? meta.chapterTitles : undefined,
      totalVerses: formattedVerses.length,
      verses: formattedVerses,
      introSummary: `${title} — ${formattedChTitle} (${formattedVerses.length} ${formattedVerses.length === 1 ? "passage" : "passages"}).`,
      commentary: [
        translator ? `Translator: ${translator}` : "",
        source ? `Source: ${source}` : "",
        license ? `License: ${license}` : ""
      ].filter(Boolean).join(" • "),
      interfaithParallels: [],
      language: hasAnyOriginalText ? "Original & English" : "English",
      translator,
      translationAuthor: translator,
      source,
      license,
      translationLicense: license,
      worldMythText: true,
      hasTranslation: true
    };
  } catch (err) {
    const msg = `Failed to load chapter ${targetChNum} of "${exactDocId}": ${err instanceof Error ? err.message : String(err)}`;
    worldMythLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }
}

export const TAOISM_COLLECTIONS = ["Scriptures"] as const;

export interface TaoismChapterMeta {
  number: number;
  title: string;
  group: string;
}

export interface TaoismBookMeta {
  id: string;
  docId: string;
  title: string;
  collection: string;
  category: string;
  slug?: string;
  number: number;
  translator: string;
  source: string;
  license: string;
  chapterCount: number;
  chapterTitles: string[];
  chapterGroupLabel: "Part" | "Volume" | "Group";
  chapterGroups: TaoismChapterMeta[];
}

const TAOISM_BOOKS_CACHE_KEY = "taoism_books_cache_v1";
let taoismBooksMemoryCache: TaoismBookMeta[] | null = null;
const taoismChapterMetaCache = new Map<
  string,
  { chapterCount: number; chapterTitles: string[]; chapterGroupLabel: "Part" | "Volume" | "Group"; chapterGroups: TaoismChapterMeta[] }
>();
let taoismLastError: string | null = null;

export function getTaoismLastError(): string | null {
  return taoismLastError;
}

function readTaoismBooksFromSession(): TaoismBookMeta[] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(TAOISM_BOOKS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeTaoismBooksToSession(books: TaoismBookMeta[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(TAOISM_BOOKS_CACHE_KEY, JSON.stringify(books));
  } catch {
    // ignore storage quota errors
  }
}

function buildTaoismChapterMeta(
  docs: any[],
  fallbackGroup: string
): { chapterCount: number; chapterTitles: string[]; chapterGroupLabel: "Part" | "Volume" | "Group"; chapterGroups: TaoismChapterMeta[] } {
  let usesPart = false;
  let usesVolume = false;
  const sortedChapters: TaoismChapterMeta[] = docs
    .map((cd) => {
      const cData = cd.data() || {};
      const parsedNum = Number(cData.chapter_number ?? cData.number ?? cd.id.replace(/\D/g, ""));
      const num = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : 0;
      const title = typeof cData.title === "string" ? cData.title.trim() : "";
      const rawPart = typeof cData.part === "string" ? cData.part.trim() : "";
      const rawVolume = typeof cData.volume === "string" ? cData.volume.trim() : "";
      const rawGroup = typeof cData.group === "string" ? cData.group.trim() : "";
      if (rawPart) usesPart = true;
      else if (rawVolume) usesVolume = true;
      const group = rawPart || rawVolume || rawGroup || fallbackGroup;
      return {
        number: num,
        title: title || `Chapter ${num}`,
        group
      };
    })
    .sort((a, b) => a.number - b.number);

  const chapterGroupLabel: "Part" | "Volume" | "Group" =
    usesPart ? "Part" : usesVolume ? "Volume" : "Group";

  return {
    chapterCount: sortedChapters.length || 1,
    chapterTitles: sortedChapters.map((c) => c.title),
    chapterGroupLabel,
    chapterGroups: sortedChapters
  };
}

/**
 * Fetches metadata (NOT verses) for all Taoism books across TAOISM_COLLECTIONS.
 */
export async function fetchTaoismBooks(): Promise<TaoismBookMeta[]> {
  if (taoismBooksMemoryCache && taoismBooksMemoryCache.length > 0) {
    return taoismBooksMemoryCache;
  }
  const sessionCached = readTaoismBooksFromSession();
  if (sessionCached) {
    taoismBooksMemoryCache = sessionCached;
    for (const b of sessionCached) {
      taoismChapterMetaCache.set(`${b.collection}::${b.docId}`, {
        chapterCount: b.chapterCount,
        chapterTitles: b.chapterTitles,
        chapterGroupLabel: b.chapterGroupLabel || "Part",
        chapterGroups: b.chapterGroups || []
      });
    }
    return sessionCached;
  }

  taoismLastError = null;
  try {
    const books: TaoismBookMeta[] = [];

    for (const colName of TAOISM_COLLECTIONS) {
      const colRef = collection(db, "Holy Scripture Books", "Taoism", colName);
      const snap = await getDocs(colRef);
      for (const d of snap.docs) {
        const data = d.data() || {};
        const chSnap = await getDocs(
          collection(db, "Holy Scripture Books", "Taoism", colName, d.id, "chapters")
        );
        const meta = buildTaoismChapterMeta(chSnap.docs, colName);
        taoismChapterMetaCache.set(`${colName}::${d.id}`, meta);

        books.push({
          id: d.id,
          docId: d.id,
          title: typeof data.title === "string" && data.title ? data.title : d.id,
          collection: colName,
          category: typeof data.category === "string" && data.category ? data.category : colName,
          slug: typeof data.slug === "string" ? data.slug : undefined,
          number: Number(data.number ?? (Array.isArray(data.numbers) ? data.numbers[0] : 999)) || 999,
          translator: typeof data.translator === "string" ? data.translator : "",
          source: typeof data.source === "string" ? data.source : "",
          license: typeof data.license === "string" ? data.license : "",
          chapterCount: meta.chapterCount,
          chapterTitles: meta.chapterTitles,
          chapterGroupLabel: meta.chapterGroupLabel,
          chapterGroups: meta.chapterGroups
        });
      }
    }

    books.sort((a, b) => a.number - b.number || a.title.localeCompare(b.title));
    if (books.length > 0) {
      taoismBooksMemoryCache = books;
      writeTaoismBooksToSession(books);
    }
    return books;
  } catch (err) {
    const msg = `Failed to load Taoism books: ${err instanceof Error ? err.message : String(err)}`;
    taoismLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return [];
  }
}

/**
 * Loads strictly ONE chapter of a Taoism book and its `verses` subcollection.
 * Path: Holy Scripture Books / Taoism / {collection} / {docId} / chapters / chapter_{n} / verses / {v}
 */
export async function fetchTaoismChapter(
  collectionName: string,
  bookDocId: string,
  chapterNumber: number
): Promise<any | null> {
  const exactCol = String(collectionName || "").trim();
  const exactDocId = String(bookDocId || "").trim();
  const targetChNum = Number(chapterNumber);

  if (!exactCol || !exactDocId || !Number.isFinite(targetChNum) || targetChNum < 1) {
    const msg = `Invalid Taoism request: collection="${collectionName}", docId="${bookDocId}", chapter="${chapterNumber}".`;
    taoismLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }

  taoismLastError = null;
  try {
    const bookSnap = await getDoc(
      doc(db, "Holy Scripture Books", "Taoism", exactCol, exactDocId)
    );
    if (!bookSnap.exists()) {
      const msg = `Taoism book "${exactDocId}" was not found in "${exactCol}".`;
      taoismLastError = msg;
      console.warn(`[Firestore] ${msg}`);
      return null;
    }
    const bookData = bookSnap.data() || {};

    let meta = taoismChapterMetaCache.get(`${exactCol}::${exactDocId}`);
    if (!meta) {
      const chaptersSnap = await getDocs(
        collection(db, "Holy Scripture Books", "Taoism", exactCol, exactDocId, "chapters")
      );
      meta = buildTaoismChapterMeta(chaptersSnap.docs, exactCol);
      taoismChapterMetaCache.set(`${exactCol}::${exactDocId}`, meta);
    }

    const chDocRef = doc(
      db,
      "Holy Scripture Books",
      "Taoism",
      exactCol,
      exactDocId,
      "chapters",
      `chapter_${targetChNum}`
    );
    let chSnap = await getDoc(chDocRef);
    let resolvedChRef = chDocRef;
    if (!chSnap.exists()) {
      const altRef = doc(
        db,
        "Holy Scripture Books",
        "Taoism",
        exactCol,
        exactDocId,
        "chapters",
        String(targetChNum)
      );
      const altSnap = await getDoc(altRef);
      if (!altSnap.exists()) {
        const msg = `Chapter ${targetChNum} of "${exactDocId}" was not found in Firestore.`;
        taoismLastError = msg;
        console.warn(`[Firestore] ${msg}`);
        return null;
      }
      chSnap = altSnap;
      resolvedChRef = altRef;
    }

    const chData = chSnap.data() || {};
    const resolvedChNum = Number(chData.chapter_number ?? chData.number ?? targetChNum);
    const rawChTitle = typeof chData.title === "string" ? chData.title.trim() : "";
    const formattedChTitle = rawChTitle || `Chapter ${resolvedChNum}`;
    const rawPart = typeof chData.part === "string" ? chData.part.trim() : "";
    const rawVolume = typeof chData.volume === "string" ? chData.volume.trim() : "";
    const rawGroup = typeof chData.group === "string" ? chData.group.trim() : "";
    const chapterGroup = rawPart || rawVolume || rawGroup || exactCol;

    const versesSnap = await getDocs(collection(resolvedChRef, "verses"));
    let hasAnyOriginalText = false;
    const sortedVerses = versesSnap.docs
      .map((vd) => {
        const vData = vd.data() || {};
        const parsedNum = Number(vData.verse_number ?? vData.number ?? vd.id.replace(/\D/g, ""));
        const rawText = typeof vData.text === "string" ? vData.text : String(vData.text ?? "");
        const cleanedText = rawText.trim() ? rawText : "";
        if (cleanedText) hasAnyOriginalText = true;
        const rawTranslation = typeof vData.translation === "string" ? vData.translation : String(vData.translation ?? "");
        const rawNote = typeof vData.note === "string" ? vData.note : "";
        return {
          number: Number.isFinite(parsedNum) ? parsedNum : 0,
          text: cleanedText,
          translation: rawTranslation,
          note: rawNote.trim() ? rawNote : undefined
        };
      })
      .sort((a, b) => a.number - b.number);

    const formattedVerses = sortedVerses.map((v) => ({
      number: v.number,
      originalText: v.text,
      text: v.text,
      translation: v.translation,
      note: v.note
    }));

    const title = typeof bookData.title === "string" && bookData.title ? bookData.title : exactDocId;
    const translator = typeof bookData.translator === "string" ? bookData.translator : "";
    const source = typeof bookData.source === "string" ? bookData.source : "";
    const license = typeof bookData.license === "string" ? bookData.license : "";

    return {
      docId: exactDocId,
      id: exactDocId,
      bookTitle: title,
      canonicalBook: title,
      group: exactCol,
      chapterGroup,
      chapterGroupLabel: meta.chapterGroupLabel,
      chapterGroups: meta.chapterGroups.length > 0 ? meta.chapterGroups : undefined,
      tradition: "Taoism",
      chapterCount: meta.chapterCount,
      chapterNumber: resolvedChNum,
      chapterTitle: formattedChTitle,
      chapterTitles: meta.chapterTitles.length > 0 ? meta.chapterTitles : undefined,
      totalVerses: formattedVerses.length,
      verses: formattedVerses,
      introSummary: `${title} — ${formattedChTitle} (${formattedVerses.length} ${formattedVerses.length === 1 ? "passage" : "passages"}).`,
      commentary: [
        translator ? `Translator: ${translator}` : "",
        source ? `Source: ${source}` : "",
        license ? `License: ${license}` : ""
      ].filter(Boolean).join(" • "),
      interfaithParallels: [],
      language: hasAnyOriginalText ? "Original & English" : "English",
      translator,
      translationAuthor: translator,
      source,
      license,
      translationLicense: license,
      taoismText: true,
      hasTranslation: true
    };
  } catch (err) {
    const msg = `Failed to load chapter ${targetChNum} of "${exactDocId}": ${err instanceof Error ? err.message : String(err)}`;
    taoismLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }
}

export const EGYPTIAN_MYTHOLOGY_COLLECTIONS = ["Funerary Texts", "Legends and Sacred Texts"] as const;

export interface EgyptianChapterMeta {
  number: number;
  title: string;
  translator?: string;
  egyptian_chapter?: string;
}

export interface EgyptianMythologyBookMeta {
  id: string;
  docId: string;
  title: string;
  collection: string;
  category: string;
  slug?: string;
  number: number;
  translator: string;
  source: string;
  license: string;
  chapterCount: number;
  chapterTitles: string[];
  chapters: EgyptianChapterMeta[];
}

const EGYPTIAN_BOOKS_CACHE_KEY = "egyptian_myth_books_cache_v2";
let egyptianBooksMemoryCache: EgyptianMythologyBookMeta[] | null = null;
const egyptianChapterMetaCache = new Map<
  string,
  { chapterCount: number; chapterTitles: string[]; chapters: EgyptianChapterMeta[] }
>();
let egyptianLastError: string | null = null;

export function getEgyptianLastError(): string | null {
  return egyptianLastError;
}

function readEgyptianBooksFromSession(): EgyptianMythologyBookMeta[] | null {
  if (typeof window === "undefined") return null;
  try {
    window.sessionStorage.removeItem("egyptian_myth_books_cache_v1");
    const raw = window.sessionStorage.getItem(EGYPTIAN_BOOKS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeEgyptianBooksToSession(books: EgyptianMythologyBookMeta[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(EGYPTIAN_BOOKS_CACHE_KEY, JSON.stringify(books));
  } catch {
    // ignore storage quota errors
  }
}

function buildEgyptianChapterMeta(
  docs: any[]
): { chapterCount: number; chapterTitles: string[]; chapters: EgyptianChapterMeta[] } {
  const sortedChapters: EgyptianChapterMeta[] = docs
    .map((cd) => {
      const cData = cd.data() || {};
      const parsedNum = Number(cData.chapter_number ?? cData.number ?? cd.id.replace(/\D/g, ""));
      const num = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : 0;
      const title = typeof cData.title === "string" ? cData.title.trim() : "";
      const translator = typeof cData.translator === "string" ? cData.translator.trim() : "";
      const egyptianChapter = typeof cData.egyptian_chapter === "string" ? cData.egyptian_chapter.trim() : "";
      return {
        number: num,
        title: title || `Chapter ${num}`,
        translator: translator || undefined,
        egyptian_chapter: egyptianChapter || undefined
      };
    })
    .sort((a, b) => a.number - b.number);

  return {
    chapterCount: sortedChapters.length || 1,
    chapterTitles: sortedChapters.map((c) => c.title),
    chapters: sortedChapters
  };
}

/**
 * Fetches metadata (NOT verses) for all Egyptian Mythology books across EGYPTIAN_MYTHOLOGY_COLLECTIONS.
 */
export async function fetchEgyptianMythologyBooks(): Promise<EgyptianMythologyBookMeta[]> {
  if (egyptianBooksMemoryCache && egyptianBooksMemoryCache.length > 0) {
    return egyptianBooksMemoryCache;
  }
  const sessionCached = readEgyptianBooksFromSession();
  if (sessionCached) {
    egyptianBooksMemoryCache = sessionCached;
    for (const b of sessionCached) {
      egyptianChapterMetaCache.set(`${b.collection}::${b.docId}`, {
        chapterCount: b.chapterCount,
        chapterTitles: b.chapterTitles,
        chapters: b.chapters || []
      });
    }
    return sessionCached;
  }

  egyptianLastError = null;
  try {
    const books: EgyptianMythologyBookMeta[] = [];

    for (const colName of EGYPTIAN_MYTHOLOGY_COLLECTIONS) {
      const colRef = collection(db, "Holy Scripture Books", "Egyptian Mythology", colName);
      const snap = await getDocs(colRef);
      for (const d of snap.docs) {
        const data = d.data() || {};
        const chSnap = await getDocs(
          collection(db, "Holy Scripture Books", "Egyptian Mythology", colName, d.id, "chapters")
        );
        const meta = buildEgyptianChapterMeta(chSnap.docs);
        egyptianChapterMetaCache.set(`${colName}::${d.id}`, meta);

        books.push({
          id: d.id,
          docId: d.id,
          title: typeof data.title === "string" && data.title ? data.title : d.id,
          collection: colName,
          category: typeof data.category === "string" && data.category ? data.category : colName,
          slug: typeof data.slug === "string" ? data.slug : undefined,
          number: Number(data.number ?? (Array.isArray(data.numbers) ? data.numbers[0] : 999)) || 999,
          translator: typeof data.translator === "string" ? data.translator : "",
          source: typeof data.source === "string" ? data.source : "",
          license: typeof data.license === "string" ? data.license : "",
          chapterCount: meta.chapterCount,
          chapterTitles: meta.chapterTitles,
          chapters: meta.chapters
        });
      }
    }

    books.sort((a, b) => a.number - b.number || a.title.localeCompare(b.title));
    if (books.length > 0) {
      egyptianBooksMemoryCache = books;
      writeEgyptianBooksToSession(books);
    }
    return books;
  } catch (err) {
    const msg = `Failed to load Egyptian Mythology books: ${err instanceof Error ? err.message : String(err)}`;
    egyptianLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return [];
  }
}

/**
 * Loads strictly ONE chapter of an Egyptian Mythology book and its `verses` subcollection.
 * Path: Holy Scripture Books / Egyptian Mythology / {collection} / {docId} / chapters / chapter_{n} / verses / {v}
 */
export async function fetchEgyptianMythologyChapter(
  collectionName: string,
  bookDocId: string,
  chapterNumber: number
): Promise<any | null> {
  const exactCol = String(collectionName || "").trim();
  const exactDocId = String(bookDocId || "").trim();
  const targetChNum = Number(chapterNumber);

  if (!exactCol || !exactDocId || !Number.isFinite(targetChNum) || targetChNum < 1) {
    const msg = `Invalid Egyptian Mythology request: collection="${collectionName}", docId="${bookDocId}", chapter="${chapterNumber}".`;
    egyptianLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }

  egyptianLastError = null;
  try {
    const bookSnap = await getDoc(
      doc(db, "Holy Scripture Books", "Egyptian Mythology", exactCol, exactDocId)
    );
    if (!bookSnap.exists()) {
      const msg = `Egyptian Mythology book "${exactDocId}" was not found in "${exactCol}".`;
      egyptianLastError = msg;
      console.warn(`[Firestore] ${msg}`);
      return null;
    }
    const bookData = bookSnap.data() || {};

    let meta = egyptianChapterMetaCache.get(`${exactCol}::${exactDocId}`);
    if (!meta) {
      const chaptersSnap = await getDocs(
        collection(db, "Holy Scripture Books", "Egyptian Mythology", exactCol, exactDocId, "chapters")
      );
      meta = buildEgyptianChapterMeta(chaptersSnap.docs);
      egyptianChapterMetaCache.set(`${exactCol}::${exactDocId}`, meta);
    }

    const chDocRef = doc(
      db,
      "Holy Scripture Books",
      "Egyptian Mythology",
      exactCol,
      exactDocId,
      "chapters",
      `chapter_${targetChNum}`
    );
    let chSnap = await getDoc(chDocRef);
    let resolvedChRef = chDocRef;
    if (!chSnap.exists()) {
      const altRef = doc(
        db,
        "Holy Scripture Books",
        "Egyptian Mythology",
        exactCol,
        exactDocId,
        "chapters",
        String(targetChNum)
      );
      const altSnap = await getDoc(altRef);
      if (!altSnap.exists()) {
        const msg = `Chapter ${targetChNum} of "${exactDocId}" was not found in Firestore.`;
        egyptianLastError = msg;
        console.warn(`[Firestore] ${msg}`);
        return null;
      }
      chSnap = altSnap;
      resolvedChRef = altRef;
    }

    const chData = chSnap.data() || {};
    const resolvedChNum = Number(chData.chapter_number ?? chData.number ?? targetChNum);
    const rawChTitle = typeof chData.title === "string" ? chData.title.trim() : "";
    const formattedChTitle = rawChTitle || `Chapter ${resolvedChNum}`;
    const chTranslator = typeof chData.translator === "string" ? chData.translator.trim() : "";
    const bookTranslator = typeof bookData.translator === "string" ? bookData.translator.trim() : "";
    const resolvedTranslator = chTranslator || bookTranslator;

    const versesSnap = await getDocs(collection(resolvedChRef, "verses"));
    let hasAnyOriginalText = false;
    const sortedVerses = versesSnap.docs
      .map((vd) => {
        const vData = vd.data() || {};
        const parsedNum = Number(vData.verse_number ?? vData.number ?? vd.id.replace(/\D/g, ""));
        const rawText = typeof vData.text === "string" ? vData.text : String(vData.text ?? "");
        const cleanedText = rawText.trim() ? rawText : "";
        if (cleanedText) hasAnyOriginalText = true;
        const rawTranslation = typeof vData.translation === "string" ? vData.translation : String(vData.translation ?? "");
        const rawSection = typeof vData.section === "string" ? vData.section.trim() : "";
        const rawNote = typeof vData.note === "string" ? vData.note : "";
        return {
          number: Number.isFinite(parsedNum) ? parsedNum : 0,
          text: cleanedText,
          translation: rawTranslation,
          section: rawSection || undefined,
          note: rawNote.trim() ? rawNote : undefined
        };
      })
      .sort((a, b) => a.number - b.number);

    const formattedVerses = sortedVerses.map((v) => ({
      number: v.number,
      originalText: v.text,
      text: v.text,
      translation: v.translation,
      section: v.section,
      note: v.note
    }));

    const title = typeof bookData.title === "string" && bookData.title ? bookData.title : exactDocId;
    const source = typeof bookData.source === "string" ? bookData.source : "";
    const license = typeof bookData.license === "string" ? bookData.license : "";

    return {
      docId: exactDocId,
      id: exactDocId,
      bookTitle: title,
      canonicalBook: title,
      group: exactCol,
      tradition: "Egyptian Mythology",
      chapterCount: meta.chapterCount,
      chapterNumber: resolvedChNum,
      chapterTitle: formattedChTitle,
      chapterTitles: meta.chapterTitles.length > 0 ? meta.chapterTitles : undefined,
      totalVerses: formattedVerses.length,
      verses: formattedVerses,
      introSummary: `${title} — ${formattedChTitle} (${formattedVerses.length} ${formattedVerses.length === 1 ? "passage" : "passages"}).`,
      commentary: [
        resolvedTranslator ? `Translator: ${resolvedTranslator}` : "",
        source ? `Source: ${source}` : "",
        license ? `License: ${license}` : ""
      ].filter(Boolean).join(" • "),
      interfaithParallels: [],
      language: hasAnyOriginalText ? "Original & English" : "English",
      translator: resolvedTranslator,
      translationAuthor: resolvedTranslator,
      source,
      license,
      translationLicense: license,
      egyptianText: true,
      hasTranslation: true
    };
  } catch (err) {
    const msg = `Failed to load chapter ${targetChNum} of "${exactDocId}": ${err instanceof Error ? err.message : String(err)}`;
    egyptianLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }
}

export const ZOROASTRIANISM_COLLECTIONS = ["Gathas", "Liturgy", "Vendidad", "Yashts and Prayers"] as const;

export interface ZoroastrianChapterMeta {
  number: number;
  title: string;
  group?: string;
}

export interface ZoroastrianBookMeta {
  id: string;
  docId: string;
  title: string;
  collection: string;
  category: string;
  slug?: string;
  number: number;
  translator: string;
  source: string;
  license: string;
  introduction?: string;
  introduction_by?: string;
  chapterCount: number;
  chapterTitles: string[];
  chapterGroupLabel?: "Part" | "Volume" | "Group";
  chapterGroups?: { number: number; title: string; group: string }[];
  chapters: ZoroastrianChapterMeta[];
}

const ZOROASTRIAN_BOOKS_CACHE_KEY = "zoroastrian_books_cache_v4";
let zoroastrianBooksMemoryCache: ZoroastrianBookMeta[] | null = null;
const zoroastrianChapterMetaCache = new Map<
  string,
  { chapterCount: number; chapterTitles: string[]; chapterGroupLabel?: "Part" | "Volume" | "Group"; chapterGroups?: { number: number; title: string; group: string }[]; chapters: ZoroastrianChapterMeta[] }
>();
let zoroastrianLastError: string | null = null;

export function getZoroastrianLastError(): string | null {
  return zoroastrianLastError;
}

function readZoroastrianBooksFromSession(): ZoroastrianBookMeta[] | null {
  if (typeof window === "undefined") return null;
  try {
    window.sessionStorage.removeItem("zoroastrian_books_cache_v1");
    window.sessionStorage.removeItem("zoroastrian_books_cache_v2");
    window.sessionStorage.removeItem("zoroastrian_books_cache_v3");
    const raw = window.sessionStorage.getItem(ZOROASTRIAN_BOOKS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeZoroastrianBooksToSession(books: ZoroastrianBookMeta[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(ZOROASTRIAN_BOOKS_CACHE_KEY, JSON.stringify(books));
  } catch {
    // ignore storage quota errors
  }
}

function buildZoroastrianChapterMeta(
  docs: any[],
  fallbackGroup: string
): { chapterCount: number; chapterTitles: string[]; chapterGroupLabel?: "Part" | "Volume" | "Group"; chapterGroups?: { number: number; title: string; group: string }[]; chapters: ZoroastrianChapterMeta[] } {
  let usesPart = false;
  let usesVolume = false;
  let hasAnyExplicitGroup = false;
  const sortedChapters: ZoroastrianChapterMeta[] = docs
    .map((cd) => {
      const cData = cd.data() || {};
      const parsedNum = Number(cData.chapter_number ?? cData.number ?? cd.id.replace(/\D/g, ""));
      const num = Number.isFinite(parsedNum) && parsedNum > 0 ? parsedNum : 0;
      const title = typeof cData.title === "string" ? cData.title.trim() : "";
      const rawPart = typeof cData.part === "string" ? cData.part.trim() : "";
      const rawVolume = typeof cData.volume === "string" ? cData.volume.trim() : "";
      const rawGroup = typeof cData.group === "string" ? cData.group.trim() : "";
      if (rawPart) {
        usesPart = true;
        hasAnyExplicitGroup = true;
      } else if (rawVolume) {
        usesVolume = true;
        hasAnyExplicitGroup = true;
      } else if (rawGroup) {
        hasAnyExplicitGroup = true;
      }
      const group = rawPart || rawVolume || rawGroup || undefined;
      return {
        number: num,
        title: title || `Chapter ${num}`,
        group
      };
    })
    .sort((a, b) => a.number - b.number);

  const chapterGroupLabel: "Part" | "Volume" | "Group" | undefined =
    hasAnyExplicitGroup
      ? (usesPart ? "Part" : usesVolume ? "Volume" : "Group")
      : undefined;

  const chapterGroups = hasAnyExplicitGroup
    ? sortedChapters.map((c) => ({
        number: c.number,
        title: c.title,
        group: c.group || fallbackGroup
      }))
    : undefined;

  return {
    chapterCount: sortedChapters.length || 1,
    chapterTitles: sortedChapters.map((c) => c.title),
    chapterGroupLabel,
    chapterGroups,
    chapters: sortedChapters
  };
}

/**
 * Fetches metadata (NOT verses) for all Zoroastrianism books across ZOROASTRIANISM_COLLECTIONS.
 */
export async function fetchZoroastrianismBooks(): Promise<ZoroastrianBookMeta[]> {
  if (zoroastrianBooksMemoryCache && zoroastrianBooksMemoryCache.length > 0) {
    return zoroastrianBooksMemoryCache;
  }
  const sessionCached = readZoroastrianBooksFromSession();
  if (sessionCached) {
    zoroastrianBooksMemoryCache = sessionCached;
    for (const b of sessionCached) {
      zoroastrianChapterMetaCache.set(`${b.collection}::${b.docId}`, {
        chapterCount: b.chapterCount,
        chapterTitles: b.chapterTitles,
        chapterGroupLabel: b.chapterGroupLabel,
        chapterGroups: b.chapterGroups,
        chapters: b.chapters || []
      });
    }
    return sessionCached;
  }

  zoroastrianLastError = null;
  try {
    const books: ZoroastrianBookMeta[] = [];

    for (const colName of ZOROASTRIANISM_COLLECTIONS) {
      const colRef = collection(db, "Holy Scripture Books", "Zoroastrianism", colName);
      const snap = await getDocs(colRef);
      for (const d of snap.docs) {
        const data = d.data() || {};
        const chSnap = await getDocs(
          collection(db, "Holy Scripture Books", "Zoroastrianism", colName, d.id, "chapters")
        );
        const meta = buildZoroastrianChapterMeta(chSnap.docs, colName);
        zoroastrianChapterMetaCache.set(`${colName}::${d.id}`, meta);
        const parsedBookNum = Number(data.number ?? (Array.isArray(data.numbers) ? data.numbers[0] : 999));

        books.push({
          id: d.id,
          docId: d.id,
          title: typeof data.title === "string" && data.title ? data.title : d.id,
          collection: colName,
          category: typeof data.category === "string" && data.category ? data.category : colName,
          slug: typeof data.slug === "string" ? data.slug : undefined,
          number: Number.isFinite(parsedBookNum) ? parsedBookNum : 999,
          translator: typeof data.translator === "string" ? data.translator : "",
          source: typeof data.source === "string" ? data.source : "",
          license: typeof data.license === "string" ? data.license : "",
          introduction: typeof data.introduction === "string" && data.introduction.trim() ? data.introduction : undefined,
          introduction_by: typeof data.introduction_by === "string" && data.introduction_by.trim() ? data.introduction_by.trim() : undefined,
          chapterCount: meta.chapterCount,
          chapterTitles: meta.chapterTitles,
          chapterGroupLabel: meta.chapterGroupLabel,
          chapterGroups: meta.chapterGroups,
          chapters: meta.chapters
        });
      }
    }

    books.sort((a, b) => a.number - b.number || a.title.localeCompare(b.title));
    if (books.length > 0) {
      zoroastrianBooksMemoryCache = books;
      writeZoroastrianBooksToSession(books);
    }
    return books;
  } catch (err) {
    const msg = `Failed to load Zoroastrianism books: ${err instanceof Error ? err.message : String(err)}`;
    zoroastrianLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return [];
  }
}

/**
 * Loads strictly ONE chapter of a Zoroastrianism book and its `verses` subcollection.
 * Path: Holy Scripture Books / Zoroastrianism / {collection} / {docId} / chapters / chapter_{n} / verses / {v}
 */
export async function fetchZoroastrianismChapter(
  collectionName: string,
  bookDocId: string,
  chapterNumber: number
): Promise<any | null> {
  const exactCol = String(collectionName || "").trim();
  const exactDocId = String(bookDocId || "").trim();
  const targetChNum = Number(chapterNumber);

  if (!exactCol || !exactDocId || !Number.isFinite(targetChNum) || targetChNum < 1) {
    const msg = `Invalid Zoroastrianism request: collection="${collectionName}", docId="${bookDocId}", chapter="${chapterNumber}".`;
    zoroastrianLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }

  zoroastrianLastError = null;
  try {
    const bookSnap = await getDoc(
      doc(db, "Holy Scripture Books", "Zoroastrianism", exactCol, exactDocId)
    );
    if (!bookSnap.exists()) {
      const msg = `Zoroastrianism book "${exactDocId}" was not found in "${exactCol}".`;
      zoroastrianLastError = msg;
      console.warn(`[Firestore] ${msg}`);
      return null;
    }
    const bookData = bookSnap.data() || {};

    let meta = zoroastrianChapterMetaCache.get(`${exactCol}::${exactDocId}`);
    if (!meta) {
      const chaptersSnap = await getDocs(
        collection(db, "Holy Scripture Books", "Zoroastrianism", exactCol, exactDocId, "chapters")
      );
      meta = buildZoroastrianChapterMeta(chaptersSnap.docs, exactCol);
      zoroastrianChapterMetaCache.set(`${exactCol}::${exactDocId}`, meta);
    }

    const chDocRef = doc(
      db,
      "Holy Scripture Books",
      "Zoroastrianism",
      exactCol,
      exactDocId,
      "chapters",
      `chapter_${targetChNum}`
    );
    let chSnap = await getDoc(chDocRef);
    let resolvedChRef = chDocRef;
    if (!chSnap.exists()) {
      const altRef = doc(
        db,
        "Holy Scripture Books",
        "Zoroastrianism",
        exactCol,
        exactDocId,
        "chapters",
        String(targetChNum)
      );
      const altSnap = await getDoc(altRef);
      if (!altSnap.exists()) {
        const msg = `Chapter ${targetChNum} of "${exactDocId}" was not found in Firestore.`;
        zoroastrianLastError = msg;
        console.warn(`[Firestore] ${msg}`);
        return null;
      }
      chSnap = altSnap;
      resolvedChRef = altRef;
    }

    const chData = chSnap.data() || {};
    const resolvedChNum = Number(chData.chapter_number ?? chData.number ?? targetChNum);
    const rawChTitle = typeof chData.title === "string" ? chData.title.trim() : "";
    const formattedChTitle = rawChTitle || `Chapter ${resolvedChNum}`;
    const rawPart = typeof chData.part === "string" ? chData.part.trim() : "";
    const rawVolume = typeof chData.volume === "string" ? chData.volume.trim() : "";
    const rawGroup = typeof chData.group === "string" ? chData.group.trim() : "";
    const chapterGroup = rawPart || rawVolume || rawGroup || undefined;

    const versesSnap = await getDocs(collection(resolvedChRef, "verses"));
    let hasAnyOriginalText = false;
    const sortedVerses = versesSnap.docs
      .map((vd) => {
        const vData = vd.data() || {};
        const parsedNum = Number(vData.verse_number ?? vData.number ?? vd.id.replace(/\D/g, ""));
        const rawVerseLabel = vData.verse !== undefined && vData.verse !== null ? String(vData.verse).trim() : "";
        const rawText = typeof vData.text === "string" ? vData.text : String(vData.text ?? "");
        const cleanedText = rawText.trim() ? rawText : "";
        if (cleanedText) hasAnyOriginalText = true;
        const rawTranslation = typeof vData.translation === "string" ? vData.translation : String(vData.translation ?? "");
        const rawSection = typeof vData.section === "string" ? vData.section.trim() : "";
        const rawNote = typeof vData.note === "string" ? vData.note : "";
        return {
          number: Number.isFinite(parsedNum) ? parsedNum : 0,
          verse: rawVerseLabel || (Number.isFinite(parsedNum) ? String(parsedNum) : undefined),
          text: cleanedText,
          translation: rawTranslation,
          section: rawSection || undefined,
          note: rawNote.trim() ? rawNote : undefined
        };
      })
      .sort((a, b) => a.number - b.number);

    const formattedVerses = sortedVerses.map((v) => ({
      number: v.number,
      verse: v.verse,
      originalText: v.text,
      text: v.text,
      translation: v.translation,
      section: v.section,
      note: v.note
    }));

    const title = typeof bookData.title === "string" && bookData.title ? bookData.title : exactDocId;
    const translator = typeof bookData.translator === "string" ? bookData.translator.trim() : "";
    const source = typeof bookData.source === "string" ? bookData.source : "";
    const license = typeof bookData.license === "string" ? bookData.license : "";
    const introduction = typeof bookData.introduction === "string" && bookData.introduction.trim() ? bookData.introduction : undefined;
    const introductionBy = typeof bookData.introduction_by === "string" && bookData.introduction_by.trim() ? bookData.introduction_by.trim() : undefined;

    return {
      docId: exactDocId,
      id: exactDocId,
      bookTitle: title,
      canonicalBook: title,
      group: exactCol,
      chapterGroup,
      chapterGroupLabel: meta.chapterGroupLabel,
      chapterGroups: meta.chapterGroups && meta.chapterGroups.length > 0 ? meta.chapterGroups : undefined,
      tradition: "Zoroastrianism",
      chapterCount: meta.chapterCount,
      chapterNumber: resolvedChNum,
      chapterTitle: formattedChTitle,
      chapterTitles: meta.chapterTitles.length > 0 ? meta.chapterTitles : undefined,
      totalVerses: formattedVerses.length,
      verses: formattedVerses,
      introSummary: `${title} — ${formattedChTitle} (${formattedVerses.length} ${formattedVerses.length === 1 ? "verse" : "verses"}).`,
      commentary: [
        translator ? `Translator: ${translator}` : "",
        source ? `Source: ${source}` : "",
        license ? `License: ${license}` : ""
      ].filter(Boolean).join(" • "),
      interfaithParallels: [],
      language: hasAnyOriginalText ? "Original & English" : "English",
      translator,
      translationAuthor: translator,
      source,
      license,
      translationLicense: license,
      intro: introduction,
      introBy: introductionBy,
      zoroastrianText: true,
      hasTranslation: true
    };
  } catch (err) {
    const msg = `Failed to load chapter ${targetChNum} of "${exactDocId}": ${err instanceof Error ? err.message : String(err)}`;
    zoroastrianLastError = msg;
    console.warn(`[Firestore] ${msg}`);
    return null;
  }
}

/**
 * Dynamic Firestore Scripture Loader
 * Supports both:
 * 1. Direct call: fetchScriptureFromFirestore(canon, docId, chapter?) for EasternOrthodox & OrientalOrthodox
 * 2. Legacy/App call: fetchScriptureFromFirestore(bookKey, divisionNumber, options?)
 */
export async function fetchScriptureFromFirestore(
  canonOrBookKey: string,
  docIdOrDiv?: string | number,
  chapterOrOptions?: any
): Promise<any | null> {
  const options = typeof chapterOrOptions === "object" ? chapterOrOptions : undefined;

  // Direct Mahayana Sutras or Pali Canon text loader route
  const ms = options?.book?.mahayanaSource ?? options?.mahayanaSource;
  if (ms?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchMahayanaChapter(ms.docId, chapter);
  }

  const ps = options?.book?.paliSource ?? options?.paliSource;
  if (ps?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    if (ps.basePath?.includes("Mahayana Sutras") || options?.book?.group === "Mahayana Sutras") {
      return fetchMahayanaChapter(ps.docId, chapter);
    }
    return fetchPaliChapter(ps.docId, chapter);
  }

  if (canonOrBookKey.startsWith("buddhism_mahayana_") || canonOrBookKey === "lotus_sutra" || canonOrBookKey === "heart_sutra" || canonOrBookKey === "the_lotus_sutra" || canonOrBookKey === "the_heart_sutra" || canonOrBookKey === "lalitavistara" || canonOrBookKey === "lalitavistara_sutra") {
    const exactDocId = options?.docId || options?.book?.docId || options?.canonicalBook || options?.bookName || options?.book?.title || (canonOrBookKey.includes("heart") ? "The Heart Sutra" : canonOrBookKey.includes("lotus") ? "The Lotus Sutra" : canonOrBookKey.includes("lalitavistara") ? "Lalitavistara Sutra" : "");
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    if (exactDocId) {
      return fetchMahayanaChapter(exactDocId, chapter);
    }
  }

  if (canonOrBookKey.startsWith("buddhism_pali_")) {
    const exactDocId = options?.docId || options?.book?.docId || options?.canonicalBook || options?.bookName || options?.book?.title || "";
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    if (exactDocId) {
      return fetchPaliChapter(exactDocId, chapter);
    }
  }

  // Direct Jainism text loader route (matches tradition "Jainism", religion "jainism", jainSource, or jainism_ key)
  const jns = options?.book?.jainSource ?? options?.jainSource;
  if (jns?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchJainChapter(jns.group || options?.group || options?.book?.group || "", jns.docId, chapter);
  }

  if (
    options?.book?.tradition === "Jainism" ||
    options?.tradition === "Jainism" ||
    canonOrBookKey.startsWith("jainism_") ||
    options?.book?.religion === "jainism"
  ) {
    const exactDocId = options?.book?.docId || options?.docId || options?.book?.title || options?.bookName || options?.canonicalBook || canonOrBookKey;
    const jainGroup = options?.group || options?.book?.group || "";
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    if (exactDocId) {
      return fetchJainChapter(jainGroup, exactDocId, chapter);
    }
    return null;
  }

  // Direct Sikhism Scripture & Nitnem loader route (uses exact docId)
  const sk = options?.book?.sikhSource ?? options?.sikhSource;
  if (sk?.docId) {
    if (sk.kind === "nitnem") {
      return fetchSikhNitnemPrayer(sk.docId);
    }
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchSikhChapter(sk.docId, chapter);
  }

  // Direct Greek Mythology loader route (uses exact collection & docId)
  const gm = options?.book?.greekSource ?? options?.greekSource;
  if (gm?.collection && gm?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchGreekMythologyChapter(gm.collection, gm.docId, chapter);
  }

  // Direct Mesopotamian Mythology loader route (uses exact collection & docId)
  const mm = options?.book?.mesopotamianSource ?? options?.mesopotamianSource;
  if (mm?.collection && mm?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchMesopotamianMythologyChapter(mm.collection, mm.docId, chapter);
  }

  // Direct Norse Mythology loader route (uses exact collection & docId)
  const nm = options?.book?.norseSource ?? options?.norseSource;
  if (nm?.collection && nm?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchNorseMythologyChapter(nm.collection, nm.docId, chapter);
  }

  // Direct World Mythology & Epics loader route (uses exact collection & docId)
  const wm = options?.book?.worldMythSource ?? options?.worldMythSource;
  if (wm?.collection && wm?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchWorldMythologyChapter(wm.collection, wm.docId, chapter);
  }

  // Direct Taoism loader route (uses exact collection & docId)
  const tm = options?.book?.taoismSource ?? options?.taoismSource;
  if (tm?.collection && tm?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchTaoismChapter(tm.collection, tm.docId, chapter);
  }

  // Direct Egyptian Mythology loader route (uses exact collection & docId)
  const em = options?.book?.egyptianSource ?? options?.egyptianSource;
  if (em?.collection && em?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchEgyptianMythologyChapter(em.collection, em.docId, chapter);
  }

  // Direct Zoroastrianism loader route (uses exact collection & docId)
  const zm = options?.book?.zoroastrianSource ?? options?.zoroastrianSource;
  if (zm?.collection && zm?.docId) {
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : 1);
    return fetchZoroastrianismChapter(zm.collection, zm.docId, chapter);
  }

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

  // Direct call for EasternOrthodox and OrientalOrthodox
  if (canonOrBookKey === "EasternOrthodox" || canonOrBookKey === "OrientalOrthodox") {
    const canon = canonOrBookKey;
    const docId = String(docIdOrDiv || "");
    const chapter = typeof chapterOrOptions === "object" ? chapterOrOptions?.chapter : chapterOrOptions;
    return fetchOrthodoxScripture(canon, docId, chapter);
  }

  // Check if options explicitly requests EasternOrthodox or OrientalOrthodox
  if (options?.canon === "EasternOrthodox" || options?.canon === "OrientalOrthodox") {
    const canon = options.canon;
    const exactDocId = options?.docId || options?.book?.docId || options?.book?.id || options?.bookName || options?.bookTitle || options?.book?.title || canonOrBookKey;
    const chapter = typeof docIdOrDiv === "number" ? docIdOrDiv : (docIdOrDiv !== undefined ? Number(docIdOrDiv) : undefined);
    return fetchOrthodoxScripture(canon, exactDocId, chapter);
  }

  // Protestant, Catholic, Hinduism, etc. follow the unchanged cache + loader path
  const bookKey = canonOrBookKey;
  const divisionNumber = typeof docIdOrDiv === "number" ? docIdOrDiv : Number(docIdOrDiv) || 1;
  const cacheKey = `scrip_${bookKey}_${divisionNumber}_${JSON.stringify(options || {})}`;
  const cached = getCachedScripture(cacheKey);
  if (cached) {
    console.log(`[Firestore Scripture Loader] Cache hit for '${cacheKey}'`);
    return cached;
  }

  const result = await _fetchScriptureFromFirestoreUncached(bookKey, divisionNumber, options);
  if (result) {
    setCachedScripture(cacheKey, result);
  }
  return result;
}

// Cache for Christianity books collection snapshots
const christianBooksByCanonCache: Record<string, any> = {};

export async function fetchChristianBooksFromFirestore(
  canon: "Protestant" | "Catholic" | "EasternOrthodox" | "OrientalOrthodox" | string
): Promise<any[]> {
  if (canon === "EasternOrthodox" || canon === "OrientalOrthodox") {
    return fetchCanonBooks(canon);
  }
  try {
    const colRef = collection(db, "Holy Scripture Books", "Christianity", canon);
    const snap = await safeGetDocs(colRef);
    if (!snap.empty) {
      christianBooksByCanonCache[canon] = snap;
      return snap.docs.map(d => ({ id: d.id, ...d.data() }));
    }
  } catch (err) {
    console.warn(`[Firestore] Failed to fetch Christian books for canon ${canon}:`, err);
  }
  return [];
}

async function _fetchScriptureFromFirestoreUncached(
  bookKey: string,
  divisionNumber: number,
  options?: any
): Promise<any | null> {
  try {
    const ms = options?.book?.mahayanaSource ?? options?.mahayanaSource;
    if (ms?.docId) { return await fetchMahayanaChapter(ms.docId, divisionNumber); }
    const ps = options?.book?.paliSource ?? options?.paliSource;
    if (ps?.docId) {
      if (ps.basePath?.includes("Mahayana Sutras") || options?.book?.group === "Mahayana Sutras") {
        return await fetchMahayanaChapter(ps.docId, divisionNumber);
      }
      return await fetchPaliChapter(ps.docId, divisionNumber);
    }
    const hs = options?.book?.hebrewSource ?? options?.hebrewSource;
    if (hs?.basePath && hs?.docId) { return await fetchHebrewChapter(hs.basePath, hs.docId, divisionNumber); }
    const jns = options?.book?.jainSource ?? options?.jainSource;
    if (jns?.docId) { return await fetchJainChapter(jns.group || options?.group || options?.book?.group || "", jns.docId, divisionNumber); }
    const sk = options?.book?.sikhSource ?? options?.sikhSource;
    if (sk?.docId) {
      return sk.kind === "nitnem"
        ? await fetchSikhNitnemPrayer(sk.docId)
        : await fetchSikhChapter(sk.docId, divisionNumber);
    }
    const gm = options?.book?.greekSource ?? options?.greekSource;
    if (gm?.collection && gm?.docId) {
      return await fetchGreekMythologyChapter(gm.collection, gm.docId, divisionNumber);
    }
    const mm = options?.book?.mesopotamianSource ?? options?.mesopotamianSource;
    if (mm?.collection && mm?.docId) {
      return await fetchMesopotamianMythologyChapter(mm.collection, mm.docId, divisionNumber);
    }
    const nm = options?.book?.norseSource ?? options?.norseSource;
    if (nm?.collection && nm?.docId) {
      return await fetchNorseMythologyChapter(nm.collection, nm.docId, divisionNumber);
    }
    const wm = options?.book?.worldMythSource ?? options?.worldMythSource;
    if (wm?.collection && wm?.docId) {
      return await fetchWorldMythologyChapter(wm.collection, wm.docId, divisionNumber);
    }
    const tm = options?.book?.taoismSource ?? options?.taoismSource;
    if (tm?.collection && tm?.docId) {
      return await fetchTaoismChapter(tm.collection, tm.docId, divisionNumber);
    }
    const em = options?.book?.egyptianSource ?? options?.egyptianSource;
    if (em?.collection && em?.docId) {
      return await fetchEgyptianMythologyChapter(em.collection, em.docId, divisionNumber);
    }
    const zm = options?.book?.zoroastrianSource ?? options?.zoroastrianSource;
    if (zm?.collection && zm?.docId) {
      return await fetchZoroastrianismChapter(zm.collection, zm.docId, divisionNumber);
    }
    if (options?.book?.tradition === "Jainism" || options?.tradition === "Jainism" || options?.book?.religion === "jainism" || bookKey.startsWith("jainism_")) {
      const exactDocId = options?.book?.docId || options?.docId || options?.book?.title || options?.bookName || options?.canonicalBook || bookKey;
      return await fetchJainChapter(options?.group || options?.book?.group || "", exactDocId, divisionNumber);
    }

    const k = bookKey.toLowerCase();
    const div = Number(divisionNumber);

    // -------------------------------------------------------------
    // HINDUISM DIVISION LOADER (Dharmashastras, Six Darshans, Hindu Sutras, Agamas & Tantras)
    // -------------------------------------------------------------
    const hinduResult = await loadHinduDivision(db, k, div, options);
    if (hinduResult === null) {
      return null;
    }
    if (hinduResult !== undefined) {
      return toHinduAppShape(hinduResult);
    }
    
    // Check custom "Holy Scripture Books" collection first
    console.log(`[Firestore Scripture Loader] Checking custom 'Holy Scripture Books' for bookKey: '${bookKey}'...`);

    // -------------------------------------------------------------
    // CHRISTIANITY CANON LOADER (Holy Scripture Books/Christianity/{canon}/{bookName}/chapters)
    // -------------------------------------------------------------
    const isChristianRequest =
      k.startsWith("bible_") ||
      k.startsWith("christianity_") ||
      options?.canon ||
      options?.religion === "christianity" ||
      ["protestant", "catholic", "easternorthodox", "orthodox"].some(cn => k.includes(cn));

    if (isChristianRequest) {
      const effCanon = options?.canon || options?.book?.canon;
      if (effCanon === "EasternOrthodox" || effCanon === "OrientalOrthodox") {
        const docId = options?.docId || options?.book?.docId || options?.book?.id || options?.bookName || options?.bookTitle || options?.book?.title || bookKey;
        return fetchOrthodoxScripture(effCanon, docId, div);
      }

      try {
        let candidateCanons: ("Protestant" | "Catholic" | "EasternOrthodox")[] = [];
        if (options?.canon) {
          candidateCanons = [options.canon];
        } else if (k.includes("catholic")) {
          candidateCanons = ["Catholic", "Protestant", "EasternOrthodox"];
        } else if (k.includes("easternorthodox") || k.includes("orthodox")) {
          candidateCanons = ["EasternOrthodox", "Protestant", "Catholic"];
        } else if (k.includes("protestant")) {
          candidateCanons = ["Protestant", "Catholic", "EasternOrthodox"];
        } else {
          candidateCanons = ["Protestant", "Catholic", "EasternOrthodox"];
        }

        const cleanBookSlug = k
          .replace(/^bible_/, "")
          .replace(/^christianity_/, "")
          .replace(/^(protestant|catholic|easternorthodox|orthodox)_/, "")
          .replace(/[^a-z0-9]/g, "");

        const explicitBookName = (options?.bookName || options?.bookTitle || options?.book?.title || "").trim();

        for (const canon of candidateCanons) {
          const canonColRef = collection(db, "Holy Scripture Books", "Christianity", canon);
          let booksSnap = christianBooksByCanonCache[canon];
          if (!booksSnap) {
            booksSnap = await safeGetDocs(canonColRef);
            if (booksSnap && !booksSnap.empty) {
              christianBooksByCanonCache[canon] = booksSnap;
            }
          }

          if (booksSnap && !booksSnap.empty) {
            const matchedDoc = booksSnap.docs.find((bDoc: any) => {
              const bData = bDoc.data();
              const docIdClean = bDoc.id.toLowerCase().replace(/[^a-z0-9]/g, "");
              const bNameClean = (bData.name || "").toLowerCase().replace(/[^a-z0-9]/g, "");
              const expClean = explicitBookName.toLowerCase().replace(/[^a-z0-9]/g, "");

              // Slug & parenthesized title matching logic
              const expBaseClean = explicitBookName.replace(/\(.*?\)/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
              const docIdBaseClean = bDoc.id.replace(/\(.*?\)/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
              const bNameBaseClean = (bData.name || "").replace(/\(.*?\)/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

              if (docIdClean === cleanBookSlug || bNameClean === cleanBookSlug) return true;
              if (expClean && (docIdClean === expClean || bNameClean === expClean)) return true;
              if (expBaseClean && (docIdBaseClean === expBaseClean || bNameBaseClean === expBaseClean || docIdClean === expBaseClean || bNameClean === expBaseClean)) return true;
              if (docIdBaseClean && cleanBookSlug && (docIdBaseClean === cleanBookSlug || cleanBookSlug.includes(docIdBaseClean) || docIdBaseClean.includes(cleanBookSlug))) return true;
              if (docIdClean.includes(cleanBookSlug) || cleanBookSlug.includes(docIdClean)) return true;
              return false;
            });

            if (matchedDoc) {
              const bookDocId = matchedDoc.id;
              const bData = matchedDoc.data();
              const bookDisplayName = bData.name || bookDocId;

              // 1. Direct fetch chapter: chapters/{div}
              const chDocRef = doc(db, "Holy Scripture Books", "Christianity", canon, bookDocId, "chapters", String(div));
              let chSnap = await safeGetDoc(chDocRef);

              if (!chSnap.exists()) {
                const chColRef = collection(db, "Holy Scripture Books", "Christianity", canon, bookDocId, "chapters");
                const allChSnap = await safeGetDocs(chColRef);
                const foundDoc = allChSnap.docs.find((d: any) => {
                  const data = d.data();
                  return Number(data.chapter ?? data.chapter_number ?? d.id) === div;
                });
                if (foundDoc) {
                  chSnap = foundDoc;
                }
              }

              if (chSnap.exists()) {
                const chData = chSnap.data();
                const rawVerses = Array.isArray(chData.verses) ? chData.verses : [];

                if (rawVerses.length > 0) {
                  console.log(`[Firestore Scripture Loader] Hit: Found ${rawVerses.length} verses for ${bookDisplayName} Ch ${div} (${canon})`);
                  const formattedVerses = rawVerses.map((v: any, idx: number) => {
                    const vNum = v.verse ?? v.verse_number ?? v.number ?? (idx + 1);
                    return {
                      number: String(vNum),
                      originalText: v.originalText || v.original || "",
                      transliteration: v.transliteration || "",
                      translation: v.text || v.translation || "",
                      cross_refs: Array.isArray(v.cross_refs) ? v.cross_refs : (v.cross_refs ? [v.cross_refs] : []),
                      notes: Array.isArray(v.notes) ? v.notes : (v.notes ? [v.notes] : []),
                      has_annotation: Boolean(v.has_annotation || (v.notes && v.notes.length > 0) || (v.cross_refs && v.cross_refs.length > 0))
                    };
                  });

                  // Ensure verses are in strictly ascending numeric order
                  formattedVerses.sort((a, b) => {
                    const numA = parseInt(a.number, 10) || 0;
                    const numB = parseInt(b.number, 10) || 0;
                    return numA - numB;
                  });

                  return {
                    introSummary: chData.summary || `Sacred text of ${bookDisplayName}, Chapter ${div} (${canon} Christian canon, ${bData.testament || ""} Testament).`,
                    summary: chData.summary || "",
                    summary_notes: chData.summary_notes || [],
                    verses: formattedVerses,
                    commentary: `The Book of ${bookDisplayName}, Chapter ${div} from the ${canon} Christian Bible canon (${bData.group || "Scripture"}).`,
                    interfaithParallels: [
                      {
                        religion: "judaism",
                        source: "Tanakh & Psalms",
                        similarity: "Monotheistic devotion, moral righteousness, and steadfast adherence to divine guidance.",
                        lesson: "Walk in humility and lovingkindness before God."
                      },
                      {
                        religion: "hinduism",
                        source: "Bhagavad Gita",
                        similarity: "Sacrifice of self-interest, selfless love, and devotion to divine will.",
                        lesson: "Unconditional love and truth elevate the human spirit above earthly strife."
                      }
                    ]
                  };
                }
              }
            }
          }
        }
      } catch (err) {
        console.warn("[Firestore Scripture Loader] Error fetching Christianity canon path:", err);
      }
    }
    
    // Check if we are loading Bhagavad Gita and search the specific path:
    // Holy Scripture Books -> Hinduism -> Bhagavad Gita -> [chapterDoc] -> verses
    if (k === "bhagavad_gita") {
      try {
        let directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Bhagavad Gita");
        let snap;
        try {
          const q = query(directColRef, orderBy("chapter_number", "asc"));
          snap = await safeGetDocs(q);
        } catch (queryChErr) {
          console.warn("[Firestore Scripture Loader] Failed direct chapter query with orderBy, trying unordered:", queryChErr);
          snap = await safeGetDocs(directColRef);
        }
        
        if (snap.empty) {
          console.log("[Firestore Scripture Loader] Subcollection 'Bhagavad Gita' empty or not found. Falling back to 'Bhagavad Gita (श्रीमद्भगवद्गीता)'...");
          directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Bhagavad Gita (श्रीमद्भगवद्गीता)");
          try {
            const q = query(directColRef, orderBy("chapter_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr) {
            console.warn("[Firestore Scripture Loader] Failed fallback chapter query with orderBy, trying unordered:", queryChErr);
            snap = await safeGetDocs(directColRef);
          }
        }
        
        if (!snap.empty) {
          const match = snap.docs.find((docSnap) => {
            const data = docSnap.data();
            const chNum = data.chapter_number ?? data.chapterNumber ?? data.chapter ?? data.number ?? docSnap.id;
            const parsedId = Number(docSnap.id.replace(/[^0-9]/g, ""));
            return Number(chNum) === div || parsedId === div;
          });
          
          if (match) {
            for (const vSubcol of ["verses", "Verses", "verse", "slokas", "Shlokas", "shlokas"]) {
              const versesCol = collection(match.ref, vSubcol);
              let versesSnap;
              try {
                const q = query(versesCol, orderBy("verse_number", "asc"));
                versesSnap = await safeGetDocs(q);
              } catch (queryVerr) {
                try {
                  const q = query(versesCol, orderBy("number", "asc"));
                  versesSnap = await safeGetDocs(q);
                } catch {
                  versesSnap = await safeGetDocs(versesCol);
                }
              }
              if (versesSnap && !versesSnap.empty) {
                console.log(`[Firestore Scripture Loader] Hit: Found ${versesSnap.size} verses for Bhagavad Gita chapter ${div} in direct path: 'Holy Scripture Books' -> 'Hinduism' -> 'Bhagavad Gita' -> '${vSubcol}'`);
                return formatFirestoreVerses(versesSnap.docs, div, bookKey);
              }
            }
          }
        }
      } catch (e) {
        console.warn("[Firestore Scripture Loader] Error fetching direct Hinduism Bhagavad Gita path:", e);
      }
    }

    // Check if we are loading Rigveda and search the specific path:
    // Holy Scripture Books -> Hinduism -> Rigveda (ऋग्वेद) -> [mandalDoc] -> verses
    if (k === "rigveda") {
      try {
        let directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Rigveda (ऋग्वेद)");
        let snap;
        try {
          const q = query(directColRef, orderBy("mandal_number", "asc"));
          snap = await safeGetDocs(q);
        } catch (queryChErr) {
          console.warn("[Firestore Scripture Loader] Failed direct Rigveda mandala query with orderBy, trying unordered:", queryChErr);
          snap = await safeGetDocs(directColRef);
        }
        
        if (snap.empty) {
          console.log("[Firestore Scripture Loader] Subcollection 'Rigveda (ऋग्वेद)' empty or not found. Falling back to 'Rigveda'...");
          directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Rigveda");
          try {
            const q = query(directColRef, orderBy("mandal_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr) {
            console.warn("[Firestore Scripture Loader] Failed fallback Rigveda mandala query, trying unordered:", queryChErr);
            snap = await safeGetDocs(directColRef);
          }
        }
        
        if (!snap.empty) {
          const match = snap.docs.find((docSnap) => {
            const data = docSnap.data();
            const mNum = data.mandal_number ?? data.mandalNumber ?? data.mandal ?? data.chapter_number ?? data.chapterNumber ?? data.chapter ?? data.number ?? docSnap.id;
            const parsedId = Number(docSnap.id.replace(/[^0-9]/g, ""));
            return Number(mNum) === div || parsedId === div;
          });
          
          if (match) {
            for (const vSubcol of ["verses", "Verses", "verse", "mantras", "richas", "suktas"]) {
              const versesCol = collection(match.ref, vSubcol);
              let versesSnap;
              try {
                const q = query(versesCol, orderBy("verse_number", "asc"));
                versesSnap = await safeGetDocs(q);
              } catch (queryVerr) {
                try {
                  const q = query(versesCol, orderBy("number", "asc"));
                  versesSnap = await safeGetDocs(q);
                } catch {
                  versesSnap = await safeGetDocs(versesCol);
                }
              }
              if (versesSnap && !versesSnap.empty) {
                console.log(`[Firestore Scripture Loader] Hit: Found ${versesSnap.size} verses for Rigveda mandala ${div} in direct path: 'Holy Scripture Books' -> 'Hinduism' -> 'Rigveda (ऋग्वेद)' -> '${vSubcol}'`);
                return formatFirestoreVerses(versesSnap.docs, div, bookKey);
              }
            }

            // Check nested suktas / hymns / anuvakas -> verses
            for (const subcolName of ["suktas", "Suktas", "hymns", "anuvakas", "chapters"]) {
              const sCol = collection(match.ref, subcolName);
              let sSnap;
              try {
                sSnap = await safeGetDocs(query(sCol, orderBy("sukta_number", "asc")));
              } catch {
                try {
                  sSnap = await safeGetDocs(query(sCol, orderBy("number", "asc")));
                } catch {
                  sSnap = await safeGetDocs(sCol);
                }
              }
              if (sSnap && !sSnap.empty) {
                const nestedPromises = sSnap.docs.map(async (sDoc, sIdx) => {
                  const sData = sDoc.data();
                  const sNum = Number(sData.sukta_number ?? sData.sukta ?? sData.chapter_number ?? sData.number ?? (sDoc.id.replace(/[^0-9]/g, "") || (sIdx + 1)));
                  for (const vSub of ["verses", "Verses", "verse", "mantras", "richas"]) {
                    const vCol = collection(sDoc.ref, vSub);
                    let vSnap;
                    try {
                      vSnap = await safeGetDocs(query(vCol, orderBy("verse_number", "asc")));
                    } catch {
                      vSnap = await safeGetDocs(vCol);
                    }
                    if (vSnap && !vSnap.empty) {
                      return vSnap.docs.map((docSnap, vIdx) => {
                        const d = docSnap.data();
                        const vNum = Number((d.verse_number ?? d.verseNumber ?? d.number ?? docSnap.id.replace(/[^0-9]/g, "")) || (vIdx + 1));
                        return {
                          number: `${div}.${sNum}.${vNum}`,
                          originalText: extractVerseTextFirestore(d),
                          transliteration: extractTranslitFirestore(d),
                          translation: extractTranslFirestore(d, extractVerseTextFirestore(d))
                        };
                      });
                    }
                  }
                  return [];
                });
                const nested = await Promise.all(nestedPromises);
                const flatVerses = nested.flat();
                if (flatVerses.length > 0) {
                  return {
                    introSummary: `Loaded Mandala ${div} (Rigveda) directly from your custom database 'interfaith-108' in Firestore.`,
                    verses: flatVerses,
                    commentary: `### Scholarly Commentary\n\nThis Rigveda text was retrieved from your custom uploaded repository inside Firestore ('interfaith-108').`,
                    interfaithParallels: [
                      {
                        religion: "Interfaith Insights",
                        source: "Academy Ledger",
                        similarity: "Matches with verified spiritual insights from world traditions.",
                        lesson: "Always follow the path of truth, righteousness, and devotion."
                      }
                    ]
                  };
                }
              }
            }
          }
        }
      } catch (e) {
        console.warn("[Firestore Scripture Loader] Error fetching direct Hinduism Rigveda path:", e);
      }
    }

    // Check if we are loading Ramayana and search the specific path:
    // Holy Scripture Books -> Hinduism -> Ramayana (रामायणम्) -> [kandaDoc] -> sargas
    if (k === "ramayana") {
      try {
        let directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Ramayana (रामायणम्)");
        let snap;
        try {
          const q = query(directColRef, orderBy("mandal_number", "asc"));
          snap = await safeGetDocs(q);
        } catch (queryChErr) {
          try {
            const q = query(directColRef, orderBy("kanda_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr2) {
            console.warn("[Firestore Scripture Loader] Failed direct Ramayana (रामायणम्) kanda query with orderBy, trying unordered:", queryChErr2);
            snap = await safeGetDocs(directColRef);
          }
        }
        
        if (snap.empty) {
          console.log("[Firestore Scripture Loader] Subcollection 'Ramayana (रामायणम्)' empty or not found. Falling back to 'Ramayana (रामायण)'...");
          directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Ramayana (रामायण)");
          try {
            const q = query(directColRef, orderBy("mandal_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr) {
            try {
              const q = query(directColRef, orderBy("kanda_number", "asc"));
              snap = await safeGetDocs(q);
            } catch (queryChErr2) {
              snap = await safeGetDocs(directColRef);
            }
          }
        }

        if (snap.empty) {
          console.log("[Firestore Scripture Loader] Subcollection 'Ramayana (रामायण)' empty or not found. Falling back to 'Ramayana'...");
          directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Ramayana");
          try {
            const q = query(directColRef, orderBy("mandal_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr) {
            try {
              const q = query(directColRef, orderBy("kanda_number", "asc"));
              snap = await safeGetDocs(q);
            } catch (queryChErr2) {
              snap = await safeGetDocs(directColRef);
            }
          }
        }
        
        if (!snap.empty) {
          const match = snap.docs.find((docSnap) => {
            const data = docSnap.data();
            const kNum = data.mandal_number ?? data.kanda_number ?? data.kandaNumber ?? data.chapter_number ?? data.chapterNumber ?? data.chapter ?? data.number ?? docSnap.id;
            const parsedId = Number(docSnap.id.replace(/[^0-9]/g, ""));
            return Number(kNum) === div || parsedId === div;
          });
          
          if (match) {
            const sargasCol = collection(match.ref, "sargas");
            let sargasSnap;
            try {
              const q = query(sargasCol, orderBy("sarga_number", "asc"));
              sargasSnap = await safeGetDocs(q);
            } catch (queryVerr) {
              console.warn("[Firestore Scripture Loader] Failed direct Ramayana sargas query with orderBy sarga_number, trying unordered:", queryVerr);
              sargasSnap = await safeGetDocs(sargasCol);
            }
            if (!sargasSnap.empty) {
              console.log(`[Firestore Scripture Loader] Hit: Found ${sargasSnap.size} sargas for Ramayana kanda ${div} in direct path. Loading nested verses...`);
              
              const sargaDocs = sargasSnap.docs;
              const allVersesPromises = sargaDocs.map(async (sargaDoc) => {
                const sData = sargaDoc.data();
                const sNum = Number(sData.sarga_number ?? sData.number ?? sargaDoc.id.replace(/[^0-9]/g, "") ?? 1);
                
                const versesCol = collection(sargaDoc.ref, "verses");
                let versesSnap;
                try {
                  const q = query(versesCol, orderBy("verse_number", "asc"));
                  versesSnap = await safeGetDocs(q);
                } catch (err) {
                  versesSnap = await safeGetDocs(versesCol);
                }
                
                return versesSnap.docs.map((vDoc) => {
                  const vData = vDoc.data();
                  const vNum = Number(vData.verse_number ?? vData.number ?? vDoc.id.replace(/[^0-9]/g, "") ?? 1);
                  const refVal = vData.reference ? String(vData.reference) : `${div}.${sNum}.${vNum}`;
                  return {
                    number: refVal,
                    originalText: vData.text ?? vData.originalText ?? vData.cleanText ?? vData.text_content ?? "",
                    transliteration: vData.itx || vData.transliteration || "",
                    translation: vData.translation || vData.english || ""
                  };
                });
              });
              
              const resolvedVersesNested = await Promise.all(allVersesPromises);
              const flattenedVerses = resolvedVersesNested.flat();
              
              // Sort the flattened verses by their parsed kanda.sarga.verse numbers
              flattenedVerses.sort((a, b) => {
                const partsA = String(a.number).split(".").map(Number);
                const partsB = String(b.number).split(".").map(Number);
                
                // Compare Kanda
                if (partsA[0] !== partsB[0]) return (partsA[0] || 0) - (partsB[0] || 0);
                // Compare Sarga
                if (partsA[1] !== partsB[1]) return (partsA[1] || 0) - (partsB[1] || 0);
                // Compare Verse
                return (partsA[2] || 0) - (partsB[2] || 0);
              });

              return {
                introSummary: `Loaded Kanda ${div} (Ramayana) directly from your custom database 'interfaith-108' in Firestore.`,
                verses: flattenedVerses,
                commentary: `### Scholarly Commentary\n\nThis Ramayana text was retrieved from your custom uploaded repository inside Firestore ('interfaith-108').`,
                interfaithParallels: [
                  {
                    religion: "Interfaith Insights",
                    source: "Academy Ledger",
                    similarity: "Matches with verified spiritual insights from world traditions.",
                    lesson: "Always follow the path of truth, righteousness, and devotion."
                  }
                ]
              };
            } else {
              // Direct verses under kanda
              for (const vSub of ["verses", "Verses", "verse", "slokas", "shlokas"]) {
                const vCol = collection(match.ref, vSub);
                let vSnap;
                try {
                  vSnap = await safeGetDocs(query(vCol, orderBy("verse_number", "asc")));
                } catch {
                  vSnap = await safeGetDocs(vCol);
                }
                if (vSnap && !vSnap.empty) {
                  return formatFirestoreVerses(vSnap.docs, div, bookKey);
                }
              }
            }
          }
        }
      } catch (e) {
        console.warn("[Firestore Scripture Loader] Error fetching direct Hinduism Ramayana path:", e);
      }
    }

    // Check if we are loading Mahabharata and search the specific path:
    // Holy Scripture Books -> Hinduism -> Mahabharata (महाभारतम्) -> [parvaDoc] -> adhyayas -> [adhyayaDoc] -> verses
    if (k === "mahabharata") {
      try {
        let directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Mahabharata (महाभारतम्)");
        let snap;
        try {
          const q = query(directColRef, orderBy("parva_number", "asc"));
          snap = await safeGetDocs(q);
        } catch (queryChErr) {
          try {
            const q = query(directColRef, orderBy("chapter_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr2) {
            console.warn("[Firestore Scripture Loader] Failed direct Mahabharata parva query with orderBy, trying unordered:", queryChErr2);
            snap = await safeGetDocs(directColRef);
          }
        }
        
        if (snap.empty) {
          console.log("[Firestore Scripture Loader] Subcollection 'Mahabharata (महाभारतम्)' empty or not found. Falling back to 'Mahabharata'...");
          directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Mahabharata");
          try {
            const q = query(directColRef, orderBy("parva_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr) {
            try {
              const q = query(directColRef, orderBy("chapter_number", "asc"));
              snap = await safeGetDocs(q);
            } catch (queryChErr2) {
              snap = await safeGetDocs(directColRef);
            }
          }
        }
        
        if (!snap.empty) {
          const match = snap.docs.find((docSnap) => {
            const data = docSnap.data();
            const parvaNum = data.parva_number ?? data.parvaNumber ?? data.parva ?? data.chapter_number ?? data.chapterNumber ?? data.chapter ?? data.number ?? docSnap.id;
            const parsedId = Number(docSnap.id.replace(/[^0-9]/g, ""));
            return Number(parvaNum) === div || parsedId === div;
          });
          
          if (match) {
            const adhyayasCol = collection(match.ref, "adhyayas");
            let adhyayasSnap;
            try {
              const q = query(adhyayasCol, orderBy("adhyaya_number", "asc"));
              adhyayasSnap = await safeGetDocs(q);
            } catch (queryVerr) {
              try {
                const q = query(adhyayasCol, orderBy("chapter_number", "asc"));
                adhyayasSnap = await safeGetDocs(q);
              } catch (queryVerr2) {
                console.warn("[Firestore Scripture Loader] Failed direct Mahabharata adhyayas query with orderBy, trying unordered:", queryVerr2);
                adhyayasSnap = await safeGetDocs(adhyayasCol);
              }
            }
            
            if (!adhyayasSnap.empty) {
              console.log(`[Firestore Scripture Loader] Hit: Found ${adhyayasSnap.size} adhyayas for Mahabharata parva ${div} in direct path. Loading nested verses...`);
              
              const adhyayaDocs = adhyayasSnap.docs;
              const allVersesPromises = adhyayaDocs.map(async (adhyayaDoc) => {
                const aData = adhyayaDoc.data();
                const aNum = Number(aData.adhyaya_number ?? aData.adhyayaNumber ?? aData.adhyaya ?? aData.chapter_number ?? aData.chapterNumber ?? aData.chapter ?? aData.number ?? adhyayaDoc.id.replace(/[^0-9]/g, "") ?? 1);
                
                const versesCol = collection(adhyayaDoc.ref, "verses");
                let versesSnap;
                try {
                  const q = query(versesCol, orderBy("verse_number", "asc"));
                  versesSnap = await safeGetDocs(q);
                } catch (err) {
                  versesSnap = await safeGetDocs(versesCol);
                }
                
                return versesSnap.docs.map((vDoc) => {
                  const vData = vDoc.data();
                  const vNum = Number(vData.verse_number ?? vData.number ?? vDoc.id.replace(/[^0-9]/g, "") ?? 1);
                  const refVal = vData.reference ? String(vData.reference) : `${div}.${aNum}.${vNum}`;
                  return {
                    number: refVal,
                    originalText: extractVerseTextFirestore(vData),
                    transliteration: extractTranslitFirestore(vData),
                    translation: extractTranslFirestore(vData, extractVerseTextFirestore(vData))
                  };
                });
              });
              
              const resolvedVersesNested = await Promise.all(allVersesPromises);
              const flattenedVerses = resolvedVersesNested.flat();
              
              // Sort the flattened verses by their parsed parva.adhyaya.verse numbers
              flattenedVerses.sort((a, b) => {
                const partsA = String(a.number).split(".").map(Number);
                const partsB = String(b.number).split(".").map(Number);
                
                // Compare Parva
                if (partsA[0] !== partsB[0]) return (partsA[0] || 0) - (partsB[0] || 0);
                // Compare Adhyaya
                if (partsA[1] !== partsB[1]) return (partsA[1] || 0) - (partsB[1] || 0);
                // Compare Verse
                return (partsA[2] || 0) - (partsB[2] || 0);
              });

              return {
                introSummary: `Loaded Parva ${div} (Mahabharata) directly from your custom database 'interfaith-108' in Firestore.`,
                verses: flattenedVerses,
                commentary: `### Scholarly Commentary\n\nThis Mahabharata text was retrieved from your custom uploaded repository inside Firestore ('interfaith-108').`,
                interfaithParallels: [
                  {
                    religion: "Interfaith Insights",
                    source: "Academy Ledger",
                    similarity: "Matches with verified spiritual insights from world traditions.",
                    lesson: "Always follow the path of truth, righteousness, and devotion."
                  }
                ]
              };
            } else {
              // Direct verses under parva
              for (const vSub of ["verses", "Verses", "verse", "slokas", "shlokas"]) {
                const vCol = collection(match.ref, vSub);
                let vSnap;
                try {
                  vSnap = await safeGetDocs(query(vCol, orderBy("verse_number", "asc")));
                } catch {
                  vSnap = await safeGetDocs(vCol);
                }
                if (vSnap && !vSnap.empty) {
                  return formatFirestoreVerses(vSnap.docs, div, bookKey);
                }
              }
            }
          }
        }
      } catch (e) {
        console.warn("[Firestore Scripture Loader] Error fetching direct Hinduism Mahabharata path:", e);
      }
    }

    // Check if we are loading Yajurveda and search the specific path:
    // Collection Path: Holy Scripture Books/Hinduism/Yajurveda (यजुर्वेदः)
    // Shukla branch: shukla/chapters -> verses
    // Krishna branch: krishna/kandas -> prashnas -> verses
    if (k === "yajurveda" || k.startsWith("yajurveda")) {
      const branchOpt = typeof options === "string" ? options : options?.branch;
      const prashnaNumOpt = typeof options === "object" ? options?.prashnaNumber : undefined;
      const selectedBranch = branchOpt || (k.includes("shukla") ? "shukla" : k.includes("krishna") ? "krishna" : undefined);

      // --- SHUKLA BRANCH FETCHING ---
      if (selectedBranch === "shukla" || !selectedBranch) {
        try {
          const shuklaDocRef = doc(db, "Holy Scripture Books", "Hinduism", "Yajurveda (यजुर्वेदः)", "shukla");
          const chaptersColRef = collection(shuklaDocRef, "chapters");
          let chapSnap;
          try {
            chapSnap = await safeGetDocs(query(chaptersColRef, orderBy("chapter_number", "asc")));
          } catch (e) {
            chapSnap = await safeGetDocs(chaptersColRef);
          }

          if (!chapSnap.empty) {
            const matchChapter = chapSnap.docs.find((cDoc) => {
              const d = cDoc.data();
              const cNum = d.chapter_number ?? d.chapterNumber ?? d.chapter ?? d.number ?? cDoc.id;
              const parsedId = Number(cDoc.id.replace(/[^0-9]/g, ""));
              return Number(cNum) === div || parsedId === div;
            });

            if (matchChapter) {
              const versesCol = collection(matchChapter.ref, "verses");
              let versesSnap;
              try {
                versesSnap = await safeGetDocs(query(versesCol, orderBy("verse_number", "asc")));
              } catch (e) {
                versesSnap = await safeGetDocs(versesCol);
              }

              if (!versesSnap.empty) {
                console.log(`[Firestore Scripture Loader] Hit: Found ${versesSnap.size} verses for Shukla Yajurveda chapter ${div}.`);
                return formatFirestoreVerses(versesSnap.docs, div, "yajurveda_shukla");
              }
            }
          }
        } catch (shuklaErr) {
          console.warn("[Firestore Scripture Loader] Shukla branch scan error:", shuklaErr);
        }
      }

      // --- KRISHNA BRANCH FETCHING ---
      if (selectedBranch === "krishna" || !selectedBranch) {
        try {
          const krishnaCandidates = [
            doc(db, "Holy Scripture Books", "Hinduism", "Yajurveda (यजुर्वेदः)", "krishna"),
            doc(db, "books", "Yajurveda_Krishna"),
            doc(db, "Holy Scripture Books", "Hinduism", "Yajurveda_Krishna", "krishna")
          ];

          for (const krishnaDocRef of krishnaCandidates) {
            const kandasColRef = collection(krishnaDocRef, "kandas");
            let kandaSnap;
            try {
              kandaSnap = await safeGetDocs(query(kandasColRef, orderBy("kanda_number", "asc")));
            } catch (e) {
              try {
                kandaSnap = await safeGetDocs(kandasColRef);
              } catch (e2) {}
            }

            if (kandaSnap && !kandaSnap.empty) {
              const matchKanda = kandaSnap.docs.find((kDoc) => {
                const d = kDoc.data();
                const kNum = d.kanda_number ?? d.kandaNumber ?? d.kanda ?? d.chapter_number ?? d.number ?? kDoc.id;
                const parsedId = Number(kDoc.id.replace(/[^0-9]/g, ""));
                return Number(kNum) === div || parsedId === div;
              });

              if (matchKanda) {
                let prashnasSnap = null;
                const prashnaSubcols = ["prashanas", "prashnas", "adhyayas", "chapters"];
                for (const pSub of prashnaSubcols) {
                  const pCol = collection(matchKanda.ref, pSub);
                  try {
                    let testSnap;
                    try {
                      testSnap = await safeGetDocs(query(pCol, orderBy("prashana_number", "asc")));
                    } catch (e) {
                      try {
                        testSnap = await safeGetDocs(query(pCol, orderBy("prashna_number", "asc")));
                      } catch (e2) {
                        testSnap = await safeGetDocs(pCol);
                      }
                    }
                    if (!testSnap.empty) {
                      prashnasSnap = testSnap;
                      break;
                    }
                  } catch (err) {}
                }

                if (prashnasSnap && !prashnasSnap.empty) {
                  let prashnaDocs = prashnasSnap.docs;
                  if (prashnaNumOpt) {
                    const filtered = prashnaDocs.filter((pDoc) => {
                      const d = pDoc.data();
                      const pNum = d.prashana_number ?? d.prashanaNumber ?? d.prashna_number ?? d.prashnaNumber ?? d.prashna ?? d.prashana ?? d.chapter_number ?? d.number ?? pDoc.id;
                      const parsedId = Number(pDoc.id.replace(/[^0-9]/g, ""));
                      return Number(pNum) === prashnaNumOpt || parsedId === prashnaNumOpt;
                    });
                    if (filtered.length > 0) prashnaDocs = filtered;
                  }

                  console.log(`[Firestore Scripture Loader] Hit: Found ${prashnaDocs.length} prashanas for Krishna Yajurveda Kanda ${div}. Loading verses...`);
                  const allVersesPromises = prashnaDocs.map(async (pDoc) => {
                    const pData = pDoc.data();
                    const pNum = Number(pData.prashana_number ?? pData.prashanaNumber ?? pData.prashna_number ?? pData.prashnaNumber ?? pData.prashna ?? pData.prashana ?? pData.number ?? pDoc.id.replace(/[^0-9]/g, "") ?? 1);

                    const vCol = collection(pDoc.ref, "verses");
                    let vSnap;
                    try {
                      vSnap = await safeGetDocs(query(vCol, orderBy("verse_number", "asc")));
                    } catch (e) {
                      vSnap = await safeGetDocs(vCol);
                    }

                    return vSnap.docs.map((vDoc) => {
                      const vData = vDoc.data();
                      const vNum = Number(vData.verse_number ?? vData.number ?? vDoc.id.replace(/[^0-9]/g, "") ?? 1);
                      const refVal = vData.reference ? String(vData.reference) : `${div}.${pNum}.${vNum}`;
                      return {
                        number: refVal,
                        originalText: vData.text ?? vData.originalText ?? vData.cleanText ?? vData.text_content ?? "",
                        transliteration: vData.itx || vData.transliteration || "",
                        translation: vData.translation || vData.english || ""
                      };
                    });
                  });

                  const resolvedVersesNested = await Promise.all(allVersesPromises);
                  const flattenedVerses = resolvedVersesNested.flat();

                  flattenedVerses.sort((a, b) => {
                    const partsA = String(a.number).split(".").map(Number);
                    const partsB = String(b.number).split(".").map(Number);
                    if (partsA[0] !== partsB[0]) return (partsA[0] || 0) - (partsB[0] || 0);
                    if (partsA[1] !== partsB[1]) return (partsA[1] || 0) - (partsB[1] || 0);
                    return (partsA[2] || 0) - (partsB[2] || 0);
                  });

                  return {
                    introSummary: `Loaded Kanda ${div} (Krishna Yajurveda) directly from your custom database 'interfaith-108' in Firestore.`,
                    verses: flattenedVerses,
                    commentary: `### Scholarly Commentary\n\nThis Yajurveda text was retrieved from your custom uploaded repository inside Firestore ('interfaith-108').`,
                    interfaithParallels: [
                      {
                        religion: "Interfaith Insights",
                        source: "Academy Ledger",
                        similarity: "Matches with verified spiritual insights from world traditions.",
                        lesson: "Always follow the path of truth, righteousness, and devotion."
                      }
                    ]
                  };
                } else {
                  const vCol = collection(matchKanda.ref, "verses");
                  let vSnap;
                  try {
                    vSnap = await safeGetDocs(query(vCol, orderBy("verse_number", "asc")));
                  } catch (e) {
                    vSnap = await safeGetDocs(vCol);
                  }
                  if (!vSnap.empty) {
                    return formatFirestoreVerses(vSnap.docs, div, bookKey);
                  }
                }
              }
            }
          }
        } catch (krishnaErr) {
          console.warn("[Firestore Scripture Loader] Krishna branch scan error:", krishnaErr);
        }
      }
    }

    // Check if we are loading Atharvaveda and search the specific path:
    // Holy Scripture Books -> Hinduism -> Atharvaveda (अथर्ववेद) -> [chapterDoc] -> verses
    if (k === "atharvaveda") {
      try {
        let directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Atharvaveda (अथर्ववेद)");
        let snap;
        try {
          const q = query(directColRef, orderBy("chapter_number", "asc"));
          snap = await safeGetDocs(q);
        } catch (queryChErr) {
          try {
            const q = query(directColRef, orderBy("kanda_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr2) {
            snap = await safeGetDocs(directColRef);
          }
        }
        
        if (snap.empty) {
          console.log("[Firestore Scripture Loader] Subcollection 'Atharvaveda (अथर्ववेद)' empty or not found. Falling back to 'Atharvaveda'...");
          directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Atharvaveda");
          try {
            const q = query(directColRef, orderBy("chapter_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr) {
            try {
              const q = query(directColRef, orderBy("kanda_number", "asc"));
              snap = await safeGetDocs(q);
            } catch (queryChErr2) {
              snap = await safeGetDocs(directColRef);
            }
          }
        }
        
        if (!snap.empty) {
          const match = snap.docs.find((docSnap) => {
            const data = docSnap.data();
            const num = data.chapter_number ?? data.chapterNumber ?? data.chapter ?? data.kanda_number ?? data.kandaNumber ?? data.kanda ?? data.number ?? docSnap.id;
            const parsedId = Number(docSnap.id.replace(/[^0-9]/g, ""));
            return Number(num) === div || parsedId === div;
          });
          
          if (match) {
            for (const vSubcol of ["verses", "Verses", "verse", "mantras", "Mantras", "slokas", "Shlokas", "shlokas"]) {
              const versesCol = collection(match.ref, vSubcol);
              let versesSnap;
              try {
                const q = query(versesCol, orderBy("verse_number", "asc"));
                versesSnap = await safeGetDocs(q);
              } catch (queryVerr) {
                try {
                  const q = query(versesCol, orderBy("number", "asc"));
                  versesSnap = await safeGetDocs(q);
                } catch {
                  versesSnap = await safeGetDocs(versesCol);
                }
              }
              if (versesSnap && !versesSnap.empty) {
                console.log(`[Firestore Scripture Loader] Hit: Found ${versesSnap.size} verses for Atharvaveda chapter ${div} in direct path: 'Holy Scripture Books' -> 'Hinduism' -> 'Atharvaveda (अथर्ववेद)' -> '${vSubcol}'`);
                return formatFirestoreVerses(versesSnap.docs, div, bookKey);
              }
            }

            // Check nested suktas / hymns / anuvakas -> verses
            for (const subcolName of ["suktas", "Suktas", "hymns", "anuvakas", "chapters", "padas"]) {
              const sCol = collection(match.ref, subcolName);
              let sSnap;
              try {
                sSnap = await safeGetDocs(query(sCol, orderBy("sukta_number", "asc")));
              } catch {
                try {
                  sSnap = await safeGetDocs(query(sCol, orderBy("number", "asc")));
                } catch {
                  sSnap = await safeGetDocs(sCol);
                }
              }
              if (sSnap && !sSnap.empty) {
                const nestedPromises = sSnap.docs.map(async (sDoc, sIdx) => {
                  const sData = sDoc.data();
                  const sNum = Number(sData.sukta_number ?? sData.sukta ?? sData.chapter_number ?? sData.number ?? (sDoc.id.replace(/[^0-9]/g, "") || (sIdx + 1)));
                  for (const vSub of ["verses", "Verses", "verse", "mantras", "richas"]) {
                    const vCol = collection(sDoc.ref, vSub);
                    let vSnap;
                    try {
                      vSnap = await safeGetDocs(query(vCol, orderBy("verse_number", "asc")));
                    } catch {
                      vSnap = await safeGetDocs(vCol);
                    }
                    if (vSnap && !vSnap.empty) {
                      return vSnap.docs.map((docSnap, vIdx) => {
                        const d = docSnap.data();
                        const vNum = Number((d.verse_number ?? d.verseNumber ?? d.number ?? docSnap.id.replace(/[^0-9]/g, "")) || (vIdx + 1));
                        return {
                          number: `${div}.${sNum}.${vNum}`,
                          originalText: extractVerseTextFirestore(d),
                          transliteration: extractTranslitFirestore(d),
                          translation: extractTranslFirestore(d, extractVerseTextFirestore(d))
                        };
                      });
                    }
                  }
                  return [];
                });
                const nested = await Promise.all(nestedPromises);
                const flatVerses = nested.flat();
                if (flatVerses.length > 0) {
                  return {
                    introSummary: `Loaded Chapter ${div} (Atharvaveda) directly from your custom database 'interfaith-108' in Firestore.`,
                    verses: flatVerses,
                    commentary: `### Scholarly Commentary\n\nThis Atharvaveda text was retrieved from your custom uploaded repository inside Firestore ('interfaith-108').`,
                    interfaithParallels: [
                      {
                        religion: "Interfaith Insights",
                        source: "Academy Ledger",
                        similarity: "Matches with verified spiritual insights from world traditions.",
                        lesson: "Always follow the path of truth, righteousness, and devotion."
                      }
                    ]
                  };
                }
              }
            }
          }
        }
      } catch (e) {
        console.warn("[Firestore Scripture Loader] Error fetching direct Hinduism Atharvaveda path:", e);
      }
    }

    // Check if we are loading Samaveda and search the specific path:
    // Holy Scripture Books -> Hinduism -> Samaveda (सामवेद) -> [chapterDoc] -> verses
    if (k === "samaveda") {
      try {
        let directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Samaveda (सामवेद)");
        let snap;
        try {
          const q = query(directColRef, orderBy("chapter_number", "asc"));
          snap = await safeGetDocs(q);
        } catch (queryChErr) {
          try {
            const q = query(directColRef, orderBy("part_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr2) {
            snap = await safeGetDocs(directColRef);
          }
        }
        
        if (snap.empty) {
          console.log("[Firestore Scripture Loader] Subcollection 'Samaveda (सामवेद)' empty or not found. Falling back to 'Samaveda'...");
          directColRef = collection(db, "Holy Scripture Books", "Hinduism", "Samaveda");
          try {
            const q = query(directColRef, orderBy("chapter_number", "asc"));
            snap = await safeGetDocs(q);
          } catch (queryChErr) {
            try {
              const q = query(directColRef, orderBy("part_number", "asc"));
              snap = await safeGetDocs(q);
            } catch (queryChErr2) {
              snap = await safeGetDocs(directColRef);
            }
          }
        }
        
        if (!snap.empty) {
          const match = snap.docs.find((docSnap) => {
            const data = docSnap.data();
            const num = data.chapter_number ?? data.chapterNumber ?? data.chapter ?? data.part_number ?? data.partNumber ?? data.part ?? data.number ?? docSnap.id;
            const parsedId = Number(docSnap.id.replace(/[^0-9]/g, ""));
            return Number(num) === div || parsedId === div;
          });
          
          if (match) {
            for (const vSubcol of ["verses", "Verses", "verse", "mantras", "Mantras", "slokas", "Shlokas", "shlokas"]) {
              const versesCol = collection(match.ref, vSubcol);
              let versesSnap;
              try {
                const q = query(versesCol, orderBy("verse_number", "asc"));
                versesSnap = await safeGetDocs(q);
              } catch (queryVerr) {
                try {
                  const q = query(versesCol, orderBy("number", "asc"));
                  versesSnap = await safeGetDocs(q);
                } catch {
                  versesSnap = await safeGetDocs(versesCol);
                }
              }
              if (versesSnap && !versesSnap.empty) {
                console.log(`[Firestore Scripture Loader] Hit: Found ${versesSnap.size} verses for Samaveda chapter ${div} in direct path: 'Holy Scripture Books' -> 'Hinduism' -> 'Samaveda (सामवेद)' -> '${vSubcol}'`);
                return formatFirestoreVerses(versesSnap.docs, div, bookKey);
              }
            }

            // Check nested suktas / hymns / padas -> verses
            for (const subcolName of ["suktas", "Suktas", "hymns", "anuvakas", "chapters", "padas"]) {
              const sCol = collection(match.ref, subcolName);
              let sSnap;
              try {
                sSnap = await safeGetDocs(query(sCol, orderBy("sukta_number", "asc")));
              } catch {
                try {
                  sSnap = await safeGetDocs(query(sCol, orderBy("number", "asc")));
                } catch {
                  sSnap = await safeGetDocs(sCol);
                }
              }
              if (sSnap && !sSnap.empty) {
                const nestedPromises = sSnap.docs.map(async (sDoc, sIdx) => {
                  const sData = sDoc.data();
                  const sNum = Number(sData.sukta_number ?? sData.sukta ?? sData.chapter_number ?? sData.number ?? (sDoc.id.replace(/[^0-9]/g, "") || (sIdx + 1)));
                  for (const vSub of ["verses", "Verses", "verse", "mantras", "richas"]) {
                    const vCol = collection(sDoc.ref, vSub);
                    let vSnap;
                    try {
                      vSnap = await safeGetDocs(query(vCol, orderBy("verse_number", "asc")));
                    } catch {
                      vSnap = await safeGetDocs(vCol);
                    }
                    if (vSnap && !vSnap.empty) {
                      return vSnap.docs.map((docSnap, vIdx) => {
                        const d = docSnap.data();
                        const vNum = Number((d.verse_number ?? d.verseNumber ?? d.number ?? docSnap.id.replace(/[^0-9]/g, "")) || (vIdx + 1));
                        return {
                          number: `${div}.${sNum}.${vNum}`,
                          originalText: extractVerseTextFirestore(d),
                          transliteration: extractTranslitFirestore(d),
                          translation: extractTranslFirestore(d, extractVerseTextFirestore(d))
                        };
                      });
                    }
                  }
                  return [];
                });
                const nested = await Promise.all(nestedPromises);
                const flatVerses = nested.flat();
                if (flatVerses.length > 0) {
                  return {
                    introSummary: `Loaded Chapter ${div} (Samaveda) directly from your custom database 'interfaith-108' in Firestore.`,
                    verses: flatVerses,
                    commentary: `### Scholarly Commentary\n\nThis Samaveda text was retrieved from your custom uploaded repository inside Firestore ('interfaith-108').`,
                    interfaithParallels: [
                      {
                        religion: "Interfaith Insights",
                        source: "Academy Ledger",
                        similarity: "Matches with verified spiritual insights from world traditions.",
                        lesson: "Always follow the path of truth, righteousness, and devotion."
                      }
                    ]
                  };
                }
              }
            }
          }
        }
      } catch (e) {
        console.warn("[Firestore Scripture Loader] Error fetching direct Hinduism Samaveda path:", e);
      }
    }

    // Check if we are loading Mahapuranas or Upapuranas or Principal Upanishads and search the specific path:
    // Holy Scripture Books -> Hinduism -> Principal Upanishads (उपनिषद्) / Upapuranas (उपपुराण) / Mahapuranas (महापुराणाणि) -> [doc]
    if (k === "mahapuranas" || k === "upapuranas" || k === "upanishads" || k.includes("purana") || k.includes("devi") || k.includes("bhagavata") || k.includes("shiva") || k.includes("upanishad")) {
      try {
        const candidatePuranasCols = (k === "upapuranas" || k.includes("upapurana") || k.includes("devi")) ? [
  collection(db, "Holy Scripture Books", "Hinduism", "Upapuranas (उपपुराण)"),
  collection(db, "Holy Scripture Books", "Hinduism", "Upapuranas (उपपुराणानि)"),
  collection(db, "Holy Scripture Books", "Hinduism", "Upapuranas"),
  collection(db, "Holy Scripture Books", "hinduism", "Upapuranas (उपपुराण)"),
  collection(db, "Holy Scripture Books", "hinduism", "Upapuranas"),
  collection(db, "Upapuranas (उपपुराण)"),
  collection(db, "Upapuranas"),
  collection(db, "Holy Scripture Books", "Hinduism", "Mahapuranas (महापुराणाणि)"),
  collection(db, "Holy Scripture Books", "Hinduism", "Mahapuranas")
] : (k === "upanishads" || k.includes("upanishad")) ? [
  collection(db, "Holy Scripture Books", "Hinduism", " Principal Upanishads (उपनिषद्)"),
  collection(db, "Holy Scripture Books", "Hinduism", "Principal Upanishads (उपनिषद्)"),
  collection(db, "Holy Scripture Books", "Hinduism", " Principal Upanishads"),
  collection(db, "Holy Scripture Books", "Hinduism", "Principal Upanishads"),
  collection(db, "Holy Scripture Books", "Hinduism", " Upanishads (उपनिषद्)"),
  collection(db, "Holy Scripture Books", "Hinduism", "Upanishads (उपनिषद्)"),
  collection(db, "Holy Scripture Books", "Hinduism", "Upanishads"),
  collection(db, "Holy Scripture Books", "hinduism", " Principal Upanishads (उपनिषद्)"),
  collection(db, "Holy Scripture Books", "hinduism", "Principal Upanishads (उपनिषद्)"),
  collection(db, "Holy Scripture Books", "hinduism", "Principal Upanishads"),
  collection(db, " Principal Upanishads (उपनिषद्)"),
  collection(db, "Principal Upanishads (उपनिषद्)"),
  collection(db, "Principal Upanishads")
] : [
  collection(db, "Holy Scripture Books", "Hinduism", "Mahapuranas (महापुराणाणि)"),
  collection(db, "Holy Scripture Books", "Hinduism", "Mahapuranas"),
  collection(db, "Holy Scripture Books", "Hinduism", "Upapuranas (उपपुराण)"),
  collection(db, "Holy Scripture Books", "Hinduism", "Upapuranas"),
  collection(db, "Holy Scripture Books", "Hinduism", "Puranas (पुराणानी)"),
  collection(db, "Holy Scripture Books", "Hinduism", "Puranas"),
  collection(db, "Holy Scripture Books", "hinduism", "Mahapuranas (महापुराणाणि)"),
  collection(db, "Holy Scripture Books", "hinduism", "Mahapuranas"),
  collection(db, "Mahapuranas (महापुराणाणि)"),
  collection(db, "Mahapuranas")
];

        let puranasSnap = null;
        for (const pColRef of candidatePuranasCols) {
          try {
            const snap = await safeGetDocs(pColRef);
            if (snap && !snap.empty) {
              puranasSnap = snap;
              break;
            }
          } catch (e) {}
        }

        if (puranasSnap && !puranasSnap.empty) {
          // If option listPuranas or listUpanishads is requested, return the available documents list
          if (options?.listPuranas || options?.listUpanishads) {
            return puranasSnap.docs.map((pDoc, idx) => {
              const d = pDoc.data();
              let uNum = Number(d.upanishad_number ?? d.upanishadNumber ?? d.purana_number ?? d.puranaNumber ?? d.number ?? d.chapter_number ?? d.chapterNumber);
              if (!uNum || isNaN(uNum)) {
                const norm = pDoc.id.toLowerCase().replace(/upanishad|upnishad/g, "").replace(/[^a-z]/g, "").trim();
                const matched = UPANISHADS_108.find(u => {
                  const uClean = u.name.toLowerCase().replace(/[^a-z]/g, "");
                  return uClean === norm || norm.startsWith(uClean) || uClean.startsWith(norm);
                });
                uNum = matched ? matched.number : (idx + 1);
              }
              return {
                id: pDoc.id,
                puranaNumber: uNum,
                upanishadNumber: uNum,
                bookTitle: d.book_title || d.upanishad_title || d.upanishad_name || d.title || d.name || pDoc.id,
                docId: pDoc.id
              };
            }).sort((a, b) => a.upanishadNumber - b.upanishadNumber);
          }

          let puranaOpt = typeof options === "string" 
            ? options 
            : (options?.upanishadName || options?.upanishad || options?.upanishadDoc || options?.upanishadId || options?.puranaName || options?.purana || options?.puranaDoc || options?.puranaId || options?.bookTitle || options?.title);

          if (!puranaOpt && (k.includes("purana") || k.includes("devi") || k.includes("bhagavata") || k.includes("shiva") || k.includes("upanishad")) && k !== "mahapuranas" && k !== "upapuranas" && k !== "upanishads") {
            puranaOpt = bookKey.replace(/_/g, " ");
          }

          // Canonical 18 Mahapuranas order mapping (Division 1 = Brahma Purana with 246 chapters)
          const MAHAPURANAS_CANONICAL_LIST = [
            "Brahma Purana",
            "Padma Purana",
            "Vishnu Purana",
            "Shiva Purana",
            "Bhagavata Purana",
            "Narada Purana",
            "Markandeya Purana",
            "Agni Purana",
            "Bhavishya Purana",
            "Brahmavaivarta Purana",
            "Linga Purana",
            "Varaha Purana",
            "Skanda Purana",
            "Vamana Purana",
            "Kurma Purana",
            "Matsya Purana",
            "Garuda Purana",
            "Brahmanda Purana"
          ];

          if (!puranaOpt && (k === "mahapuranas" || k.includes("purana")) && div && div >= 1 && div <= MAHAPURANAS_CANONICAL_LIST.length) {
            puranaOpt = MAHAPURANAS_CANONICAL_LIST[div - 1];
          }

          let matchedPuranaDoc = null;

          if (puranaOpt) {
            const normOpt = String(puranaOpt).toLowerCase().trim().replace(/_/g, " ").replace(/^\d+\.\s*/, "").replace(/[^a-z0-9\s]/g, "");
            const optSlug = normOpt.replace(/upanishad/g, "").replace(/[^a-z]/g, "").trim();
            matchedPuranaDoc = puranasSnap.docs.find((pDoc) => {
              const d = pDoc.data();
              const pTitle = String(d.book_title || d.upanishad_title || d.upanishad_name || d.title || d.name || pDoc.id).toLowerCase().trim().replace(/_/g, " ").replace(/^\d+\.\s*/, "").replace(/[^a-z0-9\s]/g, "");
              const pIdNorm = pDoc.id.toLowerCase().trim().replace(/_/g, " ").replace(/^\d+\.\s*/, "").replace(/[^a-z0-9\s]/g, "");
              if (pIdNorm === normOpt || pTitle === normOpt || pTitle.includes(normOpt) || normOpt.includes(pTitle) || pIdNorm.includes(normOpt) || normOpt.includes(pIdNorm)) {
                return true;
              }
              const dSlug = (d.slug || "").toLowerCase().trim();
              if (dSlug && optSlug && (dSlug === optSlug || optSlug.includes(dSlug) || dSlug.includes(optSlug))) {
                return true;
              }
              const parenMatch = pDoc.id.match(/\(([^)]+)\)/);
              if (parenMatch) {
                const parenNorm = parenMatch[1].toLowerCase().replace(/upanishad|upnishad/g, "").replace(/[^a-z]/g, "").trim();
                if (parenNorm && optSlug && (parenNorm === optSlug || optSlug.includes(parenNorm) || parenNorm.includes(optSlug))) {
                  return true;
                }
              }
              return false;
            });
          }

          if (!matchedPuranaDoc && div) {
            matchedPuranaDoc = puranasSnap.docs.find((pDoc, idx) => {
              const d = pDoc.data();
              const pNum = Number(d.upanishad_number ?? d.upanishadNumber ?? d.purana_number ?? d.puranaNumber ?? d.number ?? d.chapter_number ?? d.chapterNumber ?? (idx + 1));
              return pNum === div || Number(pDoc.id.replace(/[^0-9]/g, "")) === div;
            });

            if (!matchedPuranaDoc && (k === "upanishads" || k.includes("upanishad"))) {
              const NUMBER_TO_SLUG: Record<number, string> = {
                20: "brahmabindu",
                73: "mantrika",
                88: "bhavana",
                89: "rudrahridaya",
                90: "yogakundalini",
                91: "bhasma",
                92: "rudrakshajabala",
                93: "ganapati",
                94: "darshana",
                95: "tarasara",
                96: "mahavakya",
                97: "panchabrahma",
                98: "varaha",
                99: "katharudra",
                100: "naradaparivrajaka",
                101: "sita",
                102: "sarvasara",
                103: "shukarahasya",
                104: "yajnavalkya",
                105: "atmabodha",
                106: "niralamba",
                107: "muktika",
                108: "nadabindu"
              };
              const targetSlug = NUMBER_TO_SLUG[div];
              if (targetSlug) {
                matchedPuranaDoc = puranasSnap.docs.find((pDoc) => {
                  const d = pDoc.data();
                  const dSlug = (d.slug || "").toLowerCase().trim();
                  if (dSlug === targetSlug) return true;
                  const pIdNorm = pDoc.id.toLowerCase().replace(/[^a-z]/g, "");
                  return pIdNorm.includes(targetSlug);
                });
              }

              if (!matchedPuranaDoc) {
                const canonical = UPANISHADS_108.find(u => u.number === div);
                if (canonical) {
                  const canonClean = canonical.name.toLowerCase().replace(/[^a-z]/g, "");
                  matchedPuranaDoc = puranasSnap.docs.find((pDoc) => {
                    const d = pDoc.data();
                    const dSlug = (d.slug || "").toLowerCase().trim();
                    if (dSlug && (dSlug === canonClean || canonClean.includes(dSlug))) return true;
                    const parenMatch = pDoc.id.match(/\(([^)]+)\)/);
                    if (parenMatch) {
                      const parenClean = parenMatch[1].toLowerCase().replace(/upanishad|upnishad/g, "").replace(/[^a-z]/g, "").trim();
                      if (parenClean && (parenClean === canonClean || parenClean.includes(canonClean) || canonClean.includes(parenClean))) return true;
                    }
                    const norm = pDoc.id.toLowerCase().replace(/upanishad|upnishad/g, "").replace(/[^a-z]/g, "").trim();
                    return norm === canonClean || norm.startsWith(canonClean) || canonClean.startsWith(norm);
                  });
                }
              }
            }
          }

          if (!matchedPuranaDoc && puranasSnap.docs.length > 0) {
            matchedPuranaDoc = puranasSnap.docs[0];
          }

          if (matchedPuranaDoc) {
            const pData = matchedPuranaDoc.data();
            const puranaName = matchedPuranaDoc.id;
            const puranaTitle = pData.book_title || pData.upanishad_title || pData.upanishad_name || pData.title || puranaName;

            // Check tier-2 subcollections: chapters (first for Upanishads), khandas, adhyayas, vallis, skandhas, cantos, samhitas, sections, brahmanas
            const tier2SubcolCandidates = (k === "upanishads" || k.includes("upanishad"))
              ? [
                  "chapters", "Chapters",
                  "khandas", "Khandas",
                  "adhyayas", "Adhyayas",
                  "vallis", "Vallis", "valli",
                  "sections", "Sections",
                  "brahmanas", "Brahmanas",
                  "anuvakas", "Anuvakas"
                ]
              : [
                  "khandas", "Khandas",
                  "adhyayas", "Adhyayas",
                  "vallis", "Vallis", "valli",
                  "skandhas", "Skandhas",
                  "samhitas", "Samhitas",
                  "cantos", "Cantos",
                  "skandas", "Skandas",
                  "chapters", "Chapters",
                  "sections", "Sections",
                  "brahmanas", "Brahmanas",
                  "anuvakas", "Anuvakas"
                ];
            let tier2Snap = null;
            let matchedTier2Name = "";

            for (const subName of tier2SubcolCandidates) {
              const subRef = collection(matchedPuranaDoc.ref, subName);
              try {
                let testSnap = null;
                for (const oField of ["khanda_number", "adhyaya_number", "valli_number", "skandha_number", "samhita_number", "canto_number", "chapter_number", "brahmana_number", "anuvaka_number", "number"]) {
                  try {
                    const osnap = await safeGetDocs(query(subRef, orderBy(oField, "asc")));
                    if (osnap && !osnap.empty) {
                      testSnap = osnap;
                      break;
                    }
                  } catch (oe) {}
                }
                if (!testSnap || testSnap.empty) {
                  testSnap = await safeGetDocs(subRef);
                }
                if (testSnap && !testSnap.empty) {
                  tier2Snap = testSnap;
                  matchedTier2Name = subName.toLowerCase();
                  break;
                }
              } catch (e) {}
            }

            if (!tier2Snap || tier2Snap.empty) {
              // Direct verses/mantras under the document (common for Upanishads)
              let directVersesSnap: any = null;
              for (const vSubcol of ["verses", "Verses", "verse", "Verse", "mantras", "Mantras", "mantra", "Mantra", "slokas", "Shlokas", "shlokas", "richas", "lines", "text", "shlok"]) {
                const vColRef = collection(matchedPuranaDoc.ref, vSubcol);
                for (const vOrd of ["verse_number", "number", "mantra_number", "sloka_number", "shloka_number", "richa_number"]) {
                  try {
                    const testSnap = await safeGetDocs(query(vColRef, orderBy(vOrd, "asc")));
                    if (testSnap && !testSnap.empty) {
                      directVersesSnap = testSnap;
                      break;
                    }
                  } catch (e) {}
                }
                if (!directVersesSnap || directVersesSnap.empty) {
                  try {
                    const testSnap = await safeGetDocs(vColRef);
                    if (testSnap && !testSnap.empty) {
                      directVersesSnap = testSnap;
                      break;
                    }
                  } catch (e) {}
                }
                if (directVersesSnap && !directVersesSnap.empty) break;
              }

              if (directVersesSnap && !directVersesSnap.empty) {
                console.log(`[Firestore Scripture Loader] Hit: Found ${directVersesSnap.size} direct verses for ${puranaTitle} in custom database 'interfaith-108'.`);
                return formatFirestoreVerses(directVersesSnap.docs, div || 1, bookKey);
              }
            }

            if (tier2Snap && !tier2Snap.empty) {
              if (matchedTier2Name === "chapters" || matchedTier2Name === "adhyayas" || matchedTier2Name === "khandas" || matchedTier2Name === "vallis" || matchedTier2Name === "valli" || matchedTier2Name === "sections") {
                // Direct chapters/khandas/vallis -> verses
                const targetChapNum = typeof options === "object" && options?.chapterNumber !== undefined 
                  ? Number(options.chapterNumber) 
                  : (typeof options === "object" && options?.chapter !== undefined 
                    ? Number(options.chapter) 
                    : (k === "mahapuranas" ? 1 : div));

                let matchChap = tier2Snap.docs.find((cDoc) => {
                  const cd = cDoc.data();
                  const cNum = cd.chapter_number ?? cd.chapterNumber ?? cd.adhyaya_number ?? cd.khanda_number ?? cd.valli_number ?? cd.number ?? cDoc.id.replace(/[^0-9]/g, "");
                  return Number(cNum) === targetChapNum || cDoc.id === `chapter_${targetChapNum}` || cDoc.id === `chapter${targetChapNum}`;
                });

                if (!matchChap && tier2Snap.docs.length > 0) {
                  matchChap = tier2Snap.docs[0];
                }

                if (matchChap) {
                  let versesSnap: any = null;
                  for (const vSubcol of ["verses", "Verses", "verse", "Verse", "slokas", "Shlokas", "shlokas", "mantras", "Mantras", "richas", "lines"]) {
                    const versesColRef = collection(matchChap.ref, vSubcol);
                    for (const vOrd of ["verse_number", "number", "sloka_number", "mantra_number", "shloka_number"]) {
                      try {
                        const testSnap = await safeGetDocs(query(versesColRef, orderBy(vOrd, "asc")));
                        if (testSnap && !testSnap.empty) {
                          versesSnap = testSnap;
                          break;
                        }
                      } catch {}
                    }
                    if (!versesSnap || versesSnap.empty) {
                      try {
                        const testSnap = await safeGetDocs(versesColRef);
                        if (testSnap && !testSnap.empty) {
                          versesSnap = testSnap;
                          break;
                        }
                      } catch {}
                    }
                    if (versesSnap && !versesSnap.empty) break;
                  }

                  if (versesSnap && !versesSnap.empty) {
                    console.log(`[Firestore Scripture Loader] Hit: Found ${versesSnap.size} verses for ${puranaTitle} sub-division ${targetChapNum} in custom database 'interfaith-108'.`);
                    const baseResult = formatFirestoreVerses(versesSnap.docs, targetChapNum, bookKey);

                    // Compile chapters list for navigation dropdown in Reading Desk (e.g. 246 chapters for Brahma Purana)
                    const chapterList = tier2Snap.docs.map((cDoc: any, idx: number) => {
                      const cd = cDoc.data();
                      const cNum = Number(
                        (cd.chapter_number ?? cd.chapterNumber ?? cd.adhyaya_number ?? cd.khanda_number ?? cd.valli_number ?? cd.number ?? String(cDoc.id).replace(/[^0-9]/g, "")) || (idx + 1)
                      );
                      const cTitle = cd.chapter_title ?? cd.title ?? cd.name ?? `Chapter ${cNum}`;
                      return {
                        number: cNum,
                        title: cTitle,
                        verseCount: cd.verse_count || cd.verseCount || 0
                      };
                    }).sort((a: any, b: any) => a.number - b.number);

                    return {
                      ...baseResult,
                      chapters: chapterList.length > 0 ? chapterList : undefined,
                      chapterNumber: targetChapNum,
                      chapterTitle: matchChap.data()?.chapter_title || `Chapter ${targetChapNum}`,
                      bookTitle: puranaTitle
                    };
                  }
                }
              } else {
                // skandhas, cantos, samhitas, khandas -> chapters/khandas -> verses
                const targetSkandhaNum = typeof options === "object" ? (options?.skandhaNumber || options?.skandha || options?.cantoNumber || options?.canto || options?.samhitaNumber || options?.samhita || options?.khandaNumber || options?.khanda) : undefined;
                let skandhaDocsToScan = tier2Snap.docs;

                if (targetSkandhaNum) {
                  const matchSkandha = tier2Snap.docs.find((sDoc) => {
                    const sd = sDoc.data();
                    const sNum = sd.skandha_number ?? sd.skandhaNumber ?? sd.canto_number ?? sd.cantoNumber ?? sd.samhita_number ?? sd.samhitaNumber ?? sd.khanda_number ?? sd.number ?? sd.id ?? sDoc.id.replace(/[^0-9]/g, "");
                    return Number(sNum) === Number(targetSkandhaNum) || sDoc.id === String(targetSkandhaNum) || sDoc.id === `skandha_${targetSkandhaNum}` || sDoc.id === `samhita_${targetSkandhaNum}` || sDoc.id === `khanda_${targetSkandhaNum}`;
                  });
                  if (matchSkandha) {
                    skandhaDocsToScan = [matchSkandha];
                  }
                } else if (div && tier2Snap.docs.length > 1) {
                  const matchSkandha = tier2Snap.docs.find((sDoc) => {
                    const sd = sDoc.data();
                    const sNum = sd.skandha_number ?? sd.skandhaNumber ?? sd.canto_number ?? sd.cantoNumber ?? sd.samhita_number ?? sd.samhitaNumber ?? sd.khanda_number ?? sd.number ?? sd.id ?? sDoc.id.replace(/[^0-9]/g, "");
                    return Number(sNum) === div || sDoc.id === `skandha_${div}` || sDoc.id === `samhita_${div}` || sDoc.id === `khanda_${div}`;
                  });
                  if (matchSkandha) {
                    skandhaDocsToScan = [matchSkandha];
                  }
                }

                const targetChapNum = typeof options === "object" && options?.chapterNumber !== undefined 
                  ? Number(options.chapterNumber) 
                  : div;

                let allVersesFound: any[] = [];

                for (const sDoc of skandhaDocsToScan) {
                  const sData = sDoc.data();
                  const sNum = Number(sData.skandha_number ?? sData.skandhaNumber ?? sData.canto_number ?? sData.cantoNumber ?? sData.samhita_number ?? sData.samhitaNumber ?? sData.khanda_number ?? (sDoc.id.replace(/[^0-9]/g, "") || 1));

                  // 1. Check for nested chapters / adhyayas subcol
                  let chapSnap: any = null;
                  for (const cSubName of ["chapters", "Chapters", "adhyayas", "Adhyayas", "khandas", "Khandas", "sections", "Sections"]) {
                    const chapColRef = collection(sDoc.ref, cSubName);
                    for (const cOrd of ["chapter_number", "adhyaya_number", "khanda_number", "number"]) {
                      try {
                        const testSnap = await safeGetDocs(query(chapColRef, orderBy(cOrd, "asc")));
                        if (testSnap && !testSnap.empty) {
                          chapSnap = testSnap;
                          break;
                        }
                      } catch (e) {}
                    }
                    if (!chapSnap || chapSnap.empty) {
                      try {
                        const testSnap = await safeGetDocs(chapColRef);
                        if (testSnap && !testSnap.empty) {
                          chapSnap = testSnap;
                        }
                      } catch (e) {}
                    }
                    if (chapSnap && !chapSnap.empty) break;
                  }

                  if (chapSnap && !chapSnap.empty) {
                    let chapDocsToScan = chapSnap.docs;
                    if (targetChapNum) {
                      const matchChap = chapSnap.docs.find((cDoc: any) => {
                        const cd = cDoc.data();
                        const cNum = cd.chapter_number ?? cd.chapterNumber ?? cd.adhyaya_number ?? cd.number ?? cDoc.id.replace(/[^0-9]/g, "");
                        return Number(cNum) === targetChapNum || cDoc.id === `chapter_${targetChapNum}` || cDoc.id === `adhyaya_${targetChapNum}`;
                      });
                      if (matchChap) {
                        chapDocsToScan = [matchChap];
                      }
                    }

                    for (const cDoc of chapDocsToScan) {
                      const cd = cDoc.data();
                      const cNum = Number(cd.chapter_number ?? cd.chapterNumber ?? cd.adhyaya_number ?? (cDoc.id.replace(/[^0-9]/g, "") || 1));

                      // Direct verses under chapter
                      let versesSnap: any = null;
                      for (const vSubcol of ["verses", "Verses", "verse", "Verse", "slokas", "Shlokas", "mantras", "Mantras", "richas"]) {
                        const versesColRef = collection(cDoc.ref, vSubcol);
                        for (const vOrd of ["verse_number", "number", "sloka_number", "mantra_number"]) {
                          try {
                            const testSnap = await safeGetDocs(query(versesColRef, orderBy(vOrd, "asc")));
                            if (testSnap && !testSnap.empty) {
                              versesSnap = testSnap;
                              break;
                            }
                          } catch {}
                        }
                        if (!versesSnap || versesSnap.empty) {
                          try {
                            const testSnap = await safeGetDocs(versesColRef);
                            if (testSnap && !testSnap.empty) {
                              versesSnap = testSnap;
                              break;
                            }
                          } catch {}
                        }
                        if (versesSnap && !versesSnap.empty) break;
                      }

                      if (versesSnap && !versesSnap.empty) {
                        const formatted = versesSnap.docs.map((vDoc: any) => {
                          const vd = vDoc.data();
                          const vNum = Number(vd.verse_number ?? vd.verseNumber ?? vd.number ?? (vDoc.id.replace(/[^0-9]/g, "") || 1));
                          const refVal = vd.reference ? String(vd.reference) : `${sNum}.${cNum}.${vNum}`;
                          const textVal = extractVerseTextFirestore(vd);
                          const translitVal = extractTranslitFirestore(vd);
                          const translVal = extractTranslFirestore(vd, textVal);

                          return {
                            number: refVal,
                            originalText: textVal,
                            transliteration: translitVal,
                            translation: translVal
                          };
                        });
                        allVersesFound.push(...formatted);
                      } else {
                        // Deep tier-4: check if cDoc is a Khanda (e.g. Shiva Purana Rudra Samhita -> Srishti Khanda -> Chapters -> Verses)
                        for (const t4Sub of ["chapters", "Chapters", "adhyayas", "Adhyayas", "verses"]) {
                          const t4Col = collection(cDoc.ref, t4Sub);
                          let t4Snap: any = null;
                          try {
                            t4Snap = await safeGetDocs(t4Col);
                          } catch (e) {}

                          if (t4Snap && !t4Snap.empty) {
                            for (const t4Doc of t4Snap.docs) {
                              const t4Data = t4Doc.data();
                              const t4Num = Number(t4Data.chapter_number ?? t4Data.adhyaya_number ?? (t4Doc.id.replace(/[^0-9]/g, "") || 1));
                              
                              for (const vSub of ["verses", "Verses", "verse", "slokas", "shlokas", "mantras"]) {
                                const vCol4 = collection(t4Doc.ref, vSub);
                                let vSnap4: any = null;
                                try {
                                  vSnap4 = await safeGetDocs(vCol4);
                                } catch (e) {}

                                if (vSnap4 && !vSnap4.empty) {
                                  const formatted = vSnap4.docs.map((vDoc: any) => {
                                    const vd = vDoc.data();
                                    const vNum = Number(vd.verse_number ?? vd.verseNumber ?? vd.number ?? (vDoc.id.replace(/[^0-9]/g, "") || 1));
                                    const refVal = vd.reference ? String(vd.reference) : `${sNum}.${cNum}.${t4Num}.${vNum}`;
                                    const textVal = extractVerseTextFirestore(vd);
                                    const translitVal = extractTranslitFirestore(vd);
                                    const translVal = extractTranslFirestore(vd, textVal);

                                    return {
                                      number: refVal,
                                      originalText: textVal,
                                      transliteration: translitVal,
                                      translation: translVal
                                    };
                                  });
                                  allVersesFound.push(...formatted);
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  } else {
                    // Direct verses under skandha/canto/samhita
                    let versesSnap: any = null;
                    for (const vSubcol of ["verses", "Verses", "verse", "Verse", "slokas", "Shlokas", "mantras", "Mantras"]) {
                      const versesColRef = collection(sDoc.ref, vSubcol);
                      for (const vOrd of ["verse_number", "number", "sloka_number", "mantra_number"]) {
                        try {
                          const testSnap = await safeGetDocs(query(versesColRef, orderBy(vOrd, "asc")));
                          if (testSnap && !testSnap.empty) {
                            versesSnap = testSnap;
                            break;
                          }
                        } catch {}
                      }
                      if (!versesSnap || versesSnap.empty) {
                        try {
                          const testSnap = await safeGetDocs(versesColRef);
                          if (testSnap && !testSnap.empty) {
                            versesSnap = testSnap;
                            break;
                          }
                        } catch {}
                      }
                      if (versesSnap && !versesSnap.empty) break;
                    }

                    if (versesSnap && !versesSnap.empty) {
                      const formatted = versesSnap.docs.map((vDoc: any) => {
                        const vd = vDoc.data();
                        const vNum = Number(vd.verse_number ?? vd.verseNumber ?? vd.number ?? (vDoc.id.replace(/[^0-9]/g, "") || 1));
                        const refVal = vd.reference ? String(vd.reference) : `${sNum}.${vNum}`;
                        const textVal = extractVerseTextFirestore(vd);
                        const translitVal = extractTranslitFirestore(vd);
                        const translVal = extractTranslFirestore(vd, textVal);

                        return {
                          number: refVal,
                          originalText: textVal,
                          transliteration: translitVal,
                          translation: translVal
                        };
                      });
                      allVersesFound.push(...formatted);
                    }
                  }
                }

                if (allVersesFound.length > 0) {
                  console.log(`[Firestore Scripture Loader] Hit: Found ${allVersesFound.length} verses for ${puranaTitle} in custom database 'interfaith-108'.`);
                  return {
                    introSummary: `Loaded ${puranaTitle} directly from your custom database 'interfaith-108' in Firestore.`,
                    verses: allVersesFound,
                    commentary: `### Scholarly Commentary\n\nThis ${puranaTitle} text was retrieved from your custom uploaded repository inside Firestore ('interfaith-108').`,
                    interfaithParallels: [
                      {
                        religion: "Interfaith Insights",
                        source: "Academy Ledger",
                        similarity: "Matches with verified spiritual insights from world traditions.",
                        lesson: "Always follow the path of truth, righteousness, and devotion."
                      }
                    ]
                  };
                }
              }
            }
          }
        }
      } catch (e) {
        console.warn("[Firestore Scripture Loader] Error fetching Mahapuranas/Upapuranas path:", e);
      }
    }

    const candidateBookIds = [
      k === "bhagavad_gita" ? "Bhagavad Gita (श्रीमद्भगवद्गीता)" : "",
      k === "bhagavad_gita" ? "Bhagavad Gita" : "",
      k === "rigveda" ? "Rigveda (ऋग्वेद)" : "",
      k === "rigveda" ? "Rigveda" : "",
      k === "ramayana" ? "Ramayana (रामायणम्)" : "",
      k === "ramayana" ? "Ramayana (रामायण)" : "",
      k === "ramayana" ? "Ramayana" : "",
      k === "mahabharata" ? "Mahabharata (महाभारतम्)" : "",
      k === "mahabharata" ? "Mahabharata" : "",
      k === "yajurveda" ? "Yajurveda (यजुर्वेदः)" : "",
      k === "yajurveda" ? "Yajurveda (यजुर्वेद)" : "",
      k === "yajurveda" ? "Yajurveda" : "",
      k === "atharvaveda" ? "Atharvaveda (अथर्ववेद)" : "",
      k === "atharvaveda" ? "Atharvaveda" : "",
      k === "samaveda" ? "Samaveda (सामवेद)" : "",
      k === "samaveda" ? "Samaveda" : "",
      k === "upapuranas" ? "Upapuranas (उपपुराण)" : "",
      k === "upapuranas" ? "Upapuranas" : "",
      k === "mahapuranas" || k.includes("purana") ? "Mahapuranas (महापुराणाणि)" : "",
      k === "mahapuranas" || k.includes("purana") ? "Mahapuranas" : "",
      k === "upanishads" || k.includes("upanishad") ? " Principal Upanishads (उपनिषद्)" : "",
      k === "upanishads" || k.includes("upanishad") ? "Principal Upanishads (उपनिषद्)" : "",
      k === "upanishads" || k.includes("upanishad") ? " Principal Upanishads" : "",
      k === "upanishads" || k.includes("upanishad") ? "Principal Upanishads" : "",
      bookKey,
      bookKey.charAt(0).toUpperCase() + bookKey.slice(1).replace(/_/g, " "),
    ].filter(Boolean);

    for (const bookId of candidateBookIds) {
      const bookDocRef = doc(db, "Holy Scripture Books", bookId);
      const chapterSubcolNames = ["chapters", "Chapters", "divisions", "Divisions"];
      
      for (const subcolName of chapterSubcolNames) {
        try {
          const chapCol = collection(db, "Holy Scripture Books", bookId, subcolName);
          let chapSnap;
          try {
            const q = query(chapCol, orderBy("chapter_number", "asc"));
            chapSnap = await safeGetDocs(q);
          } catch (e) {
            chapSnap = await safeGetDocs(chapCol);
          }
          
          if (!chapSnap.empty) {
            // Find chapter document where chapter_number == div
            const match = chapSnap.docs.find((docSnap) => {
              const data = docSnap.data();
              const chNum = data.chapter_number ?? data.chapterNumber ?? data.chapter ?? data.number ?? docSnap.id;
              return Number(chNum) === div;
            });
            
            if (match) {
              const versesCol = collection(match.ref, "verses");
              let versesSnap;
              try {
                const q = query(versesCol, orderBy("verse_number", "asc"));
                versesSnap = await safeGetDocs(q);
              } catch (e) {
                versesSnap = await safeGetDocs(versesCol);
              }
              
              if (!versesSnap.empty) {
                console.log(`[Firestore Scripture Loader] Hit: Found ${versesSnap.size} verses for chapter ${div} in 'Holy Scripture Books' -> '${bookId}' -> '${subcolName}'`);
                return formatFirestoreVerses(versesSnap.docs, div, bookKey);
              }
            }
          }
        } catch (e) {
          // Ignore individual subcollection query errors
        }
      }
    }

    // Try direct document scan in "Holy Scripture Books" where each direct document could represent a chapter
    try {
      const rootCol = collection(db, "Holy Scripture Books");
      let rootSnap;
      try {
        const q = query(rootCol, orderBy("chapter_number", "asc"));
        rootSnap = await safeGetDocs(q);
      } catch (e) {
        rootSnap = await safeGetDocs(rootCol);
      }
      if (!rootSnap.empty) {
        for (const docSnap of rootSnap.docs) {
          const data = docSnap.data();
          const matchesBook = 
            String(data.book || data.bookTitle || data.book_title || docSnap.id || "").toLowerCase().includes(k.replace(/_/g, " ")) ||
            String(data.id || "").toLowerCase().includes(k.replace(/_/g, " "));
          
          const chNum = data.chapter_number ?? data.chapterNumber ?? data.chapter ?? data.number;
          if (matchesBook && Number(chNum) === div) {
            const versesCol = collection(docSnap.ref, "verses");
            let versesSnap;
            try {
              const q = query(versesCol, orderBy("verse_number", "asc"));
              versesSnap = await safeGetDocs(q);
            } catch (e) {
              versesSnap = await safeGetDocs(versesCol);
            }
            if (!versesSnap.empty) {
              console.log(`[Firestore Scripture Loader] Hit: Found ${versesSnap.size} verses under direct chapter doc ${docSnap.id} in 'Holy Scripture Books'`);
              return formatFirestoreVerses(versesSnap.docs, div, bookKey);
            }
          }
        }
      }
    } catch (e) {
      console.warn("[Firestore Scripture Loader] Direct root scan failed:", e);
    }
    
    // Check default subcollection scriptures/{bookKey}/verses
    const versesRef = collection(db, "scriptures", k, "verses");
    const snapshot = await safeGetDocs(versesRef);
    
    if (snapshot.empty) {
      // Try alternative flat collection: verses (filtered by bookKey)
      const flatRef = collection(db, "verses");
      const q = query(flatRef, where("bookKey", "==", k));
      const flatSnapshot = await safeGetDocs(q);
      
      if (flatSnapshot.empty) {
        return null;
      }
      
      const docs = flatSnapshot.docs.filter((docSnap) => {
        const d = docSnap.data();
        return (
          Number(d.chapter) === div ||
          Number(d.division) === div ||
          Number(d.mandala) === div ||
          Number(d.divisionNumber) === div ||
          docSnap.id.startsWith(`${div}.`) ||
          docSnap.id.startsWith(`0${div}.`) ||
          docSnap.id.includes(`.${div}.`)
        );
      });
      
      if (docs.length === 0) {
        return null;
      }
      
      return formatFirestoreVerses(docs, div, bookKey);
    }
    
    // If we have subcollection scriptures/{bookKey}/verses, filter docs by chapter/division
    const docs = snapshot.docs.filter((docSnap) => {
      const d = docSnap.data();
      return (
        Number(d.chapter) === div ||
        Number(d.division) === div ||
        Number(d.mandala) === div ||
        Number(d.divisionNumber) === div ||
        docSnap.id.startsWith(`${div}.`) ||
        docSnap.id.startsWith(`0${div}.`) ||
        docSnap.id.includes(`.${div}.`)
      );
    });
    
    if (docs.length === 0) {
      return null;
    }
    
    return formatFirestoreVerses(docs, div, bookKey);
  } catch (error) {
    console.warn("Firestore scripture lookup skipped or not found:", error);
    return null;
  }
}


export interface YajurvedaVerse {
  number: string;
  originalText: string;
  transliteration: string;
  translation: string;
  reference?: string;
  verse_number?: number;
}

export interface YajurvedaResponse {
  branch: string;
  levelId: string | number;
  subLevelId?: string | number;
  verses: YajurvedaVerse[];
  introSummary: string;
  commentary: string;
  interfaithParallels: any[];
}

/**
 * Robust service function to fetch Yajurveda content from Firestore database (interfaith-108).
 * Handles:
 * - Shukla Yajurveda (2-tier: chapters -> verses)
 *   Path: books/Yajurveda/branches/Shukla/chapters/{chapter_id}/verses/{verse_id}
 * - Krishna Yajurveda (3-tier: kandas -> prashanas -> verses)
 *   Path: books/Yajurveda/branches/Krishna/kandas/{kanda_id}/prashanas/{prashana_id}/verses/{verse_id}
 */
export async function fetchYajurvedaContent(
  branch: string,
  levelId: string | number,
  subLevelId?: string | number
): Promise<YajurvedaResponse> {
  const cacheKey = `yajur_${branch}_${levelId}_${subLevelId || ""}`;
  const cached = getCachedScripture(cacheKey);
  if (cached) {
    console.log(`[Firestore Scripture Loader] Cache hit for Yajurveda '${cacheKey}'`);
    return cached;
  }

  const result = await _fetchYajurvedaContentUncached(branch, levelId, subLevelId);
  if (result && result.verses && result.verses.length > 0) {
    setCachedScripture(cacheKey, result);
  }
  return result;
}

async function _fetchYajurvedaContentUncached(
  branch: string,
  levelId: string | number,
  subLevelId?: string | number
): Promise<YajurvedaResponse> {
  const normBranch = (branch || "").toLowerCase().trim();
  const isKrishna = normBranch.includes("krishna");
  const targetLevelNum = Number(levelId) || Number(String(levelId).replace(/[^0-9]/g, "")) || 1;
  const targetSubLevelNum = subLevelId !== undefined && subLevelId !== null && subLevelId !== "" 
    ? (Number(subLevelId) || Number(String(subLevelId).replace(/[^0-9]/g, "")) || 1) 
    : undefined;

  let verses: YajurvedaVerse[] = [];

  if (isKrishna) {
    // --- KRISHNA YAJURVEDA (3-tier: Kandas -> Prashanas -> Verses) ---
    const candidateKandaCols = [
      collection(db, "books", "Yajurveda", "branches", "Krishna", "kandas"),
      collection(db, "books", "Yajurveda_Krishna", "kandas"),
      collection(db, "Holy Scripture Books", "Hinduism", "Yajurveda (यजुर्वेदः)", "krishna", "kandas"),
      collection(db, "Holy Scripture Books", "Hinduism", "Yajurveda_Krishna", "krishna", "kandas")
    ];

    let matchedKandaDoc: any = null;

    for (const kColRef of candidateKandaCols) {
      try {
        let kSnap;
        try {
          kSnap = await safeGetDocs(query(kColRef, orderBy("kanda_number", "asc")));
        } catch {
          kSnap = await safeGetDocs(kColRef);
        }

        if (kSnap && !kSnap.empty) {
          const match = kSnap.docs.find((kDoc) => {
            const d = kDoc.data();
            const kNum = d.kanda_number ?? d.kandaNumber ?? d.kanda ?? d.chapter_number ?? d.number ?? kDoc.id;
            const parsedId = Number(String(kDoc.id).replace(/[^0-9]/g, ""));
            return Number(kNum) === targetLevelNum || parsedId === targetLevelNum || kDoc.id === String(levelId);
          });
          if (match) {
            matchedKandaDoc = match;
            break;
          }
        }
      } catch (err) {
        // Try next candidate
      }
    }

    if (matchedKandaDoc) {
      const prashnaSubcols = ["prashanas", "prashnas", "adhyayas", "chapters"];
      let prashnaDocs: any[] = [];

      for (const pSub of prashnaSubcols) {
        try {
          const pColRef = collection(matchedKandaDoc.ref, pSub);
          let pSnap;
          try {
            pSnap = await safeGetDocs(query(pColRef, orderBy("prashana_number", "asc")));
          } catch {
            try {
              pSnap = await safeGetDocs(query(pColRef, orderBy("prashna_number", "asc")));
            } catch {
              pSnap = await safeGetDocs(pColRef);
            }
          }

          if (pSnap && !pSnap.empty) {
            if (targetSubLevelNum !== undefined) {
              const matchedP = pSnap.docs.filter((pDoc) => {
                const d = pDoc.data();
                const pNum = d.prashana_number ?? d.prashanaNumber ?? d.prashna_number ?? d.prashnaNumber ?? d.prashna ?? d.prashana ?? d.number ?? pDoc.id;
                const parsedId = Number(String(pDoc.id).replace(/[^0-9]/g, ""));
                return Number(pNum) === targetSubLevelNum || parsedId === targetSubLevelNum || pDoc.id === String(subLevelId);
              });
              if (matchedP.length > 0) {
                prashnaDocs = matchedP;
              } else {
                prashnaDocs = pSnap.docs;
              }
            } else {
              prashnaDocs = pSnap.docs;
            }
            break;
          }
        } catch (err) {
          // Try next subcollection name
        }
      }

      const allVersesPromises = prashnaDocs.map(async (pDoc) => {
        const pData = pDoc.data();
        const pNum = Number((pData.prashana_number ?? pData.prashanaNumber ?? pData.prashna_number ?? pData.prashnaNumber ?? pData.prashna ?? pData.prashana ?? pData.number ?? String(pDoc.id).replace(/[^0-9]/g, "")) || 1);

        const vColRef = collection(pDoc.ref, "verses");
        let vSnap;
        try {
          vSnap = await safeGetDocs(query(vColRef, orderBy("verse_number", "asc")));
        } catch {
          vSnap = await safeGetDocs(vColRef);
        }

        return vSnap.docs.map((vDoc, idx) => {
          const vData = vDoc.data();
          const vNum = Number((vData.verse_number ?? vData.verseNumber ?? vData.verse_num ?? vData.number ?? String(vDoc.id).replace(/[^0-9]/g, "")) || (idx + 1));
          const refVal = vData.reference ? String(vData.reference) : `${targetLevelNum}.${pNum}.${vNum}`;
          
          return {
            number: refVal,
            originalText: vData.originalText ?? vData.text ?? vData.cleanText ?? vData.text_content ?? "",
            transliteration: vData.transliteration ?? vData.itx ?? vData.roman ?? "",
            translation: vData.translation ?? vData.english ?? "",
            reference: refVal,
            verse_number: vNum
          };
        });
      });

      const nestedResults = await Promise.all(allVersesPromises);
      verses = nestedResults.flat();
    }
  } else {
    // --- SHUKLA YAJURVEDA (2-tier: Chapters -> Verses) ---
    const candidateChapterCols = [
      collection(db, "books", "Yajurveda", "branches", "Shukla", "chapters"),
      collection(db, "books", "Yajurveda_Shukla", "chapters"),
      collection(db, "Holy Scripture Books", "Hinduism", "Yajurveda (यजुर्वेदः)", "shukla", "chapters")
    ];

    let matchedChapterDoc: any = null;

    for (const cColRef of candidateChapterCols) {
      try {
        let cSnap;
        try {
          cSnap = await safeGetDocs(query(cColRef, orderBy("chapter_number", "asc")));
        } catch {
          cSnap = await safeGetDocs(cColRef);
        }

        if (cSnap && !cSnap.empty) {
          const match = cSnap.docs.find((cDoc) => {
            const d = cDoc.data();
            const cNum = d.chapter_number ?? d.chapterNumber ?? d.chapter ?? d.number ?? cDoc.id;
            const parsedId = Number(String(cDoc.id).replace(/[^0-9]/g, ""));
            return Number(cNum) === targetLevelNum || parsedId === targetLevelNum || cDoc.id === String(levelId);
          });
          if (match) {
            matchedChapterDoc = match;
            break;
          }
        }
      } catch (err) {
        // Continue checking candidates
      }
    }

    if (matchedChapterDoc) {
      const vColRef = collection(matchedChapterDoc.ref, "verses");
      let vSnap;
      try {
        vSnap = await safeGetDocs(query(vColRef, orderBy("verse_number", "asc")));
      } catch {
        vSnap = await safeGetDocs(vColRef);
      }

      if (vSnap && !vSnap.empty) {
        verses = vSnap.docs.map((vDoc, idx) => {
          const vData = vDoc.data();
          const vNum = Number((vData.verse_number ?? vData.verseNumber ?? vData.verse_num ?? vData.number ?? String(vDoc.id).replace(/[^0-9]/g, "")) || (idx + 1));
          const refVal = vData.reference ? String(vData.reference) : `${targetLevelNum}.${vNum}`;

          return {
            number: refVal,
            originalText: vData.originalText ?? vData.text ?? vData.cleanText ?? vData.text_content ?? "",
            transliteration: vData.transliteration ?? vData.itx ?? vData.roman ?? "",
            translation: vData.translation ?? vData.english ?? "",
            reference: refVal,
            verse_number: vNum
          };
        });
      }
    }
  }

  // Sort verses sequentially by reference / verse_number
  verses.sort((a, b) => {
    const partsA = String(a.number).split(".").map(Number);
    const partsB = String(b.number).split(".").map(Number);
    for (let i = 0; i < Math.max(partsA.length, partsB.length); i++) {
      const valA = partsA[i] ?? 0;
      const valB = partsB[i] ?? 0;
      if (valA !== valB) return valA - valB;
    }
    return (a.verse_number || 0) - (b.verse_number || 0);
  });

  const branchTitle = isKrishna ? "Krishna Yajurveda" : "Shukla Yajurveda";
  const levelTitle = isKrishna
    ? `Kanda ${levelId}${subLevelId !== undefined ? `, Prashana ${subLevelId}` : ""}`
    : `Chapter ${levelId}`;

  return {
    branch: isKrishna ? "Krishna" : "Shukla",
    levelId,
    subLevelId,
    verses,
    introSummary: `Loaded ${branchTitle} (${levelTitle}) directly from database 'interfaith-108' in Firestore.`,
    commentary: `### Scholarly Commentary\n\nRetrieved ${verses.length} verses from ${branchTitle} in Firestore ('interfaith-108').`,
    interfaithParallels: [
      {
        religion: "Interfaith Insights",
        source: "Academy Ledger",
        similarity: "Matches with verified spiritual insights from ancient world traditions.",
        lesson: "Always follow the path of truth, self-restraint, and devotion."
      }
    ]
  };
}

function extractVerseTextFirestore(d: any): string {
  if (!d) return "";
  const val = d.text ?? d.text_content ?? d.cleanText ?? d.text_clean ?? d.text_with_svara ?? d.text_svara ?? 
    d.originalText ?? d.original_text ?? d.sanskrit ?? d.sanskrit_text ?? d.sanskritText ?? d.devanagariText ??
    d.sloka ?? d.shloka ?? d.sloka_text ?? d.shloka_text ?? d.slokaText ?? d.shlokaText ??
    d.devanagari ?? d.devanagari_text ?? d.mantra ?? d.mantra_text ?? d.mantraText ??
    d.samhita ?? d.samhita_text ?? d.richa ?? d.rc ?? d.rik ?? d.padapatha ?? d.pada ?? d.sukta_text ?? 
    d.verse_text ?? d.verse_sanskrit ?? d.verse_devanagari ?? d.verse ?? d.content ?? d.verse_content ?? 
    d.body ?? d.lines ?? d.translation ?? d.english ?? d.hindi ?? "";
  
  if (typeof val === "string") return val.trim();
  if (Array.isArray(val)) {
    return val.map((item: any) => typeof item === "string" ? item : (item?.text || item?.devanagari || item?.sanskrit || JSON.stringify(item))).join("\n");
  }
  if (typeof val === "object") {
    return val.text || val.devanagari || val.sanskrit || val.sanskritText || val.content || JSON.stringify(val);
  }
  return String(val);
}

function extractTranslitFirestore(d: any): string {
  if (!d) return "";
  const val = d.itx ?? d.transliteration ?? d.translit ?? d.phonetic ?? d.roman ?? d.iast ?? d.iast_text ?? d.english_transliteration ?? d.transliterationText ?? "";
  if (typeof val === "string") return val.trim();
  if (Array.isArray(val)) return val.join("\n");
  return String(val);
}

function extractTranslFirestore(d: any, fallbackText: string): string {
  if (!d) return fallbackText;
  const val = d.translation ?? d.english ?? d.english_translation ?? d.english_meaning ?? d.englishTranslation ??
    d.hindi ?? d.hindi_translation ?? d.hindi_meaning ?? d.hindiTranslation ??
    d.meaning ?? d.purport ?? d.anvaya ?? d.bhashya ?? d.description ?? fallbackText;
  if (typeof val === "string") return val.trim();
  if (Array.isArray(val)) return val.join("\n");
  return String(val);
}

function formatFirestoreVerses(docs: any[], div: number, bookKey: string) {
  const verses = docs.map((docSnap) => {
    const d = docSnap.data();
    
    // Support all potential variations of verse keys, prioritizing specific fields, then ID
    let verseNum = d.verse_number || d.verseNumber || d.verse || d.number || d.verse_num || d.verse_no || d.verseNo || d.mantra_number || d.sloka_number || d.id || docSnap.id;
    
    // Convert to string for formatting, stripping any 'verse_' prefix
    let displayNum = String(verseNum).replace(/^verse[_\s]*/i, "");
    
    // Replace underscores with dots to beautifully format doc IDs like "1_10" into "1.10"
    if (displayNum.includes("_")) {
      displayNum = displayNum.replace(/_/g, ".");
    }
    
    // If it is a simple number (like 1, 2, 3), convert to chapter.verse format (like 1.1, 1.2, 1.3)
    // to match user expectations for Bhagavad Gita and other division-based scriptures.
    if (!displayNum.includes(".") && !displayNum.includes("-")) {
      displayNum = `${div}.${displayNum}`;
    }
    
    const textVal = extractVerseTextFirestore(d);
    const translitVal = extractTranslitFirestore(d);
    const translVal = extractTranslFirestore(d, textVal);

    return {
      number: displayNum,
      originalText: textVal,
      transliteration: translitVal,
      translation: translVal
    };
  });
  
  // Segment-based natural comparison (version / chapter-verse sort)
  // Splits strings into numeric and non-numeric chunks and compares segment-by-segment.
  // This correctly sorts: "1.1" < "1.2" < "1.10" < "1.11" < "2.1"
  verses.sort((a, b) => {
    const chunkify = (str: string) => {
      return str.split(/(\d+)/).filter(Boolean);
    };
    
    const chunksA = chunkify(a.number);
    const chunksB = chunkify(b.number);
    
    const minLength = Math.min(chunksA.length, chunksB.length);
    for (let i = 0; i < minLength; i++) {
      const chunkA = chunksA[i];
      const chunkB = chunksB[i];
      
      const isNumA = /^\d+$/.test(chunkA);
      const isNumB = /^\d+$/.test(chunkB);
      
      if (isNumA && isNumB) {
        const diff = parseInt(chunkA, 10) - parseInt(chunkB, 10);
        if (diff !== 0) return diff;
      } else if (chunkA !== chunkB) {
        return chunkA.localeCompare(chunkB, undefined, { numeric: true, sensitivity: 'base' });
      }
    }
    
    return chunksA.length - chunksB.length;
  });
  
  return {
    introSummary: `Loaded Chapter/Section ${div} directly from your custom database 'interfaith-108' in Firestore.`,
    verses,
    commentary: `### Scholarly Commentary\n\nThis text was retrieved from your custom uploaded repository inside Firestore ('interfaith-108'). This ensures full accuracy, preserving the authentic verses, transliterations, and commentary you configured.`,
    interfaithParallels: [
      {
        religion: "Interfaith Insights",
        source: "Academy Ledger",
        similarity: "Matches with verified spiritual insights from world traditions.",
        lesson: "Always follow the path of truth, self-restraint, and devotion."
      }
    ]
  };
}

export interface MasterCanonBook {
  id: string;
  key: string;
  title: string;
  book_title?: string;
  religion: string;
  hierarchy_type: "flat" | "multi_tier" | "kandas_prashanas" | "chapters" | "standard" | string;
  description?: string;
  language?: string;
  branches?: string[];
  subCollectionsSchema?: string[];
  rawDocData?: any;
  docPath?: string;
  chapterCount?: number;
  canon?: string;
  license?: string;
  credit?: string;
  docId?: string;
  collection?: string;
  textDirection?: string;
}

export interface CanonsControllerResult {
  allCanons: MasterCanonBook[];
  groupedByReligion: Record<string, MasterCanonBook[]>;
}

/**
 * Dynamic controller script for Interfaith Digital Library.
 * 1. Fetches master list of books from Firestore (interfaith-108).
 * 2. Groups books by their religion field to populate religion tabs.
 * 3. Aggregates all registered books into the 'All Canons' master tab.
 * 4. Reads hierarchy_type metadata ("flat", "multi_tier", "kandas_prashanas", "chapters", "standard")
 *    to determine rendering structure dynamically without skipping subcollections.
 */
let masterCanonsCache: CanonsControllerResult | null = null;

const MASTER_CANONS_CACHE_KEY = "master_canons_cache_v2";

export const fetchMasterCanons = fetchMasterCanonsAndRoute;
export async function fetchMasterCanonsAndRoute(): Promise<CanonsControllerResult> {
  if (masterCanonsCache && masterCanonsCache.allCanons.length > 0) {
    return masterCanonsCache;
  }
  try {
    const sess = sessionStorage.getItem(MASTER_CANONS_CACHE_KEY);
    if (sess) {
      const parsed = JSON.parse(sess);
      const hasNewSubs = parsed?.allCanons?.some((c: any) => c.key === "dharmashastras" || c.key === "six_darshans");
      const hasJudaismAndPrayers = parsed?.allCanons?.some((c: any) => c.key === "judaism_tanakh" || c.religion === "judaism") &&
                                   parsed?.allCanons?.some((c: any) => c.religion === "prayers");
      const hasIslamQuran = parsed?.allCanons?.some((c: any) => c.religion === "islam" && c.key === "quran");
      if (hasNewSubs && hasJudaismAndPrayers && hasIslamQuran && parsed.allCanons.length > 0) {
        masterCanonsCache = parsed;
        return masterCanonsCache;
      }
    }
  } catch (e) {}

  const result = await _fetchMasterCanonsAndRouteUncached();
  if (result && result.allCanons && result.allCanons.length > 0) {
    masterCanonsCache = result;
    try {
      sessionStorage.removeItem("master_canons_cache");
      sessionStorage.setItem(MASTER_CANONS_CACHE_KEY, JSON.stringify(result));
    } catch (e) {}
  }
  return result;
}

async function _fetchMasterCanonsAndRouteUncached(): Promise<CanonsControllerResult> {
  const allCanonsMap = new Map<string, MasterCanonBook>();
  const groupedByReligion: Record<string, MasterCanonBook[]> = {};

  const processDoc = (docId: string, data: any, pathContext?: string, relContext?: string) => {
    const rawReligion = (relContext || data.religion || data.category || "other").toLowerCase().trim();
    const title = data.title || data.book_title || data.name || docId;
    
    // Determine hierarchy_type from metadata or structure inference
    let hierarchyType: string = "chapters";
    const isNewHinduSub = 
      docId.toLowerCase().includes("dharmashastra") || title.toLowerCase().includes("dharmashastra") || title.includes("धर्मशास्त्र") || docId.includes("धर्मशास्त्र") ||
      docId.toLowerCase().includes("darshan") || title.toLowerCase().includes("darshan") || title.includes("षड्दर्शन") || docId.includes("षड्दर्शन") ||
      docId.toLowerCase().includes("hindu_sutra") || title.toLowerCase().includes("hindu sutra") || title.includes("सूत्र") || docId.includes("सूत्र") ||
      docId.toLowerCase().includes("agama") || title.toLowerCase().includes("agama") || docId.toLowerCase().includes("tantra") || title.toLowerCase().includes("tantra") || title.includes("आगम") || docId.includes("आगम");

    if (isNewHinduSub) {
      hierarchyType = "chapters";
    } else if (data.hierarchy_type) {
      hierarchyType = String(data.hierarchy_type).toLowerCase().trim();
    } else if (data.has_branches || data.branches || docId.toLowerCase().includes("yajurveda") || data.kandas || data.sargas || data.prashanas) {
      hierarchyType = "kandas_prashanas";
    } else if (data.is_flat || data.has_single_collection) {
      hierarchyType = "flat";
    }

    const isYajurveda = docId.toLowerCase().includes("yajurveda") || title.toLowerCase().includes("yajurveda");
    const branches = isNewHinduSub ? undefined : (data.branches || (isYajurveda ? ["Shukla", "Krishna"] : undefined));
    const subCollectionsSchema = isNewHinduSub ? ["chapters", "verses"] : (data.subCollectionsSchema || (
      hierarchyType === "kandas_prashanas" || hierarchyType === "multi_tier"
        ? ["kandas", "prashanas", "verses"]
        : ["chapters", "verses"]
    ));

    let canonKey = data.key || docId.toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
    const titleLowerCheck = title.toLowerCase();
    const docIdLowerCheck = docId.toLowerCase();
    if (
      canonKey === "tattvartha_sutra" ||
      canonKey === "jain_agamas" ||
      canonKey === "bhagavati_sutra" ||
      (rawReligion === "jainism" && (
        docIdLowerCheck.includes("abhidhamma") ||
        titleLowerCheck.includes("abhidhamma") ||
        docIdLowerCheck.includes("bhagavati") ||
        titleLowerCheck.includes("bhagavati") ||
        titleLowerCheck.includes("jain agamas (canonical)") ||
        docIdLowerCheck === "tattvartha sutra"
      ))
    ) {
      return;
    }
    if (docId.toLowerCase().includes("bhagavad") || docId.toLowerCase().includes("gita") || title.toLowerCase().includes("gita")) {
      canonKey = "bhagavad_gita";
    } else if (docId.toLowerCase().includes("rigveda") || title.toLowerCase().includes("rigveda")) {
      canonKey = "rigveda";
    } else if (docId.toLowerCase().includes("ramayana") || title.toLowerCase().includes("ramayana")) {
      canonKey = "ramayana";
    } else if (docId.toLowerCase().includes("mahabharata") || title.toLowerCase().includes("mahabharata")) {
      canonKey = "mahabharata";
    } else if (docId.toLowerCase().includes("yajurveda") || title.toLowerCase().includes("yajurveda")) {
      canonKey = "yajurveda";
    } else if (docId.toLowerCase().includes("samaveda") || title.toLowerCase().includes("samaveda")) {
      canonKey = "samaveda";
    } else if (docId.toLowerCase().includes("atharvaveda") || title.toLowerCase().includes("atharvaveda")) {
      canonKey = "atharvaveda";
    } else if (docId.toLowerCase().includes("upapurana") || title.toLowerCase().includes("upapurana")) {
      canonKey = "upapuranas";
    } else if (docId.toLowerCase().includes("mahapurana") || docId.toLowerCase().includes("purana") || title.toLowerCase().includes("purana")) {
      canonKey = "mahapuranas";
    } else if (docId.toLowerCase().includes("upanishad") || title.toLowerCase().includes("upanishad")) {
      canonKey = "upanishads";
    } else if (docId.toLowerCase().includes("dharmashastra") || title.toLowerCase().includes("dharmashastra") || title.includes("धर्मशास्त्र") || docId.includes("धर्मशास्त्र")) {
      canonKey = "dharmashastras";
    } else if (docId.toLowerCase().includes("darshan") || title.toLowerCase().includes("darshan") || title.includes("षड्दर्शन") || docId.includes("षड्दर्शन")) {
      canonKey = "six_darshans";
    } else if (docId.toLowerCase().includes("hindu_sutra") || title.toLowerCase().includes("hindu sutra") || title.includes("सूत्र") || docId.includes("सूत्र")) {
      canonKey = "hindu_sutras";
    } else if (docId.toLowerCase().includes("agama") || title.toLowerCase().includes("agama") || docId.toLowerCase().includes("tantra") || title.toLowerCase().includes("tantra") || title.includes("आगम") || docId.includes("आगम")) {
      canonKey = "agamas";
    } else if (docId.toLowerCase().includes("protestant") || title.toLowerCase().includes("protestant")) {
      canonKey = "bible_protestant";
    } else if (docId.toLowerCase().includes("catholic") || title.toLowerCase().includes("catholic")) {
      canonKey = "bible_catholic";
    } else if (docId.toLowerCase().includes("orthodox") || title.toLowerCase().includes("orthodox")) {
      canonKey = "bible_orthodox";
    }

    const detectedCanon = data.canon || (
      canonKey === "bible_protestant" ? "Protestant" :
      canonKey === "bible_catholic" ? "Catholic" :
      canonKey === "bible_orthodox" ? "EasternOrthodox" : undefined
    );

    const canonBook: MasterCanonBook = {
      id: docId,
      key: canonKey,
      title,
      book_title: title,
      religion: rawReligion,
      hierarchy_type: hierarchyType,
      description: data.description || data.summary || `Sacred text canon: ${title}`,
      language: data.language || (rawReligion === "christianity" ? "Hebrew / Greek / English" : "Sanskrit / English"),
      branches,
      subCollectionsSchema,
      rawDocData: data,
      docPath: pathContext || `books/${docId}`,
      canon: detectedCanon,
      chapterCount: data.chapterCount || data.chaptersCount || (canonKey === "bible_protestant" ? 1189 : canonKey === "bible_catholic" ? 1334 : canonKey === "bible_orthodox" ? 1380 : undefined),
      license: data.license || undefined,
      credit: data.credit || undefined,
      docId: data.docId || undefined,
      collection: data.collection || undefined,
      textDirection: data.textDirection || undefined
    };

    allCanonsMap.set(docId, canonBook);

    if (!groupedByReligion[rawReligion]) {
      groupedByReligion[rawReligion] = [];
    }
    groupedByReligion[rawReligion].push(canonBook);
  };

  // 1. Fetch from 'books' collection
  try {
    const booksColRef = collection(db, "books");
    const booksSnap = await safeGetDocs(booksColRef);
    booksSnap.forEach((docSnap) => {
      processDoc(docSnap.id, docSnap.data(), `books/${docSnap.id}`);
    });
  } catch (err) {
    console.warn("Notice: Could not fetch from 'books' collection directly:", err);
  }

  // 2. Fetch from 'Holy Scripture Books' top-level collection
  const knownReligions = ["Hinduism", "Islam", "Christianity", "Buddhism", "Judaism", "Sikhism", "Jainism", "Taoism", "Zoroastrianism", "Shinto", "Baha'i"];
  try {
    const holyBooksColRef = collection(db, "Holy Scripture Books");
    const holyBooksSnap = await safeGetDocs(holyBooksColRef);
    holyBooksSnap.forEach((docSnap) => {
      const isReligionDoc = knownReligions.some(r => r.toLowerCase() === docSnap.id.toLowerCase());
      if (!isReligionDoc && !allCanonsMap.has(docSnap.id)) {
        processDoc(docSnap.id, docSnap.data(), `Holy Scripture Books/${docSnap.id}`);
      }
    });
  } catch (err) {
    console.warn("Notice: Could not fetch from 'Holy Scripture Books' collection directly:", err);
  }

  // 3. Scan known religion sub-paths under 'Holy Scripture Books'
  for (const relName of knownReligions) {
    try {
      const relColRef = collection(db, "Holy Scripture Books", relName, "books");
      const relSnap = await safeGetDocs(relColRef);
      relSnap.forEach((docSnap) => {
        if (!allCanonsMap.has(docSnap.id)) {
          processDoc(docSnap.id, docSnap.data(), `Holy Scripture Books/${relName}/books/${docSnap.id}`, relName);
        }
      });
    } catch (e) {
      // Subcollection optional
    }
  }

  // 4. Scan the 4 new Hinduism sub-collections under 'Holy Scripture Books/Hinduism' from Firestore (interfaith-108)
  const HINDU_NEW_SUBCOLLECTIONS = [
    {
      name: "Dharmashastras (धर्मशास्त्र)",
      key: "dharmashastras",
      title: "Dharmashastras (धर्मशास्त्र)",
      description: "Sacred treatises on dharma, duties, laws, and personal conduct composed by ancient sages including Manu, Yajnavalkya, and Parashara.",
      hierarchyType: "chapters",
      branches: [
        "Manusmriti (मनुस्मृति)",
        "Yajnavalkya Smriti (याज्ञवल्क्यस्मृति)",
        "Narada Smriti (नारदस्मृति)",
        "Parashara Smriti (पराशरस्मृति)",
        "Vishnu Smriti (विष्णुस्मृति)",
        "Brihaspati Smriti (बृहस्पतिस्मृति)",
        "Katyayana Smriti (कात्यायनस्मृति)",
        "Angirasa Smriti (अंगिरसस्मृति)",
        "Yama Smriti (यमस्मृति)",
        "Laghuyama Smriti (लघुयमस्मृति)"
      ],
      chapterCount: 10
    },
    {
      name: "The Six Darshans (Philosophy) - षड्दर्शन",
      key: "six_darshans",
      title: "The Six Darshans (Philosophy) - षड्दर्शन",
      description: "The six orthodox (astika) schools of classical Hindu philosophy: Nyaya, Vaisheshika, Samkhya, Yoga, Mimamsa, and Vedanta.",
      hierarchyType: "chapters",
      branches: [
        "Nyaya Darshan (न्यायदर्शन)",
        "Vaisheshika Darshan (वैशेषिकदर्शन)",
        "Samkhya Darshan (सांख्यदर्शन)",
        "Yoga Darshan (योगदर्शन)",
        "Mimamsa Darshan (मीमांसादर्शन)",
        "Vedanta Darshan (वेदान्तदर्शन)"
      ],
      chapterCount: 6
    },
    {
      name: "Hindu Sutras (सूत्र)",
      key: "hindu_sutras",
      title: "Hindu Sutras (सूत्र)",
      description: "Foundational Sanskrit aphoristic texts covering yoga, classical philosophy, logic, devotion, and ritual duties.",
      hierarchyType: "chapters",
      branches: [
        "Narada Bhakti Sutra (नारदभक्तिसूत्र)",
        "Shandilya Bhakti Sutra (शाण्डिल्यभक्तिसूत्र)",
        "Shiva Sutra (शिवसूत्र)",
        "Nitya Sutra (नित्यसूत्र)",
        "Parashurama Kalpa Sutra (परशुरामकल्पसूत्र)",
        "Apastamba Shulba Sutra (आपस्तम्बशुल्बसूत्र)",
        "Pashupata Sutra (पाशुपतसूत्र)",
        "Shakti Sutra (शक्तिसूत्र)",
        "Shri Vidya Ratna Sutra (श्रीविद्यारत्नसूत्र)",
        "Vatulanatha Sutra (वातूलनाथसूत्र)",
        "Chanakya Sutra (चाणक्यसूत्र)",
        "Bhrigu Sutra (भृगुसूत्र)"
      ],
      chapterCount: 12
    },
    {
      name: "Agamas & Tantras",
      key: "agamas",
      title: "Agamas & Tantras",
      description: "The primary manuals of temple architecture, public worship, deity installation, sacred cosmology, and advanced spiritual practice across Shaiva, Shakta, and Vaishnava traditions.",
      hierarchyType: "chapters",
      branches: [
        "Kubjikamatatantra (कुब्जिकामततन्त्र)",
        "Kiranatantra (Kiranagama) (किरणतन्त्र / किरणागम)",
        "Prapancasara Tantra (प्रपञ्चसारतन्त्र)",
        "Jnanasankalini Tantra (ज्ञानसङ्कलिनीतन्त्र)",
        "Satvata Tantra (सात्वततन्त्र)",
        "Jnanamrtasara Samhita (Narada Pancharatra) (ज्ञानामृतसारसंहिता)",
        "Bhrgu Samhita (Vaikhanasa) (भृगुसंहिता)"
      ],
      chapterCount: 7
    }
  ];

  for (const sub of HINDU_NEW_SUBCOLLECTIONS) {
    let liveBookTitles: string[] = [];
    try {
      const subColRef = collection(db, "Holy Scripture Books", "Hinduism", sub.name);
      const subSnap = await safeGetDocs(subColRef);
      if (subSnap && !subSnap.empty) {
        subSnap.forEach((docSnap) => {
          const docData = docSnap.data();
          const docTitle = docData.title || docData.book_title || docData.title_en || docSnap.id;
          const displayTitle = docData.title_deva ? `${docTitle} (${docData.title_deva})` : docTitle;
          liveBookTitles.push(displayTitle);
        });
      }
    } catch (e) {
      // Subcollection optional / fallback
    }

    const count = liveBookTitles.length > 0 ? liveBookTitles.length : sub.chapterCount;

    processDoc(sub.title, {
      title: sub.title,
      book_title: sub.title,
      religion: "hinduism",
      key: sub.key,
      hierarchy_type: "chapters",
      description: sub.description,
      divisions: liveBookTitles.length > 0 ? liveBookTitles : sub.branches,
      chapterCount: count,
      subCollectionsSchema: ["chapters", "verses"]
    }, `Holy Scripture Books/Hinduism/${sub.name}`, "Hinduism");
  }

  // Ensure Bhagavad Gita, Rigveda, Ramayana, Mahabharata, Yajurveda, Atharvaveda, Samaveda, Upapuranas & Principal Upanishads exist
  if (!allCanonsMap.has("Bhagavad Gita") && !allCanonsMap.has("Bhagavad Gita (श्रीमद्भगवद्गीता)") && !allCanonsMap.has("bhagavad_gita")) {
    processDoc("Bhagavad Gita", {
      title: "Bhagavad Gita (श्रीमद्भगवद्गीता)",
      religion: "hinduism",
      hierarchy_type: "chapters",
      description: "A 700-verse Hindu scripture that is part of the epic Mahabharata, presenting a dialogue between Prince Arjuna and Lord Krishna across 18 chapters on duty, devotion, and yoga."
    }, "Holy Scripture Books/Hinduism/Bhagavad Gita", "Hinduism");
  }

  if (!allCanonsMap.has("Rigveda (ऋग्वेद)") && !allCanonsMap.has("Rigveda") && !allCanonsMap.has("rigveda")) {
    processDoc("Rigveda (ऋग्वेद)", {
      title: "Rigveda (ऋग्वेद)",
      religion: "hinduism",
      hierarchy_type: "multi_tier",
      description: "The most ancient foundational Sanskrit scripture consisting of 10 Mandalas and 1,028 Suktas dedicated to cosmic hymns, truth, and illumination."
    }, "Holy Scripture Books/Hinduism/Rigveda (ऋग्वेद)", "Hinduism");
  }

  if (!allCanonsMap.has("Ramayana (रामायणम्)") && !allCanonsMap.has("Ramayana (रामायण)") && !allCanonsMap.has("Ramayana") && !allCanonsMap.has("ramayana")) {
    processDoc("Ramayana (रामायणम्)", {
      title: "Ramayana (रामायणम्)",
      religion: "hinduism",
      hierarchy_type: "kandas_prashanas",
      description: "The venerable Adi Kavya epic composed by Sage Valmiki across 7 Kandas narrating the righteous life and adventures of Lord Rama."
    }, "Holy Scripture Books/Hinduism/Ramayana (रामायणम्)", "Hinduism");
  }

  if (!allCanonsMap.has("Mahabharata (महाभारतम्)") && !allCanonsMap.has("Mahabharata") && !allCanonsMap.has("mahabharata")) {
    processDoc("Mahabharata (महाभारतम्)", {
      title: "Mahabharata (महाभारतम्)",
      religion: "hinduism",
      hierarchy_type: "multi_tier",
      description: "The grand epic narrative composed by Sage Vyasa comprising 18 Parvas detailing cosmic struggle, duty, spiritual philosophy, and the triumph of Dharma."
    }, "Holy Scripture Books/Hinduism/Mahabharata (महाभारतम्)", "Hinduism");
  }

  if (!allCanonsMap.has("Yajurveda (यजुर्वेदः)") && !allCanonsMap.has("Yajurveda") && !allCanonsMap.has("yajurveda")) {
    processDoc("Yajurveda (यजुर्वेदः)", {
      title: "Yajurveda (यजुर्वेदः)",
      religion: "hinduism",
      description: "Vedic ritual hymns, mantras, and sacrificial formulas divided into Shukla and Krishna traditions."
    }, "Holy Scripture Books/Hinduism/Yajurveda (यजुर्वेदः)", "Hinduism");
  }


  if (!allCanonsMap.has("Atharvaveda (अथर्ववेद)") && !allCanonsMap.has("Atharvaveda") && !allCanonsMap.has("atharvaveda")) {
    processDoc("Atharvaveda (अथर्ववेद)", {
      title: "Atharvaveda (अथर्ववेद)",
      religion: "hinduism",
      description: "The Veda of everyday life, health, spiritual protection, statecraft, and ecological hymns like the Prithvi Sukta."
    }, "Holy Scripture Books/Hinduism/Atharvaveda (अथर्ववेद)", "Hinduism");
  }

  if (!allCanonsMap.has("Samaveda (सामवेद)") && !allCanonsMap.has("Samaveda") && !allCanonsMap.has("samaveda")) {
    processDoc("Samaveda (सामवेद)", {
      title: "Samaveda (सामवेद)",
      religion: "hinduism",
      description: "The Veda of melodies and sacred chants set to musical notations, glorifying devotion and divine harmony."
    }, "Holy Scripture Books/Hinduism/Samaveda (सामवेद)", "Hinduism");
  }

  if (!allCanonsMap.has("Upapuranas (उपपुराण)") && !allCanonsMap.has("Upapuranas") && !allCanonsMap.has("upapuranas")) {
    processDoc("Upapuranas (उपपुराण)", {
      title: "Upapuranas (उपपुराण)",
      religion: "hinduism",
      description: "The traditional secondary Puranas (Upapuranas) of Hinduism detailing divine sagas, local traditions, pilgrimages, deity lore, and spiritual wisdom."
    }, "Holy Scripture Books/Hinduism/Upapuranas (उपपुराण)", "Hinduism");
  }

  if (!allCanonsMap.has("Principal Upanishads (उपनिषद्)") && !allCanonsMap.has("Principal Upanishads") && !allCanonsMap.has("upanishads")) {
    processDoc("Principal Upanishads (उपनिषद्)", {
      title: "Principal Upanishads (उपनिषद्)",
      religion: "hinduism",
      description: "The 108 traditional Upanishads of Hinduism containing the foundational philosophical treatises on Brahman, Atman, and supreme spiritual realization."
    }, "Holy Scripture Books/Hinduism/Principal Upanishads (उपनिषद्)", "Hinduism");
  }

  // Ensure Protestant, Catholic, and Eastern Orthodox Biblical Canons exist in Master Registry
  if (!allCanonsMap.has("Protestant Bible") && !allCanonsMap.has("Protestant") && !allCanonsMap.has("bible_protestant")) {
    processDoc("Protestant Bible", {
      title: "Protestant Bible (66 Books)",
      book_title: "Protestant Bible",
      religion: "christianity",
      hierarchy_type: "chapters",
      canon: "Protestant",
      description: "The 66-book biblical canon recognized by the Protestant tradition, comprising 39 books of the Old Testament and 27 books of the New Testament.",
      language: "Hebrew / Aramaic / Greek / English",
      chapterCount: 1189
    }, "Holy Scripture Books/Christianity/Protestant", "Christianity");
  }

  if (!allCanonsMap.has("Catholic Bible") && !allCanonsMap.has("Catholic") && !allCanonsMap.has("bible_catholic")) {
    processDoc("Catholic Bible", {
      title: "Catholic Bible (73 Books)",
      book_title: "Catholic Bible",
      religion: "christianity",
      hierarchy_type: "chapters",
      canon: "Catholic",
      description: "The 73-book biblical canon confirmed by the Council of Trent, including the 46 Old Testament books (with Deuterocanonical works) and 27 New Testament books.",
      language: "Hebrew / Greek / Latin / English",
      chapterCount: 1334
    }, "Holy Scripture Books/Christianity/Catholic", "Christianity");
  }

  if (!allCanonsMap.has("Eastern Orthodox Bible") && !allCanonsMap.has("EasternOrthodox") && !allCanonsMap.has("bible_orthodox")) {
    processDoc("Eastern Orthodox Bible", {
      title: "Eastern Orthodox Bible (78 Books)",
      book_title: "Eastern Orthodox Bible",
      religion: "christianity",
      hierarchy_type: "chapters",
      canon: "EasternOrthodox",
      description: "The historic 78-book biblical canon of the Eastern Orthodox Church based upon the Septuagint, containing the full Anagignoskomena and New Testament.",
      language: "Greek / English",
      chapterCount: 1380
    }, "Holy Scripture Books/Christianity/EasternOrthodox", "Christianity");
  }

  if (!allCanonsMap.has("Oriental Orthodox Bible") && !allCanonsMap.has("OrientalOrthodox") && !allCanonsMap.has("bible_orientalorthodox")) {
    processDoc("Oriental Orthodox Bible", {
      title: "Oriental Orthodox Bible",
      book_title: "Oriental Orthodox Bible",
      religion: "christianity",
      hierarchy_type: "chapters",
      canon: "OrientalOrthodox",
      description: "The historic biblical canon of the Oriental Orthodox tradition (including Ethiopian, Coptic, and Syriac traditions with 1 Enoch, Jubilees, and Meqabyan).",
      language: "Ge'ez / Coptic / Syriac / English",
      chapterCount: 1500
    }, "Holy Scripture Books/Christianity/OrientalOrthodox", "Christianity");
  }

  // Ensure Dharmashastras, The Six Darshans, Hindu Sutras, and Agamas & Tantras exist in Master Registry
  if (!allCanonsMap.has("Dharmashastras (धर्मशास्त्र)") && !allCanonsMap.has("Dharmashastras") && !allCanonsMap.has("dharmashastras")) {
    processDoc("Dharmashastras (धर्मशास्त्र)", {
      title: "Dharmashastras (धर्मशास्त्र)",
      key: "dharmashastras",
      religion: "hinduism",
      hierarchy_type: "chapters",
      description: "Sacred treatises on dharma, duties, laws, and personal conduct composed by ancient sages including Manu, Yajnavalkya, and Parashara.",
      branches: [
        "Manusmriti (मनुस्मृति)", "Yajnavalkya Smriti (याज्ञवल्क्यस्मृति)", "Narada Smriti (नारदस्मृति)",
        "Parashara Smriti (पराशरस्मृति)", "Vishnu Smriti (विष्णुस्मृति)", "Brihaspati Smriti (बृहस्पतिस्मृति)",
        "Katyayana Smriti (कात्यायनस्मृति)", "Angirasa Smriti (अंगिरसस्मृति)", "Yama Smriti (यमस्मृति)", "Laghuyama Smriti (लघुयमस्मृति)"
      ],
      chapterCount: 10
    }, "Holy Scripture Books/Hinduism/Dharmashastras (धर्मशास्त्र)", "Hinduism");
  }

  if (!allCanonsMap.has("The Six Darshans (Philosophy) - षड्दर्शन") && !allCanonsMap.has("The Six Darshans") && !allCanonsMap.has("six_darshans")) {
    processDoc("The Six Darshans (Philosophy) - षड्दर्शन", {
      title: "The Six Darshans (Philosophy) - षड्दर्शन",
      key: "six_darshans",
      religion: "hinduism",
      hierarchy_type: "chapters",
      description: "The six orthodox (astika) schools of classical Hindu philosophy: Nyaya, Vaisheshika, Samkhya, Yoga, Mimamsa, and Vedanta.",
      branches: [
        "Nyaya Darshan (न्यायदर्शन)", "Vaisheshika Darshan (वैशेषिकदर्शन)", "Samkhya Darshan (सांख्यदर्शन)",
        "Yoga Darshan (योगदर्शन)", "Mimamsa Darshan (मीमांसादर्शन)", "Vedanta Darshan (वेदान्तदर्शन)"
      ],
      chapterCount: 6
    }, "Holy Scripture Books/Hinduism/The Six Darshans (Philosophy) - षड्दर्शन", "Hinduism");
  }

  if (!allCanonsMap.has("Hindu Sutras (सूत्र)") && !allCanonsMap.has("Hindu Sutras") && !allCanonsMap.has("hindu_sutras")) {
    processDoc("Hindu Sutras (सूत्र)", {
      title: "Hindu Sutras (सूत्र)",
      key: "hindu_sutras",
      religion: "hinduism",
      hierarchy_type: "chapters",
      description: "Foundational Sanskrit aphoristic texts covering yoga, classical philosophy, logic, devotion, and ritual duties.",
      branches: [
        "Narada Bhakti Sutra (नारदभक्तिसूत्र)", "Shandilya Bhakti Sutra (शाण्डिल्यभक्तिसूत्र)", "Shiva Sutra (शिवसूत्र)",
        "Nitya Sutra (नित्यसूत्र)", "Parashurama Kalpa Sutra (परशुरामकल्पसूत्र)", "Apastamba Shulba Sutra (आपस्तम्बशुल्बसूत्र)",
        "Pashupata Sutra (पाशुपतसूत्र)", "Shakti Sutra (शक्तिसूत्र)", "Shri Vidya Ratna Sutra (श्रीविद्यारत्नसूत्र)",
        "Vatulanatha Sutra (वातूलनाथसूत्र)", "Chanakya Sutra (चाणक्यसूत्र)", "Bhrigu Sutra (भृगुसूत्र)"
      ],
      chapterCount: 12
    }, "Holy Scripture Books/Hinduism/Hindu Sutras (सूत्र)", "Hinduism");
  }

  if (!allCanonsMap.has("Agamas & Tantras") && !allCanonsMap.has("Agamas") && !allCanonsMap.has("agamas")) {
    processDoc("Agamas & Tantras", {
      title: "Agamas & Tantras",
      key: "agamas",
      religion: "hinduism",
      hierarchy_type: "chapters",
      description: "The primary manuals of temple architecture, public worship, deity installation, sacred cosmology, and esoteric realization across Shaiva, Shakta, and Vaishnava traditions.",
      branches: [
        "Kubjikamatatantra (कुब्जिकामततन्त्र)", "Kiranatantra (Kiranagama) (किरणतन्त्र / किरणागम)",
        "Prapancasara Tantra (प्रपञ्चसारतन्त्र)", "Jnanasankalini Tantra (ज्ञानसङ्कलिनीतन्त्र)",
        "Satvata Tantra (सात्वततन्त्र)", "Jnanamrtasara Samhita (Narada Pancharatra) (ज्ञानामृतसारसंहिता)",
        "Bhrgu Samhita (Vaikhanasa) (भृगुसंहिता)"
      ],
      chapterCount: 7
    }, "Holy Scripture Books/Hinduism/Agamas & Tantras", "Hinduism");
  }

  // Ensure Tanakh, Mishnah, and Talmud Bavli exist in Master Registry for Judaism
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
      title: "Mishnah (משנה)",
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
      title: "Hindu Mantras, Slokas & Aartis (16 Prayers)",
      book_title: "Hindu Mantras, Slokas & Aartis",
      religion: "prayers",
      hierarchy_type: "chapters",
      key: "prayers_interfaith",
      description: "16 verified Vedic mantras, Upanishadic peace chants, devotional stotrams, and temple aartis, alongside the Devotional Lyrics Anthology.",
      language: "Sanskrit / Hindi / English",
      chapterCount: 16,
      branches: [
        "Shanti Mantras & Gayatri", "Sri Hanuman Chalisa", "Sri Bajrang Baan", "Shiv Tandav Stotram",
        "Sri Ganesha Aarti", "Maha Mrityunjaya Shiva Mantra", "Aditya Hrudaya Stotram", "Madhurashtakam"
      ]
    }, "Holy Scripture Books/Prayers", "Prayers");
  }

  // Ensure Pali Canon exists in Master Registry for Buddhism
  if (!allCanonsMap.has("Pali Canon") && !allCanonsMap.has("buddhism_pali_canon")) {
    processDoc("Pali Canon", {
      title: "Pali Canon (Tipiṭaka - Sutta Pitaka & Khuddaka Nikaya)",
      book_title: "Pali Canon (Tipiṭaka)",
      religion: "buddhism",
      hierarchy_type: "chapters",
      key: "buddhism_pali_canon",
      description: "The foundational scriptural canon of Theravada Buddhism comprising 11 sacred discourse collections across the Sutta Pitaka and Khuddaka Nikaya, aligned with English translations by Bhikkhu Sujato.",
      language: "Pali / English",
      chapterCount: 11,
      branches: [
        "Digha Nikaya (Long Discourses)", "Majjhima Nikaya (Middle Discourses)",
        "Samyutta Nikaya (Linked Discourses)", "Anguttara Nikaya (Numbered Discourses)",
        "Khuddakapatha", "Dhammapada", "Udana", "Itivuttaka", "Sutta Nipata", "Theragatha", "Therigatha"
      ]
    }, "Holy Scripture Books/Buddhism/Pali Canon", "Buddhism");
  }

  // Ensure Mahayana Sutras exists in Master Registry for Buddhism
  if (!allCanonsMap.has("Mahayana Sutras") && !allCanonsMap.has("buddhism_mahayana_sutras")) {
    processDoc("Mahayana Sutras", {
      title: "Mahayana Sutras (महायान सूत्र)",
      book_title: "Mahayana Sutras",
      religion: "buddhism",
      hierarchy_type: "chapters",
      key: "buddhism_mahayana_sutras",
      description: "Foundational Mahayana Buddhist sutras including The Lotus Sutra, The Heart Sutra, and the Sanskrit Lalitavistara Sutra.",
      language: "English / Sanskrit",
      chapterCount: 3,
      branches: [
        "The Lotus Sutra", "The Heart Sutra", "Lalitavistara Sutra"
      ]
    }, "Holy Scripture Books/Buddhism/Mahayana Sutras", "Buddhism");
  }

  // Register Jainism Collections dynamically in Master Registry
  try {
    const liveJainBooks = await fetchJainBooks();
    for (const groupName of JAINISM_GROUP_SUBCOLLECTIONS) {
      const groupBooks = liveJainBooks.filter(
        b => (b._collectionGroup || b.group) === groupName
      );
      if (groupBooks.length === 0) continue;

      const groupKey = `jainism_group_${groupName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")}`;
      if (!allCanonsMap.has(groupName) && !allCanonsMap.has(groupKey)) {
        const languages = Array.from(new Set(groupBooks.map(b => b.language).filter(Boolean))).join(" / ") || "Prakrit / Sanskrit / English";
        processDoc(groupName, {
          title: groupName,
          book_title: groupName,
          religion: "jainism",
          hierarchy_type: "chapters",
          key: groupKey,
          description: `Sacred Jainism scriptures in ${groupName} (${groupBooks.length} texts), loaded from Firestore.`,
          language: languages,
          chapterCount: groupBooks.length,
          branches: groupBooks.map(b => b.title || b.name || b.id)
        }, `Holy Scripture Books/Jainism/${groupName}`, "Jainism");
      }
    }
  } catch (jErr) {
    console.warn("Notice: Could not register Jainism canons in Master Registry:", jErr);
  }

  // Register Islam books dynamically in Master Registry from ISLAM_DYNAMIC_BOOKS
  try {
    const { ISLAM_DYNAMIC_BOOKS, loadIslamRegistry } = await import("./data/islamRegistry");
    const islamBooks = ISLAM_DYNAMIC_BOOKS.length > 0
      ? ISLAM_DYNAMIC_BOOKS
      : await loadIslamRegistry();

    for (const b of islamBooks) {
      const entryId = b.docId || b.key;
      const alreadyExists =
        allCanonsMap.has(entryId) ||
        Array.from(allCanonsMap.values()).some(mc => mc.religion === "islam" && mc.key === b.key);
      if (alreadyExists) continue;

      processDoc(entryId, {
        title: b.title,
        book_title: b.title,
        religion: "islam",
        hierarchy_type: "chapters",
        key: b.key,
        description: b.description,
        language: b.textDirection === "ltr" ? "English" : "Arabic",
        chapterCount: b.divisionsCount,
        license: b.license || "",
        credit: b.credit || "",
        docId: b.docId || entryId,
        collection: b.collection || "",
        textDirection: b.textDirection || "rtl"
      }, b.hebrewSource ? `${b.hebrewSource.basePath.join("/")}/${b.hebrewSource.docId}` : undefined, "Islam");
    }
  } catch (iErr) {
    console.warn("Notice: Could not register Islam canons in Master Registry:", iErr);
  }

  const allCanons = Array.from(allCanonsMap.values());

  return {
    allCanons,
    groupedByReligion
  };
}






