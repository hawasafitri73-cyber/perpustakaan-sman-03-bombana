/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  collection, 
  doc, 
  setDoc, 
  deleteDoc, 
  onSnapshot, 
  writeBatch,
  getDocs,
  getDoc,
  updateDoc,
  query,
  limit
} from "firebase/firestore";
import { signInAnonymously } from "firebase/auth";
import { db, auth, handleFirestoreError, OperationType } from "./firebase";
import { type StudentRow, type StockLimit, MAPEL_KELAS_10, MAPEL_KELAS_11_12 } from "./types";
import { getInitialDatabase } from "./db_helper";

// Authenticate user transparently behind the scenes
export async function ensureFirebaseAuth(): Promise<string> {
  try {
    if (auth.currentUser) {
      return auth.currentUser.uid;
    }
    const cred = await signInAnonymously(auth);
    return cred.user.uid;
  } catch (error) {
    console.warn("Firebase Anonymous Auth failed to sign in, proceeding in safe guest mode:", error);
    // Return a fallback UID so the application doesn't disable Firestore sync
    return "guest_fallback_uid";
  }
}

// Subscribe to global Stock Limits
export function subscribeStockLimits(
  onUpdate: (limits: StockLimit[]) => void,
  onEmpty: () => void
): () => void {
  const collectionRef = collection(db, "stokLimits");
  
  return onSnapshot(
    collectionRef,
    (snapshot) => {
      if (snapshot.empty) {
        onEmpty();
        return;
      }
      
      const limits: StockLimit[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        limits.push({
          level: data.level,
          mapel: data.mapel,
          stokMaksimal: Number(data.stokMaksimal || 0)
        });
      });
      onUpdate(limits);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, "stokLimits");
    }
  );
}

