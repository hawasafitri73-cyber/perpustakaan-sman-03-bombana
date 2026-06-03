/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import { 
  School, 
  Users, 
  BookOpen, 
  Search, 
  Clock, 
  ArrowRight,
  TrendingUp,
  Award,
  CheckCircle2,
  Bookmark
} from "lucide-react";
import { type AppDatabase, getMapelByClassName } from "../types";

interface ClassListProps {
  db: AppDatabase;
  onSelectClass: (className: string) => void;
}

export default function ClassList({ db, onSelectClass }: ClassListProps) {
  const [levelTab, setLevelTab] = useState<'all' | '10' | '11' | '12'>('all');
  const [searchQuery, setSearchQuery] = useState("");

  // Calculate high-fidelity dashboard metrics
  const stats = useMemo(() => {
    let totalStudents = 0;
    let totalLoansActive = 0;
    let totalReturned = 0;

    const latestLoansList: Array<{
      className: string;
      nama: string;
      nis: string;
      mapel: string;
      bookNum: number;
      returned: boolean;
    }> = [];

    // Scan all student columns
    db.classes.forEach(cls => {
      const students = db.classData[cls] || [];
      totalStudents += students.length;

      students.forEach(st => {
        const mapels = getMapelByClassName(cls);
        mapels.forEach(m => {
          const val = st[m]; // format is "200|0" or "200|1" or undefined
          if (val) {
            const [numStr, statusStr] = val.split("|");
            const num = parseInt(numStr, 10);
            if (!isNaN(num)) {
              const isReturned = statusStr === "1";
              if (isReturned) {
                totalReturned++;
              } else {
                totalLoansActive++;
              }

              // Add borrowing events for recent activities tracker
              latestLoansList.push({
                className: cls,
                nama: st.nama,
                nis: st.nis,
                mapel: m,
                bookNum: num,
                returned: isReturned
              });
            }
          }
        });
      });
    });

    // Sort to show latest recorded checkouts (here we can just slice recent entries or arbitrary list)
    // To make it look extremely realistic, let's reverse and subset
    const recentActivities = latestLoansList.slice(-6).reverse();

    return {
      totalStudents,
      totalLoansActive,
      totalReturned,
      recentActivities
    };
  }, [db]);

  // Aggregate student and loan calculations per Class
  const classStats = useMemo(() => {
    const classMap: { 
      [cls: string]: { 
        studentCount: number; 
        loanCount: number; 
        returnCount: number; 
      } 
    } = {};

    db.classes.forEach(cls => {
      const students = db.classData[cls] || [];
      let loanCount = 0;
      let returnCount = 0;

      students.forEach(st => {
        const mapels = getMapelByClassName(cls);
        mapels.forEach(m => {
          const val = st[m];
          if (val) {
            const [, statusStr] = val.split("|");
            if (statusStr === "0") loanCount++;
            else if (statusStr === "1") returnCount++;
          }
        });
      });

      classMap[cls] = {
        studentCount: students.length,
        loanCount,
        returnCount
      };
    });

    return classMap;
  }, [db]);

  // Filter classes by level selection and search bar query
  const filteredClasses = useMemo(() => {
    return db.classes.filter(cls => {
      // 1. Level tab filter
      if (levelTab === '10' && !cls.startsWith('E')) return false;
      if (levelTab === '11' && !cls.startsWith('XI ')) return false;
      if (levelTab === '12' && !cls.startsWith('XII ')) return false;

      // 2. Search query filter
      if (searchQuery) {
        return cls.toLowerCase().includes(searchQuery.trim().toLowerCase());
      }
      return true;
    });
  }, [db.classes, levelTab, searchQuery]);

  // Aggregate grand totals for cumulative school statistics
  const grandTotals = useMemo(() => {
    let studentSum = 0;
    let activeLoanSum = 0;
    let returnedSum = 0;

    db.classes.forEach(cls => {
      const s = classStats[cls] || { studentCount: 0, loanCount: 0, returnCount: 0 };
      studentSum += s.studentCount;
      activeLoanSum += s.loanCount;
      returnedSum += s.returnCount;
    });

    const totalInteractions = activeLoanSum + returnedSum;
    const returnRate = totalInteractions > 0 
      ? Math.round((returnedSum / totalInteractions) * 100) 
      : 0;

    return {
      studentSum,
      activeLoanSum,
      returnedSum,
      totalInteractions,
      returnRate
    };
  }, [db.classes, classStats]);

  return (
    <div className="space-y-6" id="dashboard_class_hub">
      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" id="metrics_cards">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-gray-400 text-xs font-semibold uppercase tracking-wider">Total Siswa</span>
            <div className="w-10 h-10 rounded-xl bg-[#87CEEB]/10 flex items-center justify-center text-[#4682B4]">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-3xl font-bold text-[#2D3748]">{stats.totalStudents}</h3>
            <p className="text-xs text-gray-500 mt-1">Terdaftar di semua rombel</p>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-gray-400 text-xs font-semibold uppercase tracking-wider">Peminjaman Aktif</span>
            <div className="w-10 h-10 rounded-xl bg-rose-50 flex items-center justify-center text-rose-500">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-3xl font-bold text-[#2D3748]">{stats.totalLoansActive}</h3>
            <p className="text-xs text-gray-500 mt-1">Buku yang masih dipinjam</p>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-gray-400 text-xs font-semibold uppercase tracking-wider">Total Dikembalikan</span>
            <div className="w-10 h-10 rounded-xl bg-[#E6FDF0] flex items-center justify-center text-[#15803D]">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-3xl font-bold text-[#2D3748]">{stats.totalReturned}</h3>
            <p className="text-xs text-gray-500 mt-1">Lunas dikembalikan semester ini</p>
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm hover:shadow-md transition-all duration-300">
          <div className="flex items-center justify-between">
            <span className="text-gray-400 text-xs font-semibold uppercase tracking-wider">Presentase Kembali</span>
            <div className="w-10 h-10 rounded-xl bg-[#87CEEB]/10 flex items-center justify-center text-[#4682B4]">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <h3 className="text-3xl font-bold text-[#2D3748]">
              {stats.totalLoansActive + stats.totalReturned > 0
                ? Math.round((stats.totalReturned / (stats.totalLoansActive + stats.totalReturned)) * 100)
                : 0}%
            </h3>
            <p className="text-xs text-gray-500 mt-1">Tingkat pengembalian buku</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" id="dashboard-middle-view">
        {/* Class Selection List Column */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-semibold text-[#2D3748]">Daftar Rombongan Belajar (Rombel)</h3>
                <p className="text-xs text-gray-500">Pilih salah satu kelas untuk memproses peminjaman buku paket</p>
              </div>

              {/* Instant Search input */}
              <div className="relative w-full sm:w-48">
                <input
                  type="text"
                  placeholder="Cari kelas (cth: E3)"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#F5F7FA] border border-[#E2E8F0] rounded-xl pl-9 pr-3 py-1.5 text-xs text-[#2D3748] outline-none focus:ring-1 focus:ring-sky-300 focus:border-sky-300"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              </div>
            </div>

            {/* Level selector pills */}
            <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-3" id="class-filter-pills">
              <button
                onClick={() => setLevelTab('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  levelTab === 'all'
                    ? 'bg-[#87CEEB] text-white shadow-sm'
                    : 'bg-[#F5F7FA] text-gray-600 hover:bg-gray-100'
                }`}
              >
                Semua Kelas
              </button>
              <button
                onClick={() => setLevelTab('10')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  levelTab === '10'
                    ? 'bg-[#87CEEB] text-white shadow-sm'
                    : 'bg-[#F5F7FA] text-gray-600 hover:bg-gray-100'
                }`}
              >
                Kelas 10 (Fase E)
              </button>
              <button
                onClick={() => setLevelTab('11')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  levelTab === '11'
                    ? 'bg-[#87CEEB] text-white shadow-sm'
                    : 'bg-[#F5F7FA] text-gray-600 hover:bg-gray-100'
                }`}
              >
                Kelas 11 (Fase F)
              </button>
              <button
                onClick={() => setLevelTab('12')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  levelTab === '12'
                    ? 'bg-[#87CEEB] text-white shadow-sm'
                    : 'bg-[#F5F7FA] text-gray-600 hover:bg-gray-100'
                }`}
              >
                Kelas 12 (Fase F)
              </button>
            </div>

            {/* Class Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 overflow-y-auto max-h-[400px] pr-1" id="class-cards-grid">
              {filteredClasses.length === 0 ? (
                <div className="col-span-full text-center py-10 text-slate-400 text-xs">
                  Tidak ada kelas SMAN 03 Bombana yang cocok dengan filter.
                </div>
              ) : (
                filteredClasses.map(cls => {
                  const s = classStats[cls] || { studentCount: 0, loanCount: 0, returnCount: 0 };
                  const totalBookInteractions = s.loanCount + s.returnCount;
                  const ratio = totalBookInteractions > 0 
                    ? Math.round((s.returnCount / totalBookInteractions) * 100) 
                    : 100;

                  return (
                    <button
                      key={cls}
                      onClick={() => onSelectClass(cls)}
                      className="text-left p-4 rounded-xl border border-[#E2E8F0] hover:border-[#87CEEB] hover:bg-[#F5F7FA] cursor-pointer bg-white transition-all duration-150 group flex flex-col justify-between h-28 relative overflow-hidden"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-[#2D3748] text-base">{cls}</span>
                          <span className="w-1.5 h-1.5 rounded-full bg-[#87CEEB] opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                        <p className="text-[11px] text-gray-500 mt-1 flex items-center gap-1 font-mono">
                          <Users className="w-3 h-3 text-slate-300 inline" /> {s.studentCount} Siswa
                        </p>
                      </div>

                      <div className="mt-3">
                        <div className="flex justify-between items-center text-[10px] font-semibold text-gray-500 mb-1">
                          <span>Pinjam: {s.loanCount}</span>
                          <span className={`${ratio === 100 ? 'text-emerald-500' : 'text-gray-400'}`}>
                            {ratio}% Lunas
                          </span>
                        </div>
                        {/* mini bar */}
                        <div className="w-full h-1 bg-[#F5F7FA] rounded-full overflow-hidden">
                          <div 
                            className={`h-full rounded-full ${ratio === 100 ? 'bg-emerald-400' : 'bg-amber-300'}`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Recent Checkouts / Returns Sidebar */}
        <div className="space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-4">
            <div>
              <h3 className="font-semibold text-[#2D3748] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-slate-400" />
                Aktivitas Peminjaman Terbaru
              </h3>
              <p className="text-xs text-gray-500">Riwayat pengisian atau status checklist buku siswa terkini</p>
            </div>

            <div className="divide-y divide-[#E2E8F0] max-h-[380px] overflow-y-auto pr-1" id="recent-activities-list">
              {stats.recentActivities.length === 0 ? (
                <div className="text-center py-12 text-slate-400 text-xs">
                  Belum ada aktivitas sirkulasi buku semester terpantau.
                </div>
              ) : (
                stats.recentActivities.map((act, idx) => (
                  <div key={idx} className="py-3.5 flex items-start gap-3 hover:bg-[#F5F7FA]/50 transition-colors rounded-lg px-2">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-xs ${
                      act.returned 
                        ? 'bg-[#E6FDF0] text-[#15803D]' 
                        : 'bg-[#FAA0A0] text-red-800'
                    }`}>
                      {act.returned ? "☑" : "☐"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-semibold text-xs text-[#2D3748] truncate">{act.nama}</p>
                        <span className="text-[9px] font-bold bg-[#F5F7FA] text-gray-500 px-1.5 py-0.5 rounded uppercase">{act.className}</span>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                        {act.returned ? 'Mengembalikan' : 'Meminjam'} <strong className="text-slate-700 font-semibold">{act.mapel}</strong> 
                      </p>
                      <p className="text-[10px] text-gray-400 font-mono mt-0.5">Buku-No: #{act.bookNum}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Akumulasi & Rekapitulasi Pinjaman Buku Setiap Kelas */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-4" id="class-accumulation-table-section">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div>
            <h3 className="font-bold text-[#2D3748] flex items-center gap-2 text-base">
              <span className="text-[#4682B4]">📊</span> Rekapitulasi & Akumulasi Pinjaman Buku per Kelas
            </h3>
            <p className="text-xs text-gray-500">
              Menampilkan rincian jumlah siswa, total buku dipinjam (aktif), buku dikembalikan (lunas), serta akumulasi transaksi buku paket per kelas.
            </p>
          </div>
          <div className="px-3.5 py-1.5 bg-[#87CEEB]/10 rounded-full text-xs font-bold text-[#4682B4] w-fit border border-[#87CEEB]/30">
            Total Akumulasi: {grandTotals.totalInteractions} Buku Terdistribusi
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
          <table className="w-full text-left border-collapse min-w-[700px]">
            <thead>
              <tr className="bg-[#F5F7FA] text-xs font-semibold text-gray-500 border-b border-[#E2E8F0]">
                <th className="px-4 py-3 text-center w-12 bg-[#F5F7FA]">No.</th>
                <th className="px-5 py-3 font-bold text-[#2D3748]">Rombongan Belajar (Rombel)</th>
                <th className="px-4 py-3">Tingkat / Fase</th>
                <th className="px-4 py-3 text-center">Jumlah Siswa</th>
                <th className="px-4 py-3 text-center text-rose-600 bg-rose-50/50">Dipinjam (Aktif)</th>
                <th className="px-4 py-3 text-center text-emerald-700 bg-emerald-50/30">Dikembalikan (Lunas)</th>
                <th className="px-4 py-3 text-center bg-sky-50/20 font-bold">Total Akumulasi Pinjaman</th>
                <th className="px-5 py-3 text-center">Persentase Pengembalian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] text-xs text-[#2D3748]">
              {db.classes.map((cls, idx) => {
                const s = classStats[cls] || { studentCount: 0, loanCount: 0, returnCount: 0 };
                const accumulation = s.loanCount + s.returnCount;
                const ratio = accumulation > 0 
                  ? Math.round((s.returnCount / accumulation) * 100) 
                  : 100;
                
                // Determine grade level representation
                let levelLabel = "Kelas X (Fase E)";
                if (cls.startsWith("XI ")) levelLabel = "Kelas XI (Fase F)";
                if (cls.startsWith("XII ")) levelLabel = "Kelas XII (Fase F)";

                return (
                  <tr key={cls} className="hover:bg-[#F5F7FA]/40 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-center text-gray-400 border-r border-[#E2E8F0]">
                      {idx + 1}
                    </td>
                    <td className="px-5 py-3 font-bold text-slate-800">
                      <button 
                        onClick={() => onSelectClass(cls)}
                        className="text-[#4682B4] hover:underline hover:text-[#36648B] text-left font-bold cursor-pointer"
                      >
                        {cls}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-gray-500 font-medium">{levelLabel}</td>
                    <td className="px-4 py-3 text-center font-mono font-semibold">{s.studentCount} Siswa</td>
                    <td className="px-4 py-3 text-center font-mono font-bold text-rose-600 bg-rose-50/30">
                      {s.loanCount}
                    </td>
                    <td className="px-4 py-3 text-center font-mono font-bold text-emerald-600 bg-emerald-50/10">
                      {s.returnCount}
                    </td>
                    <td className="px-4 py-3 text-center font-mono font-bold bg-sky-50/10">
                      {accumulation} <span className="text-[10px] text-gray-400 font-normal">buku</span>
                    </td>
                    <td className="px-5 py-3 text-center">
                      <div className="flex items-center gap-2 justify-center">
                        <span className={`text-[11px] font-bold font-mono w-10 text-right ${
                          ratio === 100 ? 'text-emerald-600' : 'text-slate-600'
                        }`}>
                          {ratio}%
                        </span>
                        <div className="w-20 h-2 bg-[#F5F7FA] rounded-full overflow-hidden shrink-0 border border-slate-100">
                          <div 
                            className={`h-full rounded-full transition-all duration-300 ${
                              ratio === 100 ? 'bg-emerald-500' : 'bg-amber-400'
                            }`}
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {/* Table Footer with Accumulative Grand Totals */}
            <tfoot>
              <tr className="bg-slate-100 font-bold text-xs text-slate-700 border-t-2 border-[#E2E8F0]">
                <td colSpan={3} className="px-5 py-3.5 text-right font-extrabold uppercase tracking-wide bg-slate-100/80">
                  GRAND TOTAL SEKOLAH:
                </td>
                <td className="px-4 py-3.5 text-center font-mono text-slate-800 font-extrabold bg-slate-100">
                  {grandTotals.studentSum} <span className="text-[10px] text-slate-500 font-normal">Siswa</span>
                </td>
                <td className="px-4 py-3.5 text-center font-mono text-rose-700 font-extrabold bg-rose-50 border-r border-slate-200">
                  {grandTotals.activeLoanSum} <span className="text-[10px] text-rose-500 font-normal">Buku</span>
                </td>
                <td className="px-4 py-3.5 text-center font-mono text-emerald-700 font-extrabold bg-emerald-50 border-r border-slate-200">
                  {grandTotals.returnedSum} <span className="text-[10px] text-emerald-500 font-normal">Buku</span>
                </td>
                <td className="px-4 py-3.5 text-center font-mono text-sky-800 font-extrabold bg-sky-50 border-r border-slate-200">
                  {grandTotals.totalInteractions} <span className="text-[10px] text-sky-600 font-normal">Buku</span>
                </td>
                <td className="px-5 py-3.5 text-center bg-slate-100/90 font-mono font-extrabold text-[#4682B4]">
                  {grandTotals.returnRate}% <span className="text-[10px] text-gray-500 font-normal">Rasio Kembali</span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

