"use client";

import Link from "next/link";
import { useState } from "react";
import { useAdminAuth } from "@/lib/auth";

import "./admin.css";

export function AdminLogin({ onSuccess }: { onSuccess?: () => void }) {
  const { login } = useAdminAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const message = await login(username, password);
    setBusy(false);
    if (message) {
      setError(message);
      return;
    }
    setError("");
    onSuccess?.();
  };

  return (
    <div className="adm-login-wrap adm-layout">
      <div className="adm-login-card">
        <div className="adm-login-head">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo statis kecil */}
          <img className="adm-login-logo" src="/logo-mark.png" alt="" width={56} height={56} />
          <div className="adm-login-badge">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Akses Staf Toko</span>
          </div>
          <h2>Login Dashboard</h2>
          <p>Masuk untuk membuka kasir, stok, dan produk.</p>
        </div>

        <form onSubmit={handleSubmit} className="adm-login-form">
          <label className="field">
            <span>Username</span>
            <input
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (error) setError("");
              }}
              autoComplete="username"
              autoCapitalize="none"
              placeholder="Contoh: pemilik"
              autoFocus
              required
            />
          </label>

          <label className="field">
            <span>Password</span>
            <div className="adm-input-eye">
              <input
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError("");
                }}
                autoComplete="current-password"
                placeholder="Masukkan password"
                required
              />
              <button
                type="button"
                className="adm-eye-btn"
                onClick={() => setShowPass((s) => !s)}
                aria-label={showPass ? "Sembunyikan password" : "Lihat password"}
              >
                {showPass ? "Sembunyikan" : "Lihat"}
              </button>
            </div>
          </label>

          {error ? (
            <p className="adm-login-error" role="alert">
              {error}
            </p>
          ) : null}

          <button type="submit" className="btn btn-red btn-block" disabled={busy}>
            {busy ? "Memeriksa…" : "Masuk ke dashboard"}
          </button>
        </form>

        <div className="adm-login-foot">
          <Link href="/" className="fine" style={{ color: "var(--muted)", textDecoration: "underline" }}>
            ← Kembali ke halaman utama
          </Link>
        </div>
      </div>
    </div>
  );
}