// Seed Initial configurations if limits are blank
export async function seedDefaultStockLimits(): Promise<void> {
  const path = "stokLimits";
  try {
    const batch = writeBatch(db);
    
    // Set default stocks to 250 for Level 10, 300 for 11 & 12
    MAPEL_KELAS_10.forEach(mapel => {
      const docId = `10_${mapel.replace(/\//g, "_")}`;
      const docRef = doc(db, "stokLimits", docId);
      batch.set(docRef, { level: "10", mapel, stokMaksimal: 250 });
    });
    
    MAPEL_KELAS_11_12.forEach(mapel => {
      const docId11 = `11_${mapel.replace(/\//g, "_")}`;
      const docRef11 = doc(db, "stokLimits", docId11);
      batch.set(docRef11, { level: "11", mapel, stokMaksimal: 300 });

      const docId12 = `12_${mapel.replace(/\//g, "_")}`;
      const docRef12 = doc(db, "stokLimits", docId12);
      batch.set(docRef12, { level: "12", mapel, stokMaksimal: 300 });
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// Subscribe to specific Class's students (lazy load on selection)
export function subscribeClassStudents(
  className: string,
  onUpdate: (students: StudentRow[]) => void,
  onEmpty: () => void
): () => void {
  const normalizedClass = className.replace(/\s+/g, "_");
  const collectionPath = `classes/${normalizedClass}/students`;
  const collectionRef = collection(db, "classes", normalizedClass, "students");

  return onSnapshot(
    collectionRef,
    (snapshot) => {
      if (snapshot.empty) {
        onEmpty();
        return;
      }

      const students: StudentRow[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const student: StudentRow = {
          nis: data.nis,
          nama: data.nama
        };
        // Restore mapel data fields
        Object.keys(data).forEach((key) => {
          if (key !== "nis" && key !== "nama") {
            student[key] = String(data[key]);
          }
        });
        students.push(student);
      });
      onUpdate(students);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, collectionPath);
    }
  );
}

// Seed default students for a specific class if Firestore is empty but we have local model
export async function seedInitialStudentsForClass(className: string): Promise<void> {
  const normalizedClass = className.replace(/\s+/g, "_");
  const path = `classes/${normalizedClass}/students`;
  
  try {
    const rawData = getInitialDatabase();
    const demoStudents = rawData.classData[className] || [];
    if (demoStudents.length === 0) return;

    const batch = writeBatch(db);
    demoStudents.forEach(st => {
      const studentDocRef = doc(db, "classes", normalizedClass, "students", st.nis);
      batch.set(studentDocRef, st);
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// Save single stock limit update
export async function saveStockLimitToFirestore(
  level: "10" | "11" | "12",
  mapel: string,
  limitValue: number
): Promise<void> {
  const docId = `${level}_${mapel.replace(/\//g, "_")}`;
  const path = `stokLimits/${docId}`;
  
  try {
    const docRef = doc(db, "stokLimits", docId);
    await setDoc(docRef, {
      level,
      mapel,
      stokMaksimal: limitValue
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// Add student row
export async function addStudentToFirestore(
  className: string,
  student: StudentRow
): Promise<void> {
  const normalizedClass = className.replace(/\s+/g, "_");
  const path = `classes/${normalizedClass}/students/${student.nis}`;
  
  try {
    const docRef = doc(db, "classes", normalizedClass, "students", student.nis);
    await setDoc(docRef, student);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// Delete student row
export async function deleteStudentFromFirestore(
  className: string,
  nis: string
): Promise<void> {
  const normalizedClass = className.replace(/\s+/g, "_");
  const path = `classes/${normalizedClass}/students/${nis}`;
  
  try {
    const docRef = doc(db, "classes", normalizedClass, "students", nis);
    await deleteDoc(docRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// Update single cell borrowing info (e.g., student changed book selection)
export async function updateBorrowingToFirestore(
  className: string,
  nis: string,
  mapel: string,
  value: string
): Promise<void> {
  const normalizedClass = className.replace(/\s+/g, "_");
  const path = `classes/${normalizedClass}/students/${nis}`;
  
  try {
    const docRef = doc(db, "classes", normalizedClass, "students", nis);
    
    // Fetch the current student document first to merge in memory
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const currentData = docSnap.data();
      const updatedData = { ...currentData, [mapel]: value };
      // setDoc without merge avoids Firestore splitting keys with dots (like 'B.INDO') into nested maps
      await setDoc(docRef, updatedData);
    } else {
      // Fallback if document doesn't exist yet on Firestore
      await setDoc(docRef, { nis, nama: "", [mapel]: value });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// Import multiple students securely using batch
export async function importStudentsToFirestore(
  className: string,
  students: { nis: string; nama: string }[]
): Promise<void> {
  const normalizedClass = className.replace(/\s+/g, "_");
  const path = `classes/${normalizedClass}/students`;

  try {
    const batch = writeBatch(db);
    students.forEach((st) => {
      const docRef = doc(db, "classes", normalizedClass, "students", st.nis);
      batch.set(docRef, {
        nis: st.nis,
        nama: st.nama
      }, { merge: true });
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// Reset entire live database to defaults
export async function resetLiveDatabaseToDefaults(): Promise<void> {
  // Wipe stockLimits
  try {
    const limitsSnap = await getDocs(collection(db, "stokLimits"));
    const limitsBatch = writeBatch(db);
    limitsSnap.forEach((docVal) => {
      limitsBatch.delete(docVal.ref);
    });
    await limitsBatch.commit();
  } catch (e) {
    console.error("Clean limits snap issue", e);
  }

  // Populate default stock limits
  await seedDefaultStockLimits();

  // Wipe classes student records for classes that have been initialized
  const CLASSES_LIST = [
    "E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9", "E10", "E11",
    "XI F1", "XI F2", "XI F3", "XI F4", "XI F5", "XI F6", "XI F7", "XI F8",
    "XII F1", "XII F2", "XII F3", "XII F4", "XII F5", "XII F6", "XII F7", "XII F8"
  ];

  for (const cls of CLASSES_LIST) {
    const normalizedClass = cls.replace(/\s+/g, "_");
    try {
      const studentsSnap = await getDocs(collection(db, "classes", normalizedClass, "students"));
      if (!studentsSnap.empty) {
        const studentBatch = writeBatch(db);
        studentsSnap.forEach((docVal) => {
          studentBatch.delete(docVal.ref);
        });
        await studentBatch.commit();
      }
    } catch (e) {
      console.error(`Wiping students for class ${cls} err:`, e);
    }
  }

  // Seed default students on E1, XI F1, XII F1 specifically
  await seedInitialStudentsForClass("E1");
  await seedInitialStudentsForClass("XI F1");
  await seedInitialStudentsForClass("XII F1");
}
