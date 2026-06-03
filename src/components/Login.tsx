/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  School, 
  Lock, 
  User, 
  ArrowRight,
  Sparkles,
  BookOpen
} from "lucide-react";
import schoolLogo from "../assets/images/logo_sma_3_bombana_1780369578799.png";

interface LoginProps {
  onLoginSuccess: (username: string) => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    // Simulate database credentials verify
    setTimeout(() => {
      const u = username.trim().toLowerCase();
      const p = password;

      if ((u === "admin" && p === "admin123") || (u === "staf" && p === "staf123")) {
        onLoginSuccess(u);
      } else {
        setError("Kombinasi Username dan Password salah.");
        setLoading(false);
      }
    }, 600);
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] flex flex-col items-center justify-center p-4 selection:bg-sky-200" id="login-container">
      {/* Decorative Pastel Bubbles */}
      <div className="absolute top-[10%] left-[10%] w-72 h-72 bg-[#87CEEB]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-[10%] right-[10%] w-80 h-80 bg-[#87CEEB]/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md bg-white rounded-3xl border border-[#E2E8F0] shadow-sm p-8 relative overflow-hidden" id="login-card">
        {/* Subtle Accent Line */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#87CEEB]" />

        {/* Brand Header */}
        <div className="text-center space-y-4 mb-8" id="login-header">
          <div className="flex items-center justify-center gap-3">
            <img 
              src={schoolLogo} 
              className="w-14 h-14 object-contain shrink-0" 
              alt="Logo SMAN 03 Bombana" 
              referrerPolicy="no-referrer"
            />
            <div className="text-left">
              <h1 className="text-xl font-extrabold text-[#4682B4] tracking-tight leading-none">
                PERPUSTAKAAN DIGITAL
              </h1>
              <p className="text-xs uppercase tracking-widest font-bold text-gray-500 mt-1.5">
                SMA NEGERI 03 BOMBANA
              </p>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-100 rounded-xl text-rose-600 text-xs font-semibold leading-relaxed mb-6 flex items-center gap-2" id="login-error-alert">
            <span className="w-1.5 h-1.5 bg-rose-500 rounded-full shrink-0 animate-pulse" />
            {error}
          </div>
        )}

        {/* Input Form */}
        <form onSubmit={handleSubmit} className="space-y-5" id="login-form">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#2D3748]" htmlFor="username-input">
              Username
            </label>
            <div className="relative">
              <input
                id="username-input"
                type="text"
                placeholder="cth: admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full bg-[#F5F7FA] border border-[#E2E8F0] rounded-2xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-sky-300 focus:border-sky-300 focus:bg-white transition-all text-[#2D3748] font-medium"
              />
              <User className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#2D3748]" htmlFor="password-input">
              Password
            </label>
            <div className="relative">
              <input
                id="password-input"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-[#F5F7FA] border border-[#E2E8F0] rounded-2xl pl-11 pr-4 py-3 text-sm focus:outline-none focus:ring-1 focus:ring-sky-300 focus:border-sky-300 focus:bg-white transition-all text-[#2D3748] font-medium"
              />
              <Lock className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
            </div>
          </div>



          <button
            type="submit"
            disabled={loading}
            id="btn-login-submit"
            className="w-full bg-[#4682B4] text-white hover:bg-opacity-95 text-sm font-semibold py-3.5 rounded-full transition-all duration-200 shadow-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Memverifikasi...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                Masuk Perpustakaan <ArrowRight className="w-4 h-4" />
              </span>
            )}
          </button>
        </form>
      </div>

      <footer className="mt-8 text-center text-xs text-slate-400 font-bold uppercase tracking-wider" id="login-footer">
        SMA NEGERI 03 BOMBANA - PERPUSTAKAAN DIGITAL © 2026
      </footer>
    </div>
  );
}
