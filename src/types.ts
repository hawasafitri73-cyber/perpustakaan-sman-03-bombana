/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface StudentRow {
  nis: string;
  nama: string;
  // Dynamic mapel values, e.g., "PAI": "200|0" (book 200, borrowed/not returned)
  // or "PAI": "201|1" (book 201, returned)
  // or "PAI": "" (not borrowed)
  [mapel: string]: string;
}

export interface ClassSheetData {
  className: string;
  students: StudentRow[];
}

export interface StockLimit {
  level: '10' | '11' | '12';
  mapel: string;
  stokMaksimal: number;
}

export interface AppDatabase {
  classes: string[]; // List of all classes (E1..E11, XI F1..F8, XII F1..F8)
  stokLimits: StockLimit[]; // Stock configuration per level + mapel
  classData: { [className: string]: StudentRow[] }; // Student records mapped to each class
}

export const MAPEL_KELAS_10 = [
  'PAI', 'B.INDO', 'MATEMATIKA', 'PEND.PANCASILA', 'B.INGGRIS', 'PJOK', 
  'FISIKA', 'KIMIA', 'SEJARAH INDONESIA', 'GEOGRAFI', 'EKONOMI', 
  'BIOLOGI', 'PKWU', 'TIK', 'SOSIOLOGI', 'MULOK'
];

export const MAPEL_KELAS_11_12 = [
  'PAI', 'B.INDO', 'PEMINATAN B.INDO', 'MATEMATIKA', 'PEND.PANCASILA', 
  'B.INGGRIS', 'PEMINATAN B.INGGRIS', 'PJOK', 'PEMINATAN FISIKA', 
  'PEMINATAN KIMIA', 'SEJARAH UMUM', 'PEMINATAN SEJARAH', 'GEOGRAFI', 
  'EKONOMI', 'BIOLOGI', 'SOSIOLOGI', 'SENI BUDAYA', 'BAHASA JEPANG'
];

export function getMapelByClassName(className: string): string[] {
  if (className.startsWith('E')) {
    return MAPEL_KELAS_10;
  }
  return MAPEL_KELAS_11_12;
}

export function getLevelByClassName(className: string): '10' | '11' | '12' {
  if (className.startsWith('XI_') || className.startsWith('XI F')) {
    return '11';
  } else if (className.startsWith('XII_') || className.startsWith('XII F')) {
    return '12';
  } else if (className.startsWith('E')) {
    return '10';
  }
  return '10';
}

// Convert display class name to snake_case for sheet identification if needed
// e.g. "XI F1" -> "XI_F1", "XII F8" -> "XII_F8", "E1" -> "E1"
export function normalizeClassName(className: string): string {
  return className.trim().replace(/\s+/g, '_');
}

export function denormalizeClassName(classNameNormalized: string): string {
  return classNameNormalized.replace(/_/g, ' ');
}
