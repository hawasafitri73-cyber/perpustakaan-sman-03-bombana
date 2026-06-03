/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { 
  School, 
  Database, 
  Settings, 
  Users, 
  BookOpen, 
  LogOut, 
  FileSpreadsheet,
  RefreshCw,
  Clock,
  Sparkles,
  HelpCircle,
  Wrench,
  RotateCcw
} from "lucide-react";
import { 
  type AppDatabase, 
  type StudentRow,
  normalizeClassName 
} from "./types";
import {
  loadLocalDatabase,
  saveLocalDatabase,
  getInitialDatabase,
  CLASSES
} from "./db_helper";
import {
  ensureFirebaseAuth,
  subscribeStockLimits,
  subscribeClassStudents,
  saveStockLimitToFirestore,
  addStudentToFirestore,
  deleteStudentFromFirestore,
  updateBorrowingToFirestore,
  importStudentsToFirestore,
  seedDefaultStockLimits,
  seedInitialStudentsForClass,
  resetLiveDatabaseToDefaults
} from "./firebase_helper";
import Login from "./components/Login";
import ClassList from "./components/ClassList";
import ClassTable from "./components/ClassTable";
import StockSettings from "./components/StockSettings";
import SheetsPanel from "./components/SheetsPanel";
import schoolLogo from "./assets/images/logo_sma_3_bombana_1780369578799.png";

