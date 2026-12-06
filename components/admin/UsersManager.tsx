"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { roleLabels, roles, type Role } from "@/lib/roles";
import { ChartCard, DonutLegend, Kpi } from "./Charts";

type Row = { id: number; username: string; name: string; role: Role };

const roleColors: Record<Role, string> = { owner: "#d90700", kasir: "#167a3c", kanvasing: "#1d6b82", produksi: "#a95d00", produk: "#7a3fb5" };

/** Pemilik membuat, mengubah peran, mengatur ulang password, dan menghapus akun staf. */
export function UsersManager({ selfId }: { selfId: number }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<Role>("kasir");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRows((await api<{ users: Row[] }>("/api/users")).users);
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Gagal memuat akun." });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const perRole = useMemo(() => roles.map((r) => ({ role: r, n: rows.filter((x) => x.role === r).length })), [rows]);

  /** Jalankan aksi, tampilkan hasilnya, lalu muat ulang daftar. */
  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await action();
      setMsg({ ok: true, text: done });
      await load();
      return true;
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Gagal." });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const created = await run(
      () => api("/api/users", { method: "POST", json: { name, username, role, password } }),
      `Akun ${username} dibuat.`,
    );
    if (created) {
      setName("");
      setUsername("");
      setPassword("");
    }
  };

  return (
    <>
      <div className="dv-tab">
        <div className="dv-strip">
          <Kpi label="Jumlah akun" value={String(rows.length)} color="#1d6b82" />
          {perRole.map((p) => (
            <Kpi key={p.role} label={roleLabels[p.role]} value={String(p.n)} color={roleColors[p.role]} />
          ))}
        </div>
        <ChartCard title="Akun per peran">
          {rows.length === 0 ? (
            <p className="fine">Belum ada akun.</p>
          ) : (
            <DonutLegend
              slices={perRole.filter((p) => p.n > 0).map((p) => ({ label: roleLabels[p.role], value: p.n, color: roleColors[p.role] }))}
              center={String(rows.length)}
              sub="akun"
            />
          )}
        </ChartCard>
      </div>

    <div className="dash-card">
      <h3>Akun staf</h3>

      <div className="um-list">
        {rows.map((r) => (
          <div key={r.id} className="um-row">
            <div className="um-who">
              <strong>{r.name}</strong>
              <small>
                {r.username}
                {r.id === selfId ? " · akun Anda" : ""}
              </small>
            </div>
            <div className="um-actions">
              <select
                className="pm-select"
                value={r.role}
                disabled={busy}
                aria-label={`Peran ${r.name}`}
                onChange={(e) => void run(() => api(`/api/users/${r.id}`, { method: "PATCH", json: { role: e.target.value } }), `Peran ${r.name} diubah.`)}
              >
                {roles.map((x) => (
                  <option key={x} value={x}>
                    {roleLabels[x]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={() => {
                  const next = prompt(`Password baru untuk ${r.name} (minimal 8 karakter):`);
                  if (next) void run(() => api(`/api/users/${r.id}`, { method: "PATCH", json: { password: next } }), `Password ${r.name} diatur ulang.`);
                }}
              >
                Atur ulang password
              </button>
              {r.id !== selfId ? (
                <button
                  type="button"
                  className="link-btn pm-del-btn"
                  disabled={busy}
                  onClick={() => {
                    if (confirm(`Hapus akun ${r.name} (${r.username})?`)) void run(() => api(`/api/users/${r.id}`, { method: "DELETE" }), `Akun ${r.name} dihapus.`);
                  }}
                >
                  Hapus
                </button>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <h4 style={{ margin: "0 0 0.7rem" }}>Tambah akun</h4>
      <form onSubmit={create} className="um-form">
        <label className="field">
          <span>Nama</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Budi" required />
        </label>
        <label className="field">
          <span>Username</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="budi"
            autoCapitalize="none"
            pattern="[a-z0-9._\-]{3,30}"
            title="3–30 karakter: huruf kecil, angka, titik, strip, garis bawah"
            required
          />
        </label>
        <label className="field">
          <span>Peran</span>
          <select className="pm-select" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {roles.map((x) => (
              <option key={x} value={x}>
                {roleLabels[x]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Password (min. 8 karakter)</span>
          <input type="text" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} maxLength={200} required />
        </label>
        <button type="submit" className="btn btn-red" disabled={busy}>
          Buat akun
        </button>
      </form>
      {msg ? (
        <p className="um-msg" data-ok={msg.ok} role="status">
          {msg.ok ? "✓ " : ""}
          {msg.text}
        </p>
      ) : null}
    </div>
    </>
  );
}
