"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useConfirm } from "./Confirm";
import { roleLabels, type Role } from "@/lib/roles";

type Status = {
  adminPasswordStillSet: boolean;
  onlineDatabase: boolean;
  production: boolean;
  accounts: number;
  events24h: number;
  activeBans: number;
};
type Weak = { id: number; username: string; name: string; role: string };
type Scan = { weak: Weak[]; scanned: number; total: number };

/** Pemeriksaan keamanan (pemilik): apa yang masih perlu dibereskan, dan pindai password lemah akun staf. */
export function SecurityCard({ onOpenActivity }: { onOpenActivity: () => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState("");
  const [scanning, setScanning] = useState(false);
  const ask = useConfirm();
  const [scan, setScan] = useState<Scan | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    api<Status>("/api/security").then(setStatus, (e: Error) => setError(e.message));
  }, []);

  const unban = async () => {
    const picked = await ask({
      title: "Cabut semua blokir IP?",
      lines: [`${status?.activeBans ?? 0} IP yang diblokir perangkap akan bisa masuk dan memesan lagi.`, "Gunakan bila Wi-Fi toko atau jaringan operator ikut terblokir."],
      confirmLabel: "Cabut blokir",
    });
    if (picked === null) return;
    try {
      const r = await api<{ removed: number }>("/api/security", { method: "DELETE" });
      setNote(`${r.removed} blokir dicabut.`);
      setStatus(await api<Status>("/api/security"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal mencabut blokir.");
    }
  };

  const runScan = async () => {
    setScanning(true);
    setError("");
    try {
      setScan(await api<Scan>("/api/security", { method: "POST" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Pemindaian gagal.");
    } finally {
      setScanning(false);
    }
  };

  const checks: { ok: boolean; text: string; fix?: string }[] = status
    ? [
        {
          ok: !status.adminPasswordStillSet,
          text: "Password awal pemilik (ADMIN_PASSWORD) sudah dihapus dari pengaturan hosting",
          fix: "Masih terpasang. Hapus di Vercel: Settings, Environment Variables, ADMIN_PASSWORD.",
        },
        { ok: status.onlineDatabase, text: "Memakai database online (Turso)", fix: "Belum: data hanya di file lokal." },
        { ok: status.production, text: "Mode produksi (HTTPS dan cookie aman aktif)", fix: "Bukan mode produksi." },
      ]
    : [];

  return (
    <div className="dash-card">
      <h3>Pemeriksaan keamanan</h3>
      {error ? <p className="um-msg" data-ok={false}>{error}</p> : null}
      {!status && !error ? <p className="muted">Memeriksa…</p> : null}

      {status ? (
        <ul className="sc-list">
          {checks.map((c) => (
            <li key={c.text} data-ok={c.ok}>
              <b aria-hidden>{c.ok ? "✓" : "✗"}</b>
              <span>
                {c.text}
                {!c.ok && c.fix ? <small>{c.fix}</small> : null}
              </span>
            </li>
          ))}
          <li data-ok={status.events24h === 0}>
            <b aria-hidden>{status.events24h === 0 ? "✓" : "!"}</b>
            <span>
              Peringatan keamanan 24 jam terakhir: <strong>{status.events24h}</strong>, IP sedang diblokir: <strong>{status.activeBans}</strong>
              {status.events24h > 0 ? (
                <small>
                  Ada yang mencoba masuk lewat jalur pemindai atau tebakan password.{" "}
                  <button type="button" className="link-btn" onClick={onOpenActivity}>
                    Lihat di Aktivitas
                  </button>
                </small>
              ) : (
                <small>Jebakan aktif: jalur pemindai, kolom tersembunyi di form pesanan, dan username umpan di login.</small>
              )}
            </span>
          </li>
        </ul>
      ) : null}

      {status && status.activeBans > 0 ? (
        <div className="sc-scan" style={{ marginBottom: "0.8rem" }}>
          <button type="button" className="btn" onClick={() => void unban()}>
            Cabut {status.activeBans} blokir IP
          </button>
          {note ? <small className="muted">{note}</small> : null}
        </div>
      ) : note ? (
        <p className="fine">{note}</p>
      ) : null}

      <div className="sc-scan">
        <button type="button" className="btn" disabled={scanning || !status} onClick={() => void runScan()}>
          {scanning ? "Memeriksa akun…" : `Periksa password ${status ? status.accounts : ""} akun staf`.replace("  ", " ")}
        </button>
        {scan !== null ? (
          scan.weak.length === 0 ? (
            <p className="um-msg" data-ok={true}>
              ✓ {scan.scanned} akun diperiksa, tidak ada yang memakai tebakan umum. (Hanya belasan tebakan paling umum yang dicoba; bukan jaminan password kuat.)
              {scan.total > scan.scanned ? ` ${scan.total - scan.scanned} akun lain tidak ikut diperiksa.` : ""}
            </p>
          ) : (
            <div className="um-msg" data-ok={false} role="alert">
              <b>{scan.weak.length} dari {scan.scanned} akun memakai password yang mudah ditebak. Atur ulang sekarang di menu Akun Staf:</b>
              <ul>
                {scan.weak.map((w) => (
                  <li key={w.id}>
                    {w.name} ({w.username}) · {roleLabels[w.role as Role] ?? w.role}
                  </li>
                ))}
              </ul>
            </div>
          )
        ) : null}
      </div>
    </div>
  );
}
