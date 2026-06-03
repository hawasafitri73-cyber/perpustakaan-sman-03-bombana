/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from "express";
import fs from "fs";
import path from "path";
import { createServer as createViteServer } from "vite";
import { 
  type AppDatabase, 
  type StudentRow, 
  type StockLimit,
  MAPEL_KELAS_10,
  MAPEL_KELAS_11_12
} from "./src/types";

const PORT = 3000;
const DB_FILE = path.join(process.cwd(), "data_perpustakaan.json");

// Generate all school classes
const CLASSES = [
  // Kelas 10
  "E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9", "E10", "E11",
  // Kelas 11
  "XI F1", "XI F2", "XI F3", "XI F4", "XI F5", "XI F6", "XI F7", "XI F8",
  // Kelas 12
  "XII F1", "XII F2", "XII F3", "XII F4", "XII F5", "XII F6", "XII F7", "XII F8"
];

// Seed DB function
function getInitialDatabase(): AppDatabase {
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

// Load DB from file or seed
function loadDatabase(): AppDatabase {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, "utf-8");
      const db = JSON.parse(data) as AppDatabase;
      
      // Ensure all classes are present in classData
      if (!db.classes) db.classes = CLASSES;
      if (!db.stokLimits) db.stokLimits = [];
      if (!db.classData) db.classData = {};
      
      CLASSES.forEach(cls => {
        if (!db.classData[cls]) {
          db.classData[cls] = [];
        }
      });
      return db;
    }
  } catch (error) {
    console.error("Error loading database, using default", error);
  }
  
  const defaultDb = getInitialDatabase();
  saveDatabase(defaultDb);
  return defaultDb;
}

