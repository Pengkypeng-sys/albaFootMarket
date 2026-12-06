"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { roleLabels, type Role } from "@/lib/roles";
import { useConfirm } from "./Confirm";

type Account = { id: number; username: string; name: string; role: string };

/**
 * Kartu Pengaturan (hanya pemilik): ganti password akun mana pun. Akun sendiri memakai password lama;
 * akun lain diatur ulang langsung oleh pemilik dan harus masuk lagi.
 */
export function PasswordCard({ selfId, changeOwn }: { selfId: number; changeOwn: (current: string, next: string) => Promise<string | null> }) {
  const ask = useConfirm();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [target, setTarget] = useState(selfId);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api<{ users: Account[] }>("/api/users").then((r) => setAccounts(r.users), () => undefined);
  }, []);

  const self = target === selfId;
  const name = accounts.find((a) => a.id === target)?.name ?? "akun";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const picked = await ask({
      title: self ? "Ganti password Anda?" : `Ganti password ${name}?`,
      lines: [["Akun", self ? "Akun saya" : name], self ? "Password lama tidak berlaku lagi." : "Akun itu keluar dari semua perangkat dan harus masuk dengan password baru."],
      confirmLabel: "Ganti password",
    });
    if (picked === null) return;
    setBusy(true);
    setMsg(null);
    let error: string | null = null;
    if (self) {
      error = await changeOwn(current, next);
    } else {
      try {
        await api(`/api/users/${target}`, { method: "PATCH", json: { password: next } });
      } catch (err) {
        error = err instanceof Error ? err.message : "Gagal mengganti password.";
      }
    }
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error });
    setMsg({ ok: true, text: self ? "Password Anda diperbarui." : `Password ${name} diganti. Akun itu harus masuk lagi.` });
    setCurrent("");
    setNext("");
  };

  return (
    <div className="dash-card">
      <h3>Ganti password</h3>
      <form onSubmit={submit} className="adm-pass-form">
        <label className="field" style={{ maxWidth: 360 }}>
          <span>Akun</span>
          <select value={target} onChange={(e) => { setTarget(Number(e.target.value)); setMsg(null); }}>
            {accounts.length === 0 ? <option value={selfId}>Akun saya</option> : null}
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.id === selfId ? "Akun saya" : a.name} · {roleLabels[a.role as Role] ?? a.role}
              </option>
            ))}
          </select>
        </label>
        {self ? (
          <label className="field" style={{ maxWidth: 360 }}>
            <span>Password lama</span>
            <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
          </label>
        ) : null}
        <label className="field" style={{ maxWidth: 360 }}>
          <span>Password baru (min. 10 karakter, bukan kata umum)</span>
          <input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={10} maxLength={200} required />
        </label>
        {msg ? (
          <p className="fine" style={{ color: msg.ok ? "#15803d" : "#dc2626", fontWeight: 700, marginTop: "-0.2rem" }}>
            {msg.text}
          </p>
        ) : null}
        <button type="submit" className="btn btn-red" disabled={busy}>
          Simpan
        </button>
      </form>
    </div>
  );
}
