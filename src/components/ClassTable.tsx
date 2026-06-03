/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import * as XLSX from "xlsx";
import { 
  ArrowLeft, 
  UserPlus, 
  Trash2, 
  Search, 
  Check, 
  HelpCircle, 
  Database,
  BookOpen,
  CheckCircle,
  X,
  AlertTriangle,
  RotateCcw,
  Upload
} from "lucide-react";
import { 
  type AppDatabase, 
  type StudentRow, 
  getMapelByClassName,
  getLevelByClassName
} from "../types";

interface ClassTableProps {
  className: string;
  db: AppDatabase;
  onBack: () => void;
  onAddStudent: (nis: string, nama: string) => Promise<{ success: boolean; error?: string }>;
  onDeleteStudent: (nis: string) => Promise<boolean>;
  onUpdateBookCell: (nis: string, mapel: string, val: string) => Promise<boolean>;
  onImportStudents: (students: Array<{nis: string, nama: string}>) => Promise<{ success: boolean; stats?: { imported: number, skipped: number }; error?: string }>;
}

export default function ClassTable({ 
  className, 
  db, 
  onBack, 
  onAddStudent, 
  onDeleteStudent,
  onUpdateBookCell,
  onImportStudents
}: ClassTableProps) {
  const students = db.classData[className] || [];
  const mapels = getMapelByClassName(className);
  const level = getLevelByClassName(className);

  const [searchQuery, setSearchQuery] = useState("");
  
  // Modals / forms state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newNis, setNewNis] = useState("");
  const [newNama, setNewNama] = useState("");
  const [addError, setAddError] = useState("");

  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState("");
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parser for raw text (supports TSV, CSV, Semicolon and space)
  const parseStudentsData = (text: string) => {
    const lines = text.split(/\r?\n/);
    const result: Array<{nis: string, nama: string}> = [];
    
    for (let line of lines) {
      line = line.trim();
      if (!line) continue;
      
      // Split by tab, semicolon, vertical bar or comma
      let parts = line.split(/[\t;|]/);
      if (parts.length >= 2) {
        const nis = parts[0].trim();
        const nama = parts.slice(1).join(" ").trim();
        if (nis && nama) {
          result.push({ nis, nama });
        }
      } else {
        // Try comma split path
        let commaParts = line.split(',');
        if (commaParts.length >= 2) {
          const nis = commaParts[0].trim();
          const nama = commaParts.slice(1).join(" ").trim();
          if (nis && nama) {
            result.push({ nis, nama });
            continue;
          }
        }

        // Try space-split if first word is digits (Cth: "123456 Ahmad")
        const spaceParts = line.split(/\s+/);
        if (spaceParts.length >= 2) {
          const first = spaceParts[0];
          if (/^\d+$/.test(first)) {
            const nis = first;
            const nama = spaceParts.slice(1).join(" ");
            result.push({ nis, nama });
          }
        }
      }
    }
    return result;
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError("");
    
    const parsed = parseStudentsData(importText);
    if (parsed.length === 0) {
      setImportError("Tidak ada data siswa valid yang ditemukan. Pastikan format penulisan benar.");
      return;
    }

    setImportLoading(true);
    try {
      const res = await onImportStudents(parsed);
      if (res.success && res.stats) {
        triggerToast(`Berhasil mengimpor ${res.stats.imported} siswa, melewatkan ${res.stats.skipped} karena telah terdaftar.`);
        setShowImportModal(false);
        setImportText("");
      } else {
        setImportError(res.error || "Gagal mengimpor data siswa.");
      }
    } catch (err: any) {
      setImportError("Terjadi error saat mengimpor data.");
    } finally {
      setImportLoading(false);
    }
  };

  const processSelectedFile = (file: File) => {
    setImportError("");
    const fileName = file.name.toLowerCase();
    
    if (fileName.endsWith(".csv") || fileName.endsWith(".txt") || fileName.endsWith(".tsv")) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target && typeof event.target.result === "string") {
          setImportText(event.target.result);
          triggerToast(`Berhasil membaca berkas teks/CSV: "${file.name}"`);
        }
      };
      reader.onerror = () => {
        setImportError("Gagal membaca berkas CSV/Teks.");
      };
      reader.readAsText(file);
    } else if (fileName.endsWith(".xlsx") || fileName.endsWith(".xls")) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          if (event.target && event.target.result) {
            const data = new Uint8Array(event.target.result as ArrayBuffer);
            const workbook = XLSX.read(data, { type: "array" });
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            
            // Konversi sheet Excel ke bentuk array of arrays
            const jsonData = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
            
            const parsedLines: string[] = [];
            jsonData.forEach((row: any) => {
              if (!row || row.length === 0) return;
              
              let nisCandidate = "";
              let nameCandidate = "";
              
              // Telusuri sel untuk mendeteksi NIS (angka bulat panjang 5-14) dan Nama (non-angka)
              for (let i = 0; i < row.length; i++) {
                const val = String(row[i] || "").trim();
                if (!val) continue;
                
                if (!nisCandidate && /^\d{5,14}$/.test(val)) {
                  nisCandidate = val;
                } else if (!nameCandidate && val.length > 1 && isNaN(Number(val)) && !/^\d+$/.test(val)) {
                  const lowerVal = val.toLowerCase();
                  // Singkirkan header tabel yang tidak relevan
                  if (
                    lowerVal !== "nama" && 
                    lowerVal !== "nis" && 
                    lowerVal !== "name" && 
                    lowerVal !== "id" && 
                    lowerVal !== "kelas" && 
                    lowerVal !== "no" &&
                    lowerVal !== "nomor" &&
                    lowerVal !== "nama lengkap" &&
                    lowerVal !== "nama_lengkap"
                  ) {
                    nameCandidate = val;
                  }
                }
              }
              
              // Jika tidak lolos regex utama tetapi kolom baris minimum ada 2, ambil sebagai NIS & Nama
              if (!nisCandidate && !nameCandidate && row.length >= 2) {
                const col1 = String(row[0] || "").trim();
                const col2 = String(row[1] || "").trim();
                if (col1 && col2 && !col1.toLowerCase().includes("nis") && !col2.toLowerCase().includes("nama") && col1.toLowerCase() !== "no") {
                  nisCandidate = col1;
                  nameCandidate = col2;
                }
              }
              
              if (nisCandidate && nameCandidate) {
                parsedLines.push(`${nisCandidate}\t${nameCandidate}`);
              }
            });
            
            if (parsedLines.length > 0) {
              setImportText(parsedLines.join("\n"));
              triggerToast(`Berhasil membaca ${parsedLines.length} siswa dari Excel "${file.name}"!`);
            } else {
              // Jika gagal estraksi otomatis, gabung apa adanya dengan pemisah tab
              const rawTSV = jsonData.map(colList => colList.join("\t")).join("\n");
              setImportText(rawTSV);
              triggerToast(`Berkas Excel dimuat. Silakan periksa preview hasil pembacaan.`);
            }
          }
        } catch (err: any) {
          console.error(err);
          setImportError("Gagal memproses berkas Excel. Pastikan berkas Anda tidak diproteksi password.");
        }
      };
      reader.onerror = () => {
        setImportError("Gagal membaca berkas Excel.");
      };
      reader.readAsArrayBuffer(file);
    } else {
      setImportError("Sistem mendeteksi ekstensi yang tidak diizinkan. Mohon gunakan berkas .xlsx, .xls, .csv, atau .txt.");
    }
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleManualFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processSelectedFile(e.target.files[0]);
    }
  };

  // Student deletion confirmation state
  const [studentToDelete, setStudentToDelete] = useState<StudentRow | null>(null);

  // Active cell being edited: { studentNis, mapel }
  const [editingCell, setEditingCell] = useState<{ nis: string; mapel: string } | null>(null);
  const [editInputValue, setEditInputValue] = useState("");

  // Direct notifications
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  const triggerToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => {
      setToastMessage("");
    }, 2500);
  };

  // Filter students based on NIS or Name search
  const filteredStudents = students.filter(st => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return st.nama.toLowerCase().includes(q) || st.nis.includes(q);
  });

  // Find max stock limit helper for validation
  const getMapelMaxStock = (m: string) => {
    const limitObj = db.stokLimits.find(sl => sl.level === level && sl.mapel === m);
    return limitObj ? limitObj.stokMaksimal : 250; // default to 250 if unspecified
  };

  // Add new student submit
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddError("");
    
    if (!newNis.trim() || !newNama.trim()) {
      setAddError("NIS dan Nama Harus diisi.");
      return;
    }

    const res = await onAddStudent(newNis.trim(), newNama.trim());
    if (res.success) {
      setNewNis("");
      setNewNama("");
      setShowAddModal(false);
      triggerToast("Siswa baru berhasil didaftarkan.");
    } else {
      setAddError(res.error || "Gagal mendaftarkan siswa.");
    }
  };

  // Trigger delete Student
  const handleDeleteConfirm = async () => {
    if (!studentToDelete) return;
    const ok = await onDeleteStudent(studentToDelete.nis);
    if (ok) {
      triggerToast(`Siswa "${studentToDelete.nama}" berhasil dihapus.`);
      setStudentToDelete(null);
    } else {
      triggerToast("Gagal menghapus siswa.", "error");
    }
  };

  // Enter Inline cell editing mode
  const enterEditMode = (st: StudentRow, mapel: string) => {
    setEditingCell({ nis: st.nis, mapel });
    const cellVal = st[mapel] || ""; // format: "NOMOR|STATUS" (e.g. 200|0)
    const [num] = cellVal.split("|");
    setEditInputValue(num || "");
  };

  // Save Inline cell edit
  const saveCellEdit = async (st: StudentRow, mapel: string) => {
    const inputVal = editInputValue.trim();
    setEditingCell(null);

    // If completely cleared, save as empty ""
    if (inputVal === "") {
      const ok = await onUpdateBookCell(st.nis, mapel, "");
      if (ok) triggerToast("Peminjaman buku dihapus.");
      return;
    }

    const bookNum = parseInt(inputVal, 10);
    const maxStock = getMapelMaxStock(mapel);

    if (isNaN(bookNum) || bookNum <= 0) {
      triggerToast("Nomor buku harus berupa angka bulat positif.", "error");
      return;
    }

    // Validate against Stock Maksimal
    if (bookNum > maxStock) {
      triggerToast(
        `Gagal: Nomor Buku #${bookNum} melebihi batas stok maksimal ${mapel} (${maxStock} eks)!`, 
        "error"
      );
      return;
    }

    // Successfully validated: save as checked-out "bookNum|0" (not returned)
    // Direct specification: "Untuk peminjaman baru, staf bisa mengedit langsung nomor bukunya (ubah angka) dan checkbox otomatis menjadi tidak tercentang."
    const newValue = `${bookNum}|0`;
    const ok = await onUpdateBookCell(st.nis, mapel, newValue);
    if (ok) {
      triggerToast(`Buku ${mapel} #${bookNum} berhasil dipinjamkan.`);
    } else {
      triggerToast("Koneksi gagal saat menyimpan peminjaman.", "error");
    }
  };

  // Handle Checkbox Return Click Actions
  const handleCheckboxToggle = async (st: StudentRow, mapel: string) => {
    const currentVal = st[mapel] || "";
    if (!currentVal) return; // No book borrowed, ignore action

    const [num, status] = currentVal.split("|");
    const nextStatus = status === "1" ? "0" : "1"; // Toggle status code
    const nextValue = `${num}|${nextStatus}`;

    const ok = await onUpdateBookCell(st.nis, mapel, nextValue);
    if (ok) {
      if (nextStatus === "1") {
        triggerToast(`Buku ${mapel} #${num} ditandai SUDAH DIKEMBALIKAN.`);
      } else {
        triggerToast(`Buku ${mapel} #${num} ditandai BELUM DIKEMBALIKAN.`);
      }
    } else {
      triggerToast("Gagal memperbarui status buku.", "error");
    }
  };

  return (
    <div className="space-y-6" id="class-table-workspace">
      {/* Toast Alert */}
      {toastMessage && (
        <div className={`fixed top-4 right-4 z-[9999] px-4 py-3 rounded-full shadow-md border flex items-center gap-2 transform transition-all duration-300 animate-bounce text-xs font-semibold ${
          toastType === 'success' 
            ? 'bg-[#E6FDF0] text-[#15803D] border-green-200' 
            : 'bg-rose-50 text-rose-700 border-rose-200'
        }`} id="floating-toast-alert">
          <CheckCircle className="w-4.5 h-4.5 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Controller Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-full bg-white hover:bg-[#F5F7FA] border border-[#E2E8F0] flex items-center justify-center text-[#2D3748] transition-colors cursor-pointer"
            id="back-to-classes-button"
            title="Kembali ke Daftar Rombel"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-2xl font-bold text-[#2D3748] flex items-center gap-2">
              Kelas {className}
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Fase Kurikulum {level === "10" ? "E (Kelas 10)" : `F (Kelas ${level})`} • SMAN 3 Bombana
            </p>
          </div>
        </div>

        {/* Action Panel */}
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          {/* Search box with button */}
          <div className="flex items-center gap-1.5 flex-1 md:flex-initial">
            <div className="relative w-full md:w-52">
              <input
                type="text"
                placeholder="Cari nama / NIS siswa..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#F5F7FA] border border-[#E2E8F0] rounded-full pl-9 pr-3 py-2 text-xs text-[#2D3748] focus:outline-none focus:ring-1 focus:ring-[#87CEEB]"
              />
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
            </div>
            <button 
              onClick={() => {
                triggerToast(
                  searchQuery.trim() 
                    ? `Menyaring ${filteredStudents.length} siswa dengan kata kunci "${searchQuery}"`
                    : "Masukkan nama atau NIS untuk mulai memfilter"
                );
              }}
              className="px-3.5 py-2 bg-[#87CEEB]/20 text-[#4682B4] hover:bg-[#87CEEB]/30 rounded-full text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shrink-0 border border-[#87CEEB]/30"
            >
              Cari
            </button>
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 border border-[#87CEEB] text-[#4682B4] hover:bg-[#87CEEB]/10 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            id="add-student-trigger-button"
          >
            <UserPlus className="w-4 h-4" /> Daftar Siswa
          </button>

          <button
            onClick={() => setShowImportModal(true)}
            className="px-4 py-2 border border-[#87CEEB]/60 bg-[#87CEEB]/5 text-[#4682B4] hover:bg-[#87CEEB]/15 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            id="import-student-trigger-button"
            title="Import Banyak Data Siswa"
          >
            <Upload className="w-4 h-4" /> Import Data Siswa
          </button>

          <button
            onClick={() => triggerToast("Sinkronisasi instan ke database berjalan aman.")}
            className="px-5 py-2 bg-[#4682B4] hover:bg-opacity-95 text-white rounded-full text-xs font-semibold shadow-sm cursor-pointer shrink-0 animate-fade-in"
            title="Periksa penyimpanan"
          >
            Simpan Semua
          </button>
        </div>
      </div>

      {/* Quick Visual Legends Guide */}
      <div className="p-3 bg-white border border-[#E2E8F0] rounded-2xl flex flex-wrap gap-4 items-center justify-between text-xs text-gray-500 shadow-sm" id="table-legend">
        <div className="flex gap-4 items-center flex-wrap">
          <span className="font-semibold text-[#2D3748] flex items-center gap-1">Keterangan Sel:</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-[#E6FDF0] border border-green-200 rounded-md inline-block"></span> ☑ Sudah Kembali</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-[#FAA0A0]/45 border border-[#FAA0A0]/60 rounded-md inline-block"></span> ☐ Sedang Dipinjam</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-[#F5F7FA] border border-[#E2E8F0] rounded-md inline-block"></span> - Belum Pinjam</span>
        </div>
        <div className="text-[11px] text-[#4682B4] leading-relaxed font-mono">
          *Klik ganda atau klik nomor buku untuk mengedit langsung!
        </div>
      </div>

      {/* Massive Spreadsheet Table Horizontal scrollable */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden relative" id="sheet-table-frame">
        <div className="overflow-x-auto overflow-y-auto max-h-[560px] table-container">
          <table className="w-full text-left border-collapse min-w-max">
            <thead>
              <tr className="bg-[#F5F7FA] text-xs font-semibold text-gray-500 border-b border-[#E2E8F0] sticky top-0 z-30">
                <th className="px-3 py-3.5 border-r border-[#E2E8F0] sticky left-0 bg-[#F5F7FA] shadow-[2px_0_5px_rgba(0,0,0,0.03)] w-14 text-center">No.</th>
                <th className="px-4 py-3.5 border-r border-[#E2E8F0] sticky left-14 bg-[#F5F7FA] shadow-[2px_0_5px_rgba(0,0,0,0.03)] w-28">NIS</th>
                <th className="px-5 py-3.5 border-r border-[#E2E8F0] sticky left-[168px] bg-[#F5F7FA] shadow-[2px_0_5px_rgba(0,0,0,0.03)] w-56">Nama Lengkap Siswa</th>
                
                {/* Dynamically render subject names */}
                {mapels.map(m => {
                  const maxStokVal = getMapelMaxStock(m);
                  return (
                    <th key={m} className="px-4 py-3 border-r border-[#E2E8F0] min-w-[110px] text-center bg-[#F5F7FA]">
                      <div className="flex flex-col items-center">
                        <span className="truncate max-w-[90px]" title={m}>{m}</span>
                        <span className="text-[9px] text-gray-400 font-mono mt-0.5">Stok: 1-{maxStokVal}</span>
                      </div>
                    </th>
                  );
                })}
                
                <th className="px-4 py-3 text-center sticky right-0 bg-[#F5F7FA] shadow-[-2px_0_5px_rgba(0,0,0,0.03)] w-16">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-sm text-[#2D3748]">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={mapels.length + 4} className="text-center py-20 text-gray-400 text-xs">
                    Tidak ada data siswa ditemukan untuk kelas {className}.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st, index) => {
                  let totalPinjamSiswa = 0;
                  mapels.forEach(m => {
                    const val = st[m] || "";
                    if (val) {
                      const [, status] = val.split("|");
                      if (status === "0") totalPinjamSiswa++;
                    }
                  });

                  return (
                    <tr key={st.nis} className="hover:bg-[#F5F7FA]/40 transition-colors duration-100">
                      {/* Nomor Column */}
                      <td className="px-3 py-3.5 border-r border-[#E2E8F0] font-mono text-xs font-bold text-center sticky left-0 bg-white group-hover:bg-[#F5F7FA] z-20 shadow-[2px_0_5px_rgba(0,0,0,0.01)] w-14">
                        {index + 1}
                      </td>

                      {/* NIS Fixed cell */}
                      <td className="px-4 py-3.5 border-r border-[#E2E8F0] font-mono text-xs font-semibold sticky left-14 bg-white group-hover:bg-[#F5F7FA] z-20 shadow-[2px_0_5px_rgba(0,0,0,0.01)] w-28">
                        {st.nis}
                      </td>

                      {/* Name Student Fixed cell */}
                      <td className="px-5 py-3.5 border-r border-[#E2E8F0] font-semibold text-xs text-[#2D3748] sticky left-[168px] bg-white group-hover:bg-[#F5F7FA] z-20 shadow-[2px_0_5px_rgba(0,0,0,0.01)] truncate max-w-[220px]" title={st.nama}>
                        <div className="flex flex-col">
                          <span>{st.nama}</span>
                          <span className="text-[9px] text-[#4682B4] font-normal">Meminjam: {totalPinjamSiswa} buku</span>
                        </div>
                      </td>

                      {/* Mapels Cells */}
                      {mapels.map(mapel => {
                        const cellVal = st[mapel] || ""; // format: "NOMOR|STATUS" (e.g. 200|0)
                        const isEditing = editingCell?.nis === st.nis && editingCell?.mapel === mapel;
                        
                        let bookNum = "";
                        let isReturned = false;

                        if (cellVal) {
                          const [num, stat] = cellVal.split("|");
                          bookNum = num;
                          isReturned = stat === "1";
                        }

                        // Colors corresponding directly to our requested palette
                        let cellBg = "bg-white hover:bg-slate-50/80";
                        if (cellVal) {
                          cellBg = isReturned 
                            ? "bg-[#E6FDF0]/70 text-[#15803D] hover:bg-[#E6FDF0]"  // green pastel returned
                            : "bg-[#FAA0A0]/40 text-[#991B1B] hover:bg-[#FAA0A0]/50"; // Clean Minimalism FAA0A0 dipinjam
                        }

                        return (
                          <td 
                            key={mapel} 
                            onClick={(e) => {
                              // If they clicked on the book number area itself (not the checkbox element) and not editing, trigger edit mode
                              if (e.target instanceof HTMLInputElement) return;
                              if (!isEditing) enterEditMode(st, mapel);
                            }}
                            className={`px-2 py-2 text-center border-r border-[#E2E8F0] font-medium text-xs relative cursor-pointer group/cell select-none transition-colors duration-150 ${cellBg}`}
                          >
                            {isEditing ? (
                              <input
                                type="number"
                                autoFocus
                                value={editInputValue}
                                onChange={(e) => setEditInputValue(e.target.value)}
                                onBlur={() => saveCellEdit(st, mapel)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveCellEdit(st, mapel);
                                  if (e.key === 'Escape') setEditingCell(null);
                                }}
                                className="w-16 px-1 py-1 text-center font-bold text-xs bg-white text-[#2D3748] border-2 border-[#87CEEB] rounded outline-none focus:ring-0"
                              />
                            ) : (
                              <div className="flex items-center justify-center gap-1.5 h-8">
                                {/* Book Copy Number Label */}
                                {bookNum ? (
                                  <span className="font-bold underline decoration-sky-200 hover:decoration-sky-700 transition-colors pointer-events-none">
                                    {bookNum}
                                  </span>
                                ) : (
                                  <span className="text-slate-300 text-[10px] font-normal group-hover/cell:opacity-100 opacity-60">
                                    -
                                  </span>
                                )}

                                {/* Return checkbox toggler */}
                                {bookNum && (
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation(); // prevent edit mode click event triggers
                                      handleCheckboxToggle(st, mapel);
                                    }}
                                    className={`w-5 h-5 rounded flex items-center justify-center font-bold text-xs border transition-all cursor-pointer ${
                                      isReturned 
                                        ? 'bg-emerald-600 border-emerald-600 text-white' 
                                        : 'bg-white border-slate-300 hover:border-[#87CEEB] text-transparent'
                                    }`}
                                    title={isReturned ? "Sudah dikembalikan (Klik untuk ganti dipinjam)" : "Masih dipinjam (Klik untuk tandai kembali)"}
                                  >
                                    ✓
                                  </button>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}

                      {/* Trash action button */}
                      <td className="px-4 py-3.5 text-center bg-white sticky right-0 shadow-[-2px_0_5px_rgba(0,0,0,0.03)] z-20">
                        <button
                          onClick={() => setStudentToDelete(st)}
                          className="w-7 h-7 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded-full flex items-center justify-center transition-colors cursor-pointer mx-auto"
                          title="Hapus Siswa ini"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal dialog: Tambah Siswa Baru */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-[9990] p-4 animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-2xl p-6 w-full max-w-md space-y-4 relative">
            <button
              onClick={() => { setShowAddModal(false); setAddError(""); }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="font-display font-bold text-lg text-slate-800">Daftarkan Siswa Baru</h3>
              <p className="text-xs text-slate-400 mt-0.5">Siswa akan dimasukkan langsung ke lembar data kelas {className}.</p>
            </div>

            {addError && (
              <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-600 text-xs font-semibold leading-relaxed">
                {addError}
              </div>
            )}

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500" htmlFor="nis-input">
                  Nomor Induk Siswa (NIS)
                </label>
                <input
                  id="nis-input"
                  type="text"
                  placeholder="Ketik NIS unik (Cth: 1024095)"
                  value={newNis}
                  onChange={(e) => setNewNis(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:bg-white focus:ring-1 focus:ring-sky-300 focus:border-sky-300 text-slate-800 font-medium"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500" htmlFor="nama-input">
                  Nama Lengkap Siswa
                </label>
                <input
                  id="nama-input"
                  type="text"
                  placeholder="cth: Ani Safitri"
                  value={newNama}
                  onChange={(e) => setNewNama(e.target.value)}
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:bg-white focus:ring-1 focus:ring-sky-300 focus:border-sky-300 text-slate-800 font-semibold"
                />
              </div>

              <div className="flex gap-2.5 pt-3">
                <button
                  type="button"
                  onClick={() => { setShowAddModal(false); setAddError(""); }}
                  className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-[#4682B4] text-white hover:bg-[#36648B] rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1"
                >
                  Daftarkan Siswa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Dialog: Import Data Siswa Massal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-[9990] p-4 animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-100 shadow-2xl p-6 w-full max-w-lg space-y-4 relative">
            <button
              onClick={() => { setShowImportModal(false); setImportText(""); setImportError(""); }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="font-display font-bold text-lg text-slate-800">Import Data Siswa (NIS & Nama Saja)</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Salin 2 kolom yaitu <strong>NIS</strong> dan <strong>Nama</strong> saja dari file Excel atau Google Sheets Anda, lalu tempelkan di bawah ini.
              </p>
            </div>

            {importError && (
              <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-rose-600 text-xs font-semibold leading-relaxed">
                {importError}
              </div>
            )}

            <form onSubmit={handleImportSubmit} className="space-y-4">
              {/* Excel Direct Uploader Area */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Metode 1: Unggah / Seret Berkas Excel (.xlsx, .xls, .csv):
                </label>
                <div 
                  onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleFileDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-5 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-2 group ${
                    dragActive 
                      ? 'border-[#4682B4] bg-[#87CEEB]/10' 
                      : 'border-slate-200 hover:border-[#87CEEB] hover:bg-slate-50'
                  }`}
                >
                  <input 
                    type="file" 
                    ref={fileInputRef}
                    onChange={handleManualFileChange}
                    accept=".xlsx,.xls,.csv,.txt"
                    className="hidden"
                  />
                  <div className="w-10 h-10 rounded-full bg-sky-100 text-[#4682B4] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      Seret & lepas berkas Excel / CSV di sini
                    </p>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      Sistem otomatis mendeteksi kolom NIS & Nama Siswa dari Sheet pertama
                    </p>
                  </div>
                  <button
                    type="button"
                    className="mt-1 px-3.5 py-1.5 bg-white border border-[#87CEEB] hover:bg-sky-50 text-[#4682B4] text-[10px] font-bold rounded-lg cursor-pointer transition-all"
                  >
                    Pilih Berkas Komputer
                  </button>
                </div>
              </div>

              {/* Text Area for copy/paste */}
              <div className="space-y-1">
                <div className="flex justify-between items-center mb-1 pt-1">
                  <label className="text-xs font-bold text-slate-700">
                    Metode 2: Tempel Data baris atau Edit Preview Data:
                  </label>
                  <span className="text-[10px] text-gray-400 font-mono">1 Siswa per Baris</span>
                </div>

                <div className="border border-slate-200 rounded-2xl p-1 bg-white">
                  <textarea
                    rows={6}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder={`Format salin dari Excel (NIS & Nama):\n1024091\tAhmad Yani\n1024092\tAni Safitri\n\nAtau dipisahkan koma:\n1024091, Ahmad Yani\n1024092, Ani Safitri`}
                    required
                    className="w-full bg-[#F5F7FA] border-0 rounded-xl p-3 text-xs outline-none focus:bg-white text-slate-800 font-mono min-h-[110px]"
                  />
                </div>
              </div>

              {importText.trim() && (
                <div className="p-3 bg-[#F5F7FA] rounded-2xl border border-[#E2E8F0] space-y-2">
                  <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">Preview Pembacaan Data:</span>
                  <div className="max-h-24 overflow-y-auto divide-y divide-[#E2E8F0] text-[11px]">
                    {parseStudentsData(importText).length === 0 ? (
                      <span className="text-rose-500 italic block py-1">Format tidak dikenali. Pastikan ada NIS (angka) diikuti nama siswa.</span>
                    ) : (
                      parseStudentsData(importText).map((st, i) => (
                        <div key={i} className="py-1 flex justify-between font-mono">
                          <span className="text-[#4682B4] font-semibold">NIS: {st.nis}</span>
                          <span className="text-[#2D3748] font-bold">{st.nama}</span>
                        </div>
                      ))
                    )}
                  </div>
                  <span className="text-[10px] text-emerald-600 font-semibold block bg-emerald-50 px-2 py-0.5 rounded-md w-fit">
                    Terbaca: {parseStudentsData(importText).length} Siswa siap di-import
                  </span>
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowImportModal(false); setImportText(""); setImportError(""); }}
                  className="flex-1 py-2.5 border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={importLoading || parseStudentsData(importText).length === 0}
                  className="flex-1 py-2.5 bg-[#4682B4] text-white hover:bg-[#36648B] rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed"
                >
                  {importLoading ? "Mengimpor..." : "Mulai Import Siswa"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Dialog: Konfirmasi Hapus Data Siswa */}
      {studentToDelete && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-[9990] p-4">
          <div className="bg-white rounded-3xl border border-rose-100 shadow-2xl p-6 w-full max-w-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500 shrink-0">
                <AlertTriangle className="w-6 h-6 animate-pulse" />
              </div>
              <div>
                <h3 className="font-display font-bold text-slate-850">Konfirmasi Hapus Data</h3>
                <p className="text-xs text-slate-400">Tindakan ini permanen</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Apakah Anda yakin ingin menghapus data siswa <strong className="text-slate-800">{studentToDelete.nama}</strong> (NIS: {studentToDelete.nis}) beserta seluruh catatan peminjaman bukunya untuk rombel {className}?
            </p>

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setStudentToDelete(null)}
                className="flex-1 py-2 bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100 rounded-xl text-xs font-medium cursor-pointer"
              >
                Kembali
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="flex-1 py-2 bg-rose-600 text-white hover:bg-rose-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