// Save DB to file
function saveDatabase(db: AppDatabase) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to write database file:", err);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  let db = loadDatabase();

  // API Ends
  // Get database state
  app.get("/api/db", (req, res) => {
    res.json(db);
  });

  // Save full database configuration
  app.post("/api/db/save", (req, res) => {
    try {
      db = req.body as AppDatabase;
      saveDatabase(db);
      res.json({ success: true, message: "Seluruh data berhasil disinkronisasi ke server (simulasi Google Sheets)." });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // Update a book status in cell (auto-save action)
  app.post("/api/book/update", (req, res) => {
    const { className, nis, mapel, value } = req.body;
    // value is "200|0" (borrowed/not returned), "200|1" (returned), or "" (none)
    try {
      if (!db.classData[className]) {
        return res.status(404).json({ success: false, error: `Kelas ${className} tidak ditemukan` });
      }
      
      const students = db.classData[className];
      const studentIndex = students.findIndex(s => s.nis === nis);
      
      if (studentIndex === -1) {
        return res.status(404).json({ success: false, error: `Siswa dengan NIS ${nis} tidak ditemukan` });
      }

      students[studentIndex][mapel] = value || "";
      saveDatabase(db);
      res.json({ success: true, message: "Kondisi buku berhasil diperbarui secara instan." });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // Add Student to a Class
  app.post("/api/student/add", (req, res) => {
    const { className, nis, nama } = req.body;
    try {
      if (!className || !nis || !nama) {
        return res.status(400).json({ success: false, error: "NIS, Nama, dan Kelas diperlukan." });
      }
      if (!db.classData[className]) {
        db.classData[className] = [];
      }
      
      // Ensure NIS is unique globally or at least in class
      const exists = db.classData[className].some(s => s.nis === nis);
      if (exists) {
        return res.status(400).json({ success: false, error: `Siswa dengan NIS ${nis} sudah ada di kelas ini.` });
      }
      
      const newStudent: StudentRow = { nis, nama };
      db.classData[className].push(newStudent);
      saveDatabase(db);
      res.json({ success: true, student: newStudent, message: "Siswa berhasil ditambahkan." });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // Import Students in Bulk
  app.post("/api/student/import", (req, res) => {
    const { className, students } = req.body;
    try {
      if (!className || !Array.isArray(students)) {
        return res.status(400).json({ success: false, error: "Kelas dan data siswa tidak valid." });
      }
      if (!db.classData[className]) {
        db.classData[className] = [];
      }

      const added: StudentRow[] = [];
      const stats = { imported: 0, skipped: 0 };

      for (const s of students) {
        const { nis, nama } = s;
        if (!nis || !nama) {
          stats.skipped++;
          continue;
        }

        const exists = db.classData[className].some(st => st.nis === nis);
        if (exists) {
          stats.skipped++;
          continue;
        }

        // Fill book loans as empty for new students
        const newStudent: StudentRow = { nis, nama };
        db.classData[className].push(newStudent);
        added.push(newStudent);
        stats.imported++;
      }

      if (stats.imported > 0) {
        saveDatabase(db);
      }

      res.json({ 
        success: true, 
        added, 
        stats, 
        message: `Berhasil mengimpor ${stats.imported} siswa, melewatkan ${stats.skipped} karena duplikasi atau tidak valid.` 
      });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // Delete Student from Class
  app.post("/api/student/delete", (req, res) => {
    const { className, nis } = req.body;
    try {
      if (!db.classData[className]) {
        return res.status(444).json({ success: false, error: "Kelas tidak ditemukan." });
      }
      db.classData[className] = db.classData[className].filter(s => s.nis !== nis);
      saveDatabase(db);
      res.json({ success: true, message: "Siswa berhasil dihapus." });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // Update Stock Limit per Level and Mapel
  app.post("/api/stok/update", (req, res) => {
    const { level, mapel, stokMaksimal } = req.body;
    try {
      const idx = db.stokLimits.findIndex(s => s.level === level && s.mapel === mapel);
      if (idx !== -1) {
        db.stokLimits[idx].stokMaksimal = Number(stokMaksimal);
      } else {
        db.stokLimits.push({ level, mapel, stokMaksimal: Number(stokMaksimal) });
      }
      saveDatabase(db);
      res.json({ success: true, message: "Stok maksimal buku berhasil disimpan." });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // Reset database tool
  app.post("/api/db/reset", (req, res) => {
    try {
      db = getInitialDatabase();
      saveDatabase(db);
      res.json({ success: true, message: "Data perpustakaan berhasil direset ke settingan awal SMAN 03 Bombana!" });
    } catch (e: any) {
      res.status(500).json({ success: false, error: e.message });
    }
  });

  // Generate CSV for specific Sheet (Mock Google Sheet download)
  // Let's create an endpoint that sends down structural schema values which users can copy directly to Google Sheets!
  app.get("/api/export/csv/:sheetName", (req, res) => {
    const { sheetName } = req.params;
    try {
      if (sheetName === "Daftar_Kelas") {
        let csv = "Kelas\n";
        CLASSES.forEach(c => { csv += `${c}\n`; });
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=Daftar_Kelas.csv`);
        return res.send(csv);
      }

      if (sheetName === "Pengaturan_Stok") {
        let csv = "Kelas/Fase,Mata Pelajaran,Stok Maksimal\n";
        db.stokLimits.forEach(sl => {
          csv += `Fase ${sl.level === '10' ? 'E (Kelas 10)' : 'F (Kelas ' + sl.level + ')'},${sl.mapel},${sl.stokMaksimal}\n`;
        });
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=Pengaturan_Stok.csv`);
        return res.send(csv);
      }

      // Check if it's a class
      const normalizedClass = sheetName.replace(/_/g, " ");
      const foundClass = CLASSES.find(c => c.toLowerCase() === normalizedClass.toLowerCase() || c.replace(/\s+/g, "_").toLowerCase() === sheetName.toLowerCase());
      
      if (foundClass) {
        const students = db.classData[foundClass] || [];
        const mapels = foundClass.startsWith("E") ? MAPEL_KELAS_10 : MAPEL_KELAS_11_12;
        
        let headerRow = ["NIS", "Nama Siswa", ...mapels].join(",");
        let rows = [headerRow];
        
        students.forEach(st => {
          let rowData = [st.nis, `"${st.nama.replace(/"/g, '""')}"`];
          mapels.forEach(m => {
            const val = st[m] || ""; // format: NOMOR|STATUS (e.g. 200|0)
            rowData.push(val);
          });
          rows.push(rowData.join(","));
        });
        
        const csvContent = rows.join("\n");
        res.setHeader("Content-Type", "text/csv");
        res.setHeader("Content-Disposition", `attachment; filename=${foundClass.replace(/\s+/g, "_")}.csv`);
        return res.send(csvContent);
      }

      res.status(404).send("Lembar data sheet tidak ditemukan.");
    } catch (e: any) {
      res.status(500).send(e.message);
    }
  });

  // Vite development middleware or static production handler
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server Perpustakaan SMAN 3 Bombana berjalan di http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error("Gagal memulai server:", err);
});
