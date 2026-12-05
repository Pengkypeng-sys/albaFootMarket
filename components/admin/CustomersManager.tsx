"use client";

import { useMemo, useState } from "react";
import { formatRp } from "@/data/products";
import { api } from "@/lib/api";
import { customerTypeLabels, phoneKey, type Customer, type CustomerType } from "@/lib/customers";

type Draft = { id: number | null; name: string; phone: string; address: string; type: CustomerType; discountPct: string; note: string };

const blank: Draft = { id: null, name: "", phone: "", address: "", type: "umum", discountPct: "", note: "" };

/** Daftar pelanggan: catat, ubah, cari. Grosir dan diskon pelanggan dipakai otomatis di Kasir. */
export function CustomersManager({
  customers,
  onChanged,
  canType,
  canDiscount,
  canDelete,
}: {
  customers: Customer[];
  onChanged: () => Promise<void>;
  canType: boolean;
  canDiscount: boolean;
  canDelete: boolean;
}) {
  const [draft, setDraft] = useState<Draft>(blank);
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<"" | CustomerType>("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = phoneKey(query);
    return customers.filter(
      (c) => (!only || c.type === only) && (!q || c.name.toLowerCase().includes(q) || (digits.length >= 3 && phoneKey(c.phone).includes(digits))),
    );
  }, [customers, query, only]);
  const showStats = customers.some((c) => c.sales > 0);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await action();
      await onChanged();
      setMsg({ ok: true, text: done });
      return true;
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Gagal menyimpan." });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const pct = Number(draft.discountPct) || 0;
    if (pct < 0 || pct > 100) {
      setMsg({ ok: false, text: "Diskon harus 0–100%." });
      return;
    }
    const json = {
      name: draft.name,
      phone: draft.phone,
      address: draft.address,
      note: draft.note,
      // Kolom yang tidak boleh diubah akun ini tidak dikirim, agar nilai lama tidak ikut ditolak server.
      ...(canType ? { type: draft.type } : {}),
      ...(canDiscount ? { discountPct: pct } : {}),
    };
    const done = draft.id === null ? `${draft.name} ditambahkan.` : `${draft.name} disimpan.`;
    const url = draft.id === null ? "/api/customers" : `/api/customers/${draft.id}`;
    if (await run(() => api(url, { method: draft.id === null ? "POST" : "PUT", json }), done)) setDraft(blank);
  };

  return (
    <div className="dash-card">
      <h3>{draft.id === null ? "Tambah pelanggan" : `Ubah pelanggan: ${draft.name}`}</h3>
      <form onSubmit={save} className="um-form">
        <label className="field">
          <span>Nama</span>
          <input value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nama pelanggan / toko" required autoComplete="off" />
        </label>
        <label className="field">
          <span>No. HP / WhatsApp</span>
          <input value={draft.phone} onChange={(e) => set({ phone: e.target.value })} inputMode="tel" placeholder="0812…" autoComplete="off" />
        </label>
        <label className="field">
          <span>Alamat</span>
          <input value={draft.address} onChange={(e) => set({ address: e.target.value })} autoComplete="off" />
        </label>
        <label className="field">
          <span>Jenis</span>
          <select className="pm-select" value={draft.type} disabled={!canType} onChange={(e) => set({ type: e.target.value as CustomerType })}>
            <option value="umum">Umum (harga normal)</option>
            <option value="grosir">Grosir (harga grosir otomatis)</option>
          </select>
        </label>
        <label className="field">
          <span>Diskon otomatis (%)</span>
          <input
            value={draft.discountPct}
            disabled={!canDiscount}
            onChange={(e) => set({ discountPct: e.target.value.replace(/\D/g, "").slice(0, 3) })}
            inputMode="numeric"
            placeholder="0"
            autoComplete="off"
          />
        </label>
        <label className="field">
          <span>Catatan</span>
          <input value={draft.note} onChange={(e) => set({ note: e.target.value })} autoComplete="off" />
        </label>
        <div className="um-actions">
          <button type="submit" className="btn btn-red" disabled={busy}>
            {draft.id === null ? "Tambah pelanggan" : "Simpan perubahan"}
          </button>
          {draft.id !== null ? (
            <button type="button" className="btn" onClick={() => setDraft(blank)}>
              Batal
            </button>
          ) : null}
        </div>
      </form>
      {msg ? (
        <p className="um-msg" data-ok={msg.ok} role="status">
          {msg.ok ? "✓ " : ""}
          {msg.text}
        </p>
      ) : null}

      <h3 style={{ marginTop: "1.6rem" }}>Daftar pelanggan ({customers.length})</h3>
      <div className="um-form" style={{ marginBottom: "0.8rem" }}>
        <label className="field">
          <span>Cari nama / HP</span>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari…" autoComplete="off" />
        </label>
        <label className="field">
          <span>Jenis</span>
          <select className="pm-select" value={only} onChange={(e) => setOnly(e.target.value as "" | CustomerType)}>
            <option value="">Semua</option>
            <option value="grosir">Grosir</option>
            <option value="umum">Umum</option>
          </select>
        </label>
      </div>
      {shown.length === 0 ? (
        <p className="muted">{customers.length === 0 ? "Belum ada pelanggan." : "Tidak ada yang cocok."}</p>
      ) : (
        <div className="um-list">
          {shown.map((c) => (
            <div key={c.id} className="um-row">
              <div className="um-who">
                <strong>
                  {c.name}
                  {c.type === "grosir" ? <span className="um-badge">Grosir</span> : null}
                  {c.discountPct > 0 ? <span className="um-badge">Diskon {c.discountPct}%</span> : null}
                </strong>
                <small>
                  {[c.phone, c.address, c.note].filter(Boolean).join(" · ") || customerTypeLabels[c.type]}
                  {showStats ? ` · ${c.sales} transaksi, ${formatRp(c.spent)}` : ""}
                </small>
              </div>
              <div className="um-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={() => {
                    setDraft({ id: c.id, name: c.name, phone: c.phone, address: c.address, type: c.type, discountPct: c.discountPct ? String(c.discountPct) : "", note: c.note });
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Ubah
                </button>
                {canDelete ? (
                  <button
                    type="button"
                    className="link-btn pm-del-btn"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(`Hapus pelanggan ${c.name}? Transaksi lamanya tetap ada.`)) void run(() => api(`/api/customers/${c.id}`, { method: "DELETE" }), `${c.name} dihapus.`);
                    }}
                  >
                    Hapus
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
