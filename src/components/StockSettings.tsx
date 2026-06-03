/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import { 
  Settings, 
  BookOpen, 
  Search, 
  Check, 
  RefreshCw,
  AlertCircle,
  HelpCircle,
  Filter,
  CheckCircle,
  XCircle,
  FileSpreadsheet
} from "lucide-react";
import { 
  type AppDatabase, 
  type StockLimit, 
  MAPEL_KELAS_10, 
  MAPEL_KELAS_11_12,
  getLevelByClassName,
  getMapelByClassName
} from "../types";

interface StockSettingsProps {
  db: AppDatabase;
  onUpdateStock: (level: '10' | '11' | '12', mapel: string, limit: number) => Promise<boolean>;
  onRefreshAll: () => void;
}

export default function StockSettings({ db, onUpdateStock, onRefreshAll }: StockSettingsProps) {
  // Navigation: "stok" or "katalog"
  const [subTab, setSubTab] = useState<'stok' | 'katalog'>('stok');

  // Level selection for stock configuration
  const [selectedLevel, setSelectedLevel] = useState<'10' | '11' | '12'>('10');

  // Local state for stock form
  const [editingLimit, setEditingLimit] = useState<{ [key: string]: string }>({});
  const [saveStatus, setSaveStatus] = useState<{ [key: string]: 'idle' | 'saving' | 'success' | 'fail' }>({});

  // Filters for book catalog
  const [filterClass, setFilterClass] = useState<string>("Semua");
  const [filterMapel, setFilterMapel] = useState<string>("Semua");
  const [searchBookNum, setSearchBookNum] = useState<string>("");

  // Get subjects based on selected level
  const mapelList = selectedLevel === '10' ? MAPEL_KELAS_10 : MAPEL_KELAS_11_12;

  // Retrieve stock limit or return default 250
  const getStockLimitValue = (mapel: string) => {
    const lim = db.stokLimits.find(s => s.level === selectedLevel && s.mapel === mapel);
    return lim ? lim.stokMaksimal : 250;
  };

  // Handle single stock input change
  const handleLimitChange = (mapel: string, val: string) => {
    setEditingLimit(prev => ({ ...prev, [`${selectedLevel}_${mapel}`]: val }));
  };

  // Save stock limit
  const handleSaveStock = async (mapel: string) => {
    const key = `${selectedLevel}_${mapel}`;
    const valueStr = editingLimit[key] !== undefined ? editingLimit[key] : String(getStockLimitValue(mapel));
    const value = parseInt(valueStr, 10);

    if (isNaN(value) || value <= 0) {
      setSaveStatus(prev => ({ ...prev, [key]: 'fail' }));
      alert("Masukkan jumlah stok berupa angka positif valid.");
      return;
    }

    setSaveStatus(prev => ({ ...prev, [key]: 'saving' }));
    const ok = await onUpdateStock(selectedLevel, mapel, value);
    if (ok) {
      setSaveStatus(prev => ({ ...prev, [key]: 'success' }));
      setTimeout(() => {
        setSaveStatus(prev => ({ ...prev, [key]: 'idle' }));
      }, 2000);
    } else {
      setSaveStatus(prev => ({ ...prev, [key]: 'fail' }));
    }
  };

  // Generate catalog of copies currently checked out (Dipinjam) and available (Tersedia)
  const catalogData = useMemo(() => {
    const items: Array<{
      className: string;
      mapel: string;
      bookNum: number;
      status: 'Dipinjam' | 'Tersedia';
      borrowerName?: string;
      borrowerNis?: string;
    }> = [];

    // Step 1: Scan all students in all classes to see what book numbers are checked out
    const checkedOutMap: { [key: string]: { nama: string; nis: string } } = {};
    // Key format: "CLASS_MAPEL_BOOKNUM"
    
    db.classes.forEach(cls => {
      const students = db.classData[cls] || [];
      students.forEach(st => {
        const mapels = cls.startsWith("E") ? MAPEL_KELAS_10 : MAPEL_KELAS_11_12;
        mapels.forEach(m => {
          const val = st[m]; // e.g. "120|0" (borrowed) or "120|1" (returned) or ""
          if (val) {
            const [numStr, statusStr] = val.split("|");
            const num = parseInt(numStr, 10);
            if (!isNaN(num)) {
              if (statusStr === "0") {
                // Borrowed/not returned yet
                const key = `${cls}_${m}_${num}`;
                checkedOutMap[key] = { nama: st.nama, nis: st.nis };
              }
            }
          }
        });
      });
    });

    // Step 2: For selected classes and subjects, generate their complete list of keys based on max stock limits
    const activeClasses = filterClass === "Semua" ? db.classes : [filterClass];
    
    activeClasses.forEach(cls => {
      const level = getLevelByClassName(cls);
      const subjects = filterMapel === "Semua" 
        ? (cls.startsWith("E") ? MAPEL_KELAS_10 : MAPEL_KELAS_11_12)
        : [filterMapel];

      subjects.forEach(m => {
        // Find max stock for this mapel & level
        const limitObj = db.stokLimits.find(sl => sl.level === level && sl.mapel === m);
        const maxStock = limitObj ? limitObj.stokMaksimal : 200; // default to 200 for view if undefined

        for (let num = 1; num <= maxStock; num++) {
          const key = `${cls}_${m}_${num}`;
          const checked = checkedOutMap[key];

          const meetsSearch = searchBookNum === "" || String(num) === searchBookNum;

          if (meetsSearch) {
            items.push({
              className: cls,
              mapel: m,
              bookNum: num,
              status: checked ? 'Dipinjam' : 'Tersedia',
              borrowerName: checked?.nama,
              borrowerNis: checked?.nis
            });
          }
        }
      });
    });

    return items;
  }, [db, filterClass, filterMapel, searchBookNum]);

  // Paginate list or limit size for rendering speed (renders up to 250 items to fit performance)
  const truncatedCatalog = useMemo(() => {
    return catalogData.slice(0, 300);
  }, [catalogData]);

  return (
    <div className="space-y-6" id="stock_manager_container">
      {/* Title Hub */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#2D3748] flex items-center gap-2">
            <Settings className="w-6 h-6 text-[#4682B4]" />
            Manajemen Inventaris Buku
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            Visualisasikan sirkulasi buku sekolah, atur jumlah stok buku, dan lacak kepemilikan nomor buku individual.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex bg-[#F5F7FA] p-1.5 rounded-full border border-[#E2E8F0] shrink-0">
          <button
            onClick={() => setSubTab('stok')}
            className={`px-4 py-2 text-xs font-semibold rounded-full cursor-pointer transition-all duration-200 ${
              subTab === 'stok' 
                ? 'bg-white text-[#2D3748] shadow-sm' 
                : 'text-gray-600 hover:text-[#2D3748] hover:bg-white/50'
            }`}
          >
            Atur Batas Stok
          </button>
          <button
            onClick={() => setSubTab('katalog')}
            className={`px-4 py-2 text-xs font-semibold rounded-full cursor-pointer transition-all duration-200 ${
              subTab === 'katalog' 
                ? 'bg-white text-[#2D3748] shadow-sm' 
                : 'text-gray-600 hover:text-[#2D3748] hover:bg-white/50'
            }`}
          >
            Daftar Buku (Katalog)
          </button>
        </div>
      </div>

      {subTab === 'stok' ? (
        <div className="space-y-6" id="stock-limits-sub-panel">
          {/* Stock view selector */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-4">Pilih Tingkatan Kelas / Fase Kurikulum</h3>
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => { setSelectedLevel('10'); setEditingLimit({}); }}
                className={`flex-1 min-w-[120px] px-4 py-3 rounded-2xl border text-center font-semibold transition-all duration-200 cursor-pointer ${
                  selectedLevel === '10'
                    ? 'border-[#87CEEB] bg-[#87CEEB]/10 text-[#4682B4] shadow-xs'
                    : 'border-[#E2E8F0] bg-[#F5F7FA] text-gray-600 hover:bg-[#F5F7FA]/75'
                }`}
              >
                Kelas 10 (Fase E)
                <span className="block text-[11px] text-gray-500 font-normal mt-0.5">16 Mata Pelajaran</span>
              </button>

              <button
                onClick={() => { setSelectedLevel('11'); setEditingLimit({}); }}
                className={`flex-1 min-w-[120px] px-4 py-3 rounded-2xl border text-center font-semibold transition-all duration-200 cursor-pointer ${
                  selectedLevel === '11'
                    ? 'border-[#87CEEB] bg-[#87CEEB]/10 text-[#4682B4] shadow-xs'
                    : 'border-[#E2E8F0] bg-[#F5F7FA] text-gray-600 hover:bg-[#F5F7FA]/75'
                }`}
              >
                Kelas 11 (Fase F)
                <span className="block text-[11px] text-gray-500 font-normal mt-0.5">18 Mata Pelajaran</span>
              </button>

              <button
                onClick={() => { setSelectedLevel('12'); setEditingLimit({}); }}
                className={`flex-1 min-w-[120px] px-4 py-3 rounded-2xl border text-center font-semibold transition-all duration-200 cursor-pointer ${
                  selectedLevel === '12'
                    ? 'border-[#87CEEB] bg-[#87CEEB]/10 text-[#4682B4] shadow-xs'
                    : 'border-[#E2E8F0] bg-[#F5F7FA] text-gray-600 hover:bg-[#F5F7FA]/75'
                }`}
              >
                Kelas 12 (Fase F)
                <span className="block text-[11px] text-gray-500 font-normal mt-0.5">Koleksi Terpisah</span>
              </button>
            </div>
          </div>

          {/* List of subjects and stock inputs */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4.5 border-b border-[#E2E8F0] bg-[#F5F7FA]/40 flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-[#2D3748]">Mata Pelajaran & Stok Maksimal</h3>
                <p className="text-xs text-gray-500">Atur batas atas nomor seri buku yang diizinkan saat meminjam</p>
              </div>
              <span className="bg-[#87CEEB]/20 text-[#4682B4] text-[10px] font-bold px-2.5 py-1 rounded-full uppercase">
                Fase {selectedLevel === '10' ? 'E' : 'F'} (Kelas {selectedLevel})
              </span>
            </div>

            <div className="divide-y divide-[#E2E8F0] overflow-y-auto max-h-[500px]" id="subject-stock-editor">
              {mapelList.map(mapel => {
                const key = `${selectedLevel}_${mapel}`;
                const originalVal = getStockLimitValue(mapel);
                const currentEditVal = editingLimit[key] !== undefined ? editingLimit[key] : String(originalVal);
                const status = saveStatus[key] || 'idle';

                return (
                  <div key={mapel} className="px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-[#F5F7FA]/30 transition-colors duration-150">
                    <div className="flex gap-3 items-center">
                      <div className="w-8 h-8 rounded-xl bg-[#87CEEB]/15 flex items-center justify-center text-[#4682B4] shrink-0 font-bold text-xs">
                        {mapel.substring(0, 2)}
                      </div>
                      <div>
                        <h4 className="font-semibold text-[#2D3748] text-sm">{mapel}</h4>
                        <p className="text-xs text-gray-500 font-mono">Buku terdaftar: 1 s/d {originalVal}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto mt-2 sm:mt-0">
                      <label className="text-xs text-gray-500 whitespace-nowrap">Stok Maks:</label>
                      <input
                        type="number"
                        min="1"
                        max="1000"
                        value={currentEditVal}
                        onChange={(e) => handleLimitChange(mapel, e.target.value)}
                        className="w-24 px-2.5 py-1.5 border border-[#E2E8F0] rounded-xl text-sm text-center focus:ring-1 focus:ring-sky-350 outline-none text-[#2D3748] font-semibold bg-[#F5F7FA]"
                      />
                      
                      <button
                        onClick={() => handleSaveStock(mapel)}
                        disabled={status === 'saving'}
                        className={`text-xs font-semibold px-4 py-1.5 rounded-full border transition-all duration-150 cursor-pointer ${
                          status === 'success'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : status === 'fail'
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-[#4682B4] border-[#4682B4] hover:bg-opacity-95 text-white shadow-sm'
                        }`}
                      >
                        {status === 'saving' ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : status === 'success' ? (
                          <span className="flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Tersimpan</span>
                        ) : status === 'fail' ? (
                          "Gagal!"
                        ) : (
                          "Simpan"
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6" id="book-catalog-sub-panel">
          {/* Catalog Filter Bar */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4" id="catalog-controls">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1.5">Filter Kelas</label>
              <div className="relative">
                <select
                  value={filterClass}
                  onChange={(e) => {
                    setFilterClass(e.target.value);
                    setFilterMapel("Semua"); // reset subject filter
                  }}
                  className="w-full bg-[#F5F7FA] border border-[#E2E8F0] rounded-full px-3 py-2 text-sm text-[#2D3748] outline-none focus:ring-1 focus:ring-sky-300 cursor-pointer font-medium"
                >
                  <option value="Semua">Semua Kelas</option>
                  {db.classes.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1.5">Filter Mata Pelajaran</label>
              <select
                value={filterMapel}
                onChange={(e) => setFilterMapel(e.target.value)}
                className="w-full bg-[#F5F7FA] border border-[#E2E8F0] rounded-full px-3 py-2 text-sm text-[#2D3748] outline-none focus:ring-1 focus:ring-sky-300 cursor-pointer font-medium"
              >
                <option value="Semua">Semua Mata Pelajaran</option>
                {filterClass !== "Semua" ? (
                  getMapelByClassName(filterClass).map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))
                ) : (
                  // Default compile unique list of all Mapels
                  Array.from(new Set([...MAPEL_KELAS_10, ...MAPEL_KELAS_11_12])).sort().map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1.5">Cari Nomor Buku Paket</label>
              <div className="relative">
                <input
                  type="number"
                  placeholder="Ketik No. (Contoh: 35)"
                  value={searchBookNum}
                  onChange={(e) => setSearchBookNum(e.target.value)}
                  className="w-full bg-[#F5F7FA] border border-[#E2E8F0] rounded-full pl-9 pr-3 py-2 text-sm text-[#2D3748] outline-none focus:ring-1 focus:ring-[#87CEEB]"
                />
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>

            <div className="flex items-end">
              <button
                onClick={() => {
                  setFilterClass("Semua");
                  setFilterMapel("Semua");
                  setSearchBookNum("");
                }}
                className="w-full py-2.5 border border-[#E2E8F0] text-gray-600 hover:bg-[#F5F7FA] text-xs font-semibold rounded-full transition-all duration-150 cursor-pointer"
              >
                Reset Filter
              </button>
            </div>
          </div>

          {/* Catalog Listing Table */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4.5 border-b border-[#E2E8F0] flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-[#2D3748]">
                  Daftar Fisik Buku & Validasi Kepemilikan <span className="text-xs text-[#4682B4] font-bold">({catalogData.length} item)</span>
                </h3>
                <p className="text-xs text-gray-500">Total salinan nomor seri buku paket sekolah berdasarkan stok maksimal di perpustakaan SMAN 3 Bombana</p>
              </div>
            </div>

            {truncatedCatalog.length === 0 ? (
              <div className="text-center py-12">
                <AlertCircle className="w-10 h-10 text-slate-300 mx-auto" />
                <h3 className="text-[#2D3748] font-bold mt-3">Tidak Ada Koleksi Buku Sesuai Filter</h3>
                <p className="text-xs text-slate-400 mt-1">Periksa kembali pilihan filter atau kurangi pencarian Anda.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F5F7FA] text-xs font-semibold text-gray-500 border-b border-[#E2E8F0]">
                      <th className="px-6 py-3.5">Kelas</th>
                      <th className="px-6 py-3.5">Mata Pelajaran</th>
                      <th className="px-6 py-3.5">Nomor Buku</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5">Status Peminjam</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-sm text-[#2D3748]">
                    {truncatedCatalog.map((item, idx) => (
                      <tr key={`${item.className}_${item.mapel}_${item.bookNum}_${idx}`} className="hover:bg-[#F5F7FA]/45 transition-colors duration-150">
                        <td className="px-6 py-3.5"><span className="font-bold text-[#4682B4]">{item.className}</span></td>
                        <td className="px-6 py-3.5 font-semibold text-slate-700">{item.mapel}</td>
                        <td className="px-6 py-3.5 font-mono text-xs font-semibold">Buku #{item.bookNum}</td>
                        <td className="px-6 py-3.5">
                          {item.status === 'Tersedia' ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#E6FDF0] text-[#15803D] text-[11px] font-semibold rounded-full border border-green-100">
                              <CheckCircle className="w-3 h-3" /> Tersedia
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-[#FAA0A0]/40 text-[#991B1B] text-[11px] font-semibold rounded-full border border-rose-200">
                              <XCircle className="w-3 h-3" /> Dipinjam
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3.5 text-xs text-gray-500">
                          {item.borrowerName ? (
                            <div className="flex flex-col">
                              <span className="font-semibold text-slate-700">{item.borrowerName}</span>
                              <span className="text-[10px] text-gray-400 font-mono">NIS: {item.borrowerNis}</span>
                            </div>
                          ) : (
                            <span className="text-gray-400 font-mono">Siap Dipinjamkan di Fase Ini</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {catalogData.length > 300 && (
              <div className="p-4 text-center bg-[#F5F7FA] text-xs text-gray-500 border-t border-[#E2E8F0]">
                Menampilkan 300 dari total {catalogData.length} koleksi buku untuk performa terbaik. Gunakan kotak filter untuk mencari buku yang spesifik.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