export default function App() {
  // Session details
  const [currentUser, setCurrentUser] = useState<string | null>(null);

  // Nav routing: "dashboard" | "stok" | "sheets"
  const [activeTab, setActiveTab] = useState<'dashboard' | 'stok' | 'sheets'>('dashboard');

  // Specific class viewing
  const [activeClass, setActiveClass] = useState<string | null>(null);

  // Core structured database with built-in classes initialized
  const [db, setDb] = useState<AppDatabase>({
    classes: CLASSES,
    stokLimits: [],
    classData: {}
  });

  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState("");

  const triggerAppToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2200);
  };

  // Pull database state from Firebase / Fallback to local
  const fetchDatabase = async () => {
    setLoading(true);
    try {
      await ensureFirebaseAuth();
    } catch (err: any) {
      console.warn("Auth initialization failed:", err);
    } finally {
      setLoading(false);
    }
  };

  // Connect to Firebase and Subscribe on startup
  useEffect(() => {
    // Check local session
    const savedUser = localStorage.getItem("perpus_sman3_user");
    if (savedUser) {
      setCurrentUser(savedUser);
    }

    let unsubStock: (() => void) | undefined;
    
    const initializeAppDatabase = async () => {
      setLoading(true);
      try {
        await ensureFirebaseAuth();
        
        // Subscribe to Stock Limits globally
        unsubStock = subscribeStockLimits(
          (limits) => {
            setDb(prev => ({
              ...prev,
              stokLimits: limits
            }));
            setLoading(false);
          },
          async () => {
            // Seeding if blank
            await seedDefaultStockLimits();
          }
        );
      } catch (err) {
        console.error("Failed to sync with Firebase, fallback to LocalStorage", err);
        // Fallback to local storage
        const localData = loadLocalDatabase();
        setDb(localData);
        setLoading(false);
      }
    };

    initializeAppDatabase();
    
    return () => {
      if (unsubStock) unsubStock();
    };
  }, []);

  // Subscribe to students list of the selected class
  useEffect(() => {
    if (!activeClass) return;

    const unsubscribe = subscribeClassStudents(
      activeClass,
      (students) => {
        setDb(prev => ({
          ...prev,
          classData: {
            ...prev.classData,
            [activeClass]: students
          }
        }));
      },
      async () => {
        // If empty class (e.g., E1, XI F1, XII F1 on fresh boot), let's auto-seed default students
        if (["E1", "XI F1", "XII F1"].includes(activeClass)) {
          await seedInitialStudentsForClass(activeClass);
        } else {
          setDb(prev => ({
            ...prev,
            classData: {
              ...prev.classData,
              [activeClass]: []
            }
          }));
        }
      }
    );

    return () => unsubscribe();
  }, [activeClass]);

  // Login handler
  const handleLoginSuccess = (user: string) => {
    setCurrentUser(user);
    localStorage.setItem("perpus_sman3_user", user);
    triggerAppToast(`Selamat datang kembali, ${user === 'admin' ? 'Administrator' : 'Staf Perpustakaan'}!`);
  };

  // Logout handler
  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem("perpus_sman3_user");
    setActiveClass(null);
    setActiveTab("dashboard");
    triggerAppToast("Berhasil keluar dari perpustakaan.");
  };

  // Add student action
  const handleAddStudent = async (nis: string, nama: string): Promise<{ success: boolean; error?: string }> => {
    if (!activeClass) return { success: false, error: "Pilih kelas terlebih dahulu." };
    
    const classStudents = db.classData[activeClass] || [];
    const exists = classStudents.some(s => s.nis === nis);
    if (exists) {
      return { success: false, error: `Siswa dengan NIS ${nis} sudah terdaftar di kelas ${activeClass}.` };
    }

    const newStudent: StudentRow = { nis, nama };
    try {
      await addStudentToFirestore(activeClass, newStudent);
      triggerAppToast(`Siswa "${nama}" berhasil ditambahkan ke kelas ${activeClass}!`);
      return { success: true };
    } catch (err) {
      return { success: false, error: "Gagal menyimpan data siswa ke database online." };
    }
  };

  // Import bulk students action
  const handleImportStudents = async (studentsList: Array<{nis: string, nama: string}>): Promise<{ success: boolean; stats?: { imported: number, skipped: number }; error?: string }> => {
    if (!activeClass) return { success: false, error: "Tidak ada rombel aktif." };

    const classStudents = db.classData[activeClass] || [];
    let imported = 0;
    let skipped = 0;
    const addedStudents: { nis: string; nama: string }[] = [];

    studentsList.forEach(s => {
      const { nis, nama } = s;
      if (!nis || !nama) {
        skipped++;
        return;
      }
      const exists = classStudents.some(st => st.nis === nis) || addedStudents.some(st => st.nis === nis);
      if (exists) {
        skipped++;
        return;
      }
      addedStudents.push({ nis, nama });
      imported++;
    });

    if (imported > 0) {
      try {
        await importStudentsToFirestore(activeClass, addedStudents);
      } catch (err) {
        return { success: false, error: "Gagal mengimpor data ke database online." };
      }
    }

    return { 
      success: true, 
      stats: { imported, skipped } 
    };
  };

  // Delete student action
  const handleDeleteStudent = async (nis: string): Promise<boolean> => {
    if (!activeClass) return false;
    try {
      await deleteStudentFromFirestore(activeClass, nis);
      triggerAppToast("Data siswa berhasil dihapus.");
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  // Update book borrow cell action (instantly saves)
  const handleUpdateBookCell = async (nis: string, mapel: string, value: string): Promise<boolean> => {
    if (!activeClass) return false;
    try {
      await updateBorrowingToFirestore(activeClass, nis, mapel, value);
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  // Update book stock limit action
  const handleUpdateStock = async (level: '10' | '11' | '12', mapel: string, limit: number): Promise<boolean> => {
    try {
      await saveStockLimitToFirestore(level, mapel, limit);
      triggerAppToast(`Stok maksimal buku ${mapel} berhasil disimpan.`);
      return true;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  // Reset database tool
  const handleResetDatabase = async () => {
    const ok = window.confirm("Perhatian! Tindakan ini akan mengosongkan perubahan di Firebase database bersama dan merestorasi data replika awal perpustakaan SMAN 03 Bombana. Lanjutkan?");
    if (!ok) return;

    setLoading(true);
    try {
      await resetLiveDatabaseToDefaults();
      triggerAppToast("Database perpustakaan online berhasil direset ke setelan awal SMAN 03 Bombana.");
      setActiveClass(null);
    } catch (err: any) {
      alert("Gagal mereset database online.");
    } finally {
      setLoading(false);
    }
  };

  // Guard: If not logged-in, show the beautiful Login Panel
  if (!currentUser) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] font-sans text-[#2D3748] flex flex-col selection:bg-sky-200" id="library-dashboard-layout">
      {/* Dynamic Toast indicator */}
      {toastMsg && (
        <div className="fixed top-4 right-4 z-[9999] bg-[#E6FDF0] hover:bg-[#E6FDF0]/90 text-[#15803D] border border-green-200 px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 transform transition-all duration-300 animate-fade-in text-xs font-semibold">
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Main Masthead Header bar */}
      <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-6 flex items-center justify-between sticky top-0 z-50 flex-shrink-0">
        {/* SMAN 03 Bombana Logo & Title */}
        <div className="flex items-center gap-3">
          <img 
            src={schoolLogo} 
            className="w-10 h-10 object-contain shrink-0" 
            alt="Logo SMAN 03 Bombana" 
            referrerPolicy="no-referrer"
          />
          <div className="flex flex-col">
            <h1 className="text-lg font-bold text-[#4682B4] leading-tight tracking-wide">SMA NEGERI 03 BOMBANA</h1>
            <p className="text-xs text-gray-500 uppercase tracking-widest font-semibold">Perpustakaan Digital</p>
          </div>
        </div>

        {/* User Info / Session & Settings controls */}
        <div className="flex items-center gap-4">
          {/* Active User Badge */}
          <div className="hidden sm:flex flex-col text-right">
            <p className="text-sm font-semibold text-[#2D3748] capitalize">
              {currentUser === 'admin' ? 'Administrator' : 'Staf Perpustakaan'}
            </p>
            <p className="text-[10px] text-gray-400 font-mono">
              {currentUser === 'admin' ? 'admin@sman03bombana.sch.id' : 'staf@sman03bombana.sch.id'}
            </p>
          </div>

          <div className="h-8 w-px bg-[#E2E8F0] hidden sm:block"></div>

          {/* Quick reset data button */}
          <button
            onClick={handleResetDatabase}
            className="p-2 border border-[#E2E8F0] text-gray-400 hover:text-gray-600 hover:bg-[#F5F7FA] rounded-xl transition-all cursor-pointer"
            title="Reset Database ke Sample SMAN 3 Bombana"
            id="btn-reset-db-tool"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Standard Logout Trigger */}
          <button
            onClick={handleLogout}
            className="px-4 py-2 bg-[#4682B4] hover:bg-opacity-90 text-white text-sm font-medium rounded-full shadow-sm cursor-pointer transition-all duration-200"
            id="logout-button"
          >
            Keluar
          </button>
        </div>
      </header>

      {/* Main Workspace Frame container */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 flex flex-col lg:flex-row gap-6 relative">
        {/* Navigation Rail Sidebar */}
        <aside className="w-full lg:w-60 shrink-0 flex flex-col gap-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-sm space-y-4">
            <span className="text-[10px] uppercase tracking-widest text-[#4682B4] font-bold block mb-2 px-2">Menu Utama</span>
            
            <nav className="space-y-1" id="nav-navigation-menu">
              <button
                onClick={() => { setActiveTab('dashboard'); setActiveClass(null); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  activeTab === 'dashboard' && !activeClass
                    ? 'bg-[#87CEEB] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-[#F5F7FA]'
                }`}
              >
                <Database className="w-4 h-4 shrink-0" />
                Dashboard & Kelas
              </button>

              <button
                onClick={() => { setActiveTab('stok'); setActiveClass(null); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  activeTab === 'stok'
                    ? 'bg-[#87CEEB] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-[#F5F7FA]'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                Atur Stok & Katalog
              </button>

              <button
                onClick={() => { setActiveTab('sheets'); setActiveClass(null); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                  activeTab === 'sheets'
                    ? 'bg-[#87CEEB] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-[#F5F7FA]'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                Daftar Sheet Google
              </button>
            </nav>

            {/* Quick Status Block */}
            <div className="pt-4 mt-4 border-t border-[#E2E8F0] px-2 space-y-3 text-xs text-gray-500">
              <div className="flex items-center justify-between">
                <span>Tahun Ajaran:</span>
                <span className="font-semibold text-slate-600">2026 Ganjil</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Total Rombel:</span>
                <span className="font-semibold text-slate-600">{db.classes?.length || 27} Kelas</span>
              </div>
            </div>
          </div>

            <div className="p-4 bg-[#E6FDF0] rounded-2xl border border-green-200 text-xs">
              <p className="text-[10px] text-emerald-600 font-bold uppercase mb-1">Metode Sistem</p>
              <div className="flex items-center gap-2 text-emerald-700 font-bold">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span> 
                Database Cloud Aktif
              </div>
              <p className="text-[10px] text-gray-500 mt-1 leading-relaxed font-medium">
                Tersambung langsung ke cloud database bersama. Perubahan di perangkat mana pun langsung tersinkronisasi multi-admin secara real-time!
              </p>
            </div>
         </aside>

        {/* Content Panel Frame */}
        <section className="flex-1 min-w-0">
          {loading ? (
            /* Immersive beautiful loading skeletons */
            <div className="h-96 flex flex-col items-center justify-center bg-white border border-slate-150 rounded-2xl p-8 text-center shadow-sm" id="loading-indicator">
              <RefreshCw className="w-10 h-10 text-sky-450 animate-spin mb-4" />
              <h3 className="font-display font-semibold text-slate-700">Menyambung ke Database cloud...</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm leading-relaxed">
                Mensinkronisasikan basis data real-time dengan server cloud perpustakaan bersama SMAN 3 Bombana. Sesaat lagi halaman Anda siap.
              </p>
            </div>
          ) : activeClass ? (
            /* Sub-screen: Class Specific Spreadsheet checkout matrix */
            <ClassTable
              className={activeClass}
              db={db}
              onBack={() => setActiveClass(null)}
              onAddStudent={handleAddStudent}
              onDeleteStudent={handleDeleteStudent}
              onUpdateBookCell={handleUpdateBookCell}
              onImportStudents={handleImportStudents}
            />
          ) : activeTab === 'stok' ? (
            <StockSettings 
              db={db} 
              onUpdateStock={handleUpdateStock}
              onRefreshAll={fetchDatabase}
            />
          ) : activeTab === 'sheets' ? (
            <SheetsPanel 
              db={db} 
              onRefreshAll={fetchDatabase}
            />
          ) : (
            /* Default main view: Rombel list and Metrics indicators Dashboard */
            <ClassList 
              db={db} 
              onSelectClass={(cls) => setActiveClass(cls)} 
            />
          )}
        </section>
      </main>

      {/* Aesthetic standard footer */}
      <footer className="bg-white border-t border-slate-100 mt-12 py-5 px-8 text-center text-xs text-slate-400 font-medium flex flex-col sm:flex-row items-center justify-between gap-4">
        <span>SMA Negeri 03 Bombana - Perpustakaan Digital © 2026</span>
        <span className="text-[10px] bg-slate-50 text-slate-500 border border-slate-200/50 px-2.5 py-1 rounded-lg">
          Simulasi Sinkronisasi G-Sheets Terverifikasi Aman
        </span>
      </footer>
    </div>
  );
}
