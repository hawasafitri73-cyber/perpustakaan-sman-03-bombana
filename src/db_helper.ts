/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { 
  type AppDatabase, 
  type StudentRow, 
  type StockLimit,
  MAPEL_KELAS_10,
  MAPEL_KELAS_11_12
} from "./types";

export const CLASSES = [
  // Kelas 10
  "E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9", "E10", "E11",
  // Kelas 11
  "XI F1", "XI F2", "XI F3", "XI F4", "XI F5", "XI F6", "XI F7", "XI F8",
  // Kelas 12
  "XII F1", "XII F2", "XII F3", "XII F4", "XII F5", "XII F6", "XII F7", "XII F8"
];

export function getInitialDatabase(): AppDatabase {
  const stokLimits: StockLimit[] = [];
  
  // Set default stocks to 250 for all mapels of all levels
  // Level 10
  MAPEL_KELAS_10.forEach(mapel => {
    stokLimits.push({ level: "10", mapel, stokMaksimal: 250 });
  });
  // Level 11
  MAPEL_KELAS_11_12.forEach(mapel => {
    stokLimits.push({ level: "11", mapel, stokMaksimal: 300 });
  });
  // Level 12
  MAPEL_KELAS_11_12.forEach(mapel => {
    stokLimits.push({ level: "12", mapel, stokMaksimal: 300 });
  });

  // Seeds some initial students
  const classData: { [className: string]: StudentRow[] } = {};
  
  // Initialize all classes with empty student array
  CLASSES.forEach(cls => {
    classData[cls] = [];
  });

  // Sample data E1
  classData["E1"] = [
    { nis: "1024001", nama: "Budi Santoso", PAI: "20|0", "B.INDO": "150|0", MATEMATIKA: "35|1", "PEND.PANCASILA": "82|0" },
    { nis: "1024002", nama: "Ani Wijaya", PAI: "21|1", "B.INDO": "151|0", MATEMATIKA: "36|0", "BIOLOGI": "110|0" },
    { nis: "1024003", nama: "Citra Lestari", PAI: "22|0", MATEMATIKA: "37|0", "BIOLOGI": "111|1", "TIK": "5|0" },
    { nis: "1024004", nama: "Doni Pratama", "B.INDO": "152|0", "KIMIA": "45|0", "FISIKA": "90|0", "MULOK": "12|1" },
    { nis: "1024005", nama: "Eka Saputra", BIOLOGI: "112|0", "FISIKA": "91|0", "EKONOMI": "14|0" }
  ];

  // Sample data XI F1
  classData["XI F1"] = [
    { nis: "1023001", nama: "Farhan Hidayat", PAI: "12|0", "B.INDO": "54|1", GEOGRAFI: "99|0", "SOSIOLOGI": "30|0" },
    { nis: "1023002", nama: "Giska Amalia", PAI: "13|0", "B.INDO": "55|0", BIOLOGI: "45|0" },
    { nis: "1023003", nama: "Hendra Setiawan", MATEMATIKA: "220|0", "PEMINATAN FISIKA": "88|0" }
  ];

  // Sample data XII F1
  classData["XII F1"] = [
    { nis: "1022001", nama: "Indah Permata Sari", PAI: "5|1", "B.INDO": "12|0", "BAHASA JEPANG": "8|0" },
    { nis: "1022002", nama: "Joko Susilo", "PEMINATAN KIMIA": "40|0", MATEMATIKA: "190|1" }
  ];

  return {
    classes: CLASSES,
    stokLimits,
    classData
  };
}

export const LOCAL_DB_KEY = "sman3_bombana_local_perpus_db_v2";

export function loadLocalDatabase(): AppDatabase {
  try {
    const data = localStorage.getItem(LOCAL_DB_KEY);
    if (data) {
      const parsed = JSON.parse(data) as AppDatabase;
      if (parsed && parsed.classes && parsed.classes.length > 0) {
        // Double check all classes are present in state
        CLASSES.forEach(cls => {
          if (!parsed.classData[cls]) {
            parsed.classData[cls] = [];
          }
        });
        return parsed;
      }
    }
  } catch (e) {
    console.warn("Corrupted local storage database, returning a fresh one", e);
  }
  
  const fresh = getInitialDatabase();
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(fresh));
  return fresh;
}

export function saveLocalDatabase(db: AppDatabase): void {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db));
}
