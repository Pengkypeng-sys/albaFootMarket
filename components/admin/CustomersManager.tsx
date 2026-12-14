"use client";

import { useMemo, useState } from "react";
import { formatRp } from "@/data/products";
import { api } from "@/lib/api";
import { customerTypeLabels, phoneKey, type Customer, type CustomerType } from "@/lib/customers";
import { useConfirm } from "./Confirm";
import { ChartCard, Columns, DonutLegend, HBars, Kpi } from "./Charts";

type Draft = { id: number | null; name: string; phone: string; address: string; type: CustomerType; discountPct: string; note: string; termDays: string };

const blank: Draft = { id: null, name: "", phone: "", address: "", type: "umum", discountPct: "", note: "", termDays: "" };

/** Daftar pelanggan: catat, ubah, cari. Grosir dan diskon pelanggan dipakai otomatis di Kasir. */
export function CustomersManager({
  customers,
  onChanged,
  canType,
  canDiscount,
  canTerms,
  canDelete,
}: {
  customers: Customer[];
  onChanged: () => Promise<void>;
  canType: boolean;
  canDiscount: boolean;
  /** Boleh mengatur tempo bayar (izin piutang). */
  canTerms: boolean;
  canDelete: boolean;
}) {
  const ask = useConfirm();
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

  const stats = useMemo(() => {
    const grosir = customers.filter((c) => c.type === "grosir").length;
    const groups = [
      { label: "0%", test: (p: number) => p <= 0 },
      { label: "1–5%", test: (p: number) => p > 0 && p <= 5 },
      { label: "6–10%", test: (p: number) => p > 5 && p <= 10 },
      { label: ">10%", test: (p: number) => p > 10 },
    ];
    const spent = customers.reduce((s, c) => s + c.spent, 0);
    const owed = customers.reduce((s, c) => s + c.owed, 0);
    const overdue = customers.reduce((s, c) => s + c.overdue, 0);
    return {
      owed,
      overdue,
      total: customers.length,
      grosir,
      umum: customers.length - grosir,
      avgDiscount: customers.length ? customers.reduce((s, c) => s + c.discountPct, 0) / customers.length : 0,
      spent,
      sales: customers.reduce((s, c) => s + c.sales, 0),
      hasSpent: customers.some((c) => c.spent > 0),
      discountGroups: groups.map((g) => {
        const n = customers.filter((c) => g.test(c.discountPct)).length;
        return { label: g.label, value: n, tip: `${g.label}: ${n} pelanggan` };
      }),
      top: [...customers]
        .filter((c) => c.spent > 0)
        .sort((a, b) => b.spent - a.spent)
        .slice(0, 5)
        .map((c) => ({ label: c.name, value: c.spent, display: formatRp(c.spent) })),
    };
  }, [customers]);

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
    const terms = Number(draft.termDays) || 0;
    if (terms < 0 || terms > 90) {
      setMsg({ ok: false, text: "Tempo bayar harus 0–90 hari." });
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
      ...(canTerms ? { termDays: terms } : {}),
    };
    const done = draft.id === null ? `${draft.name} ditambahkan.` : `${draft.name} disimpan.`;
    const picked = await ask({
      title: draft.id === null ? "Tambah pelanggan?" : `Simpan perubahan ${draft.name}?`,
      lines: [
        ["Nama", draft.name.trim()],
        ["No. HP", draft.phone.trim() || "-"],
        ["Alamat", draft.address.trim() || "-"],
        ["Jenis", customerTypeLabels[draft.type]],
        ["Diskon otomatis", `${pct}%`],
        ["Tempo bayar (TOP)", terms > 0 ? `${terms} hari` : "bayar langsung"],
        ["Catatan", draft.note.trim() || "-"],
      ],
      confirmLabel: draft.id === null ? "Tambah pelanggan" : "Simpan perubahan",
    });
    if (picked === null) return;
    const url = draft.id === null ? "/api/customers" : `/api/customers/${draft.id}`;
    if (await run(() => api(url, { method: draft.id === null ? "POST" : "PUT", json }), done)) setDraft(blank);
  };

  return (
    <>
    <div className="dv-tab">
      <div className="dv-strip">
        <Kpi label="Total pelanggan" value={String(stats.total)} sub={`${stats.umum} umum`} color="#d90700" />
        <Kpi label="Pelanggan grosir" value={String(stats.grosir)} sub={stats.total ? `${Math.round((stats.grosir / stats.total) * 100)}% dari pelanggan` : "Belum ada"} color="#1d6b82" />
        <Kpi label="Rata-rata diskon" value={`${stats.avgDiscount.toFixed(1).replace(".", ",")}%`} sub="Semua pelanggan" color="#a95d00" />
        {stats.owed > 0 ? <Kpi label="Piutang pelanggan" value={formatRp(stats.owed)} sub={stats.overdue > 0 ? `${formatRp(stats.overdue)} lewat jatuh tempo` : "Belum ada yang lewat tempo"} color="#a30500" /> : null}
        {stats.hasSpent ? <Kpi label="Total belanja" value={formatRp(stats.spent)} sub={`${stats.sales} transaksi`} color="#167a3c" /> : null}
      </div>
      <div className="dv-two">
        <ChartCard title="Umum vs grosir" hint="Jenis pelanggan">
          {stats.total === 0 ? (
            <p className="muted">Belum ada pelanggan.</p>
          ) : (
            <DonutLegend
              slices={[
                { label: "Umum", value: stats.umum, color: "#c9bdab" },
                { label: "Grosir", value: stats.grosir, color: "#1d6b82" },
              ]}
              center={String(stats.total)}
              sub="pelanggan"
            />
          )}
        </ChartCard>
        <ChartCard title="Sebaran diskon" hint="Jumlah pelanggan per kelompok diskon">
          {stats.total === 0 ? (
            <p className="muted">Belum ada pelanggan.</p>
          ) : (
            <Columns items={stats.discountGroups} height={150} />
          )}
        </ChartCard>
      </div>
      {stats.hasSpent ? (
        <ChartCard title="Pelanggan teratas" hint="5 pelanggan dengan belanja terbesar">
          <HBars items={stats.top} color="#167a3c" />
        </ChartCard>
      ) : null}
    </div>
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
          <span>Tempo bayar / TOP (hari)</span>
          <input
            value={draft.termDays}
            disabled={!canTerms}
            onChange={(e) => set({ termDays: e.target.value.replace(/\D/g, "").slice(0, 2) })}
            inputMode="numeric"
            placeholder="0 = bayar langsung, 7 = seminggu"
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
                  {c.termDays > 0 ? <span className="um-badge">Tempo {c.termDays} hari</span> : null}
                  {c.overdue > 0 ? <span className="um-badge" style={{ background: "#fde4e2", color: "#a30500" }}>Lewat tempo {formatRp(c.overdue)}</span> : null}
                </strong>
                <small>
                  {[c.phone, c.address, c.note].filter(Boolean).join(" · ") || customerTypeLabels[c.type]}
                  {showStats ? ` · ${c.sales} transaksi, ${formatRp(c.spent)}` : ""}
                  {showStats && c.owed > 0 ? ` · piutang ${formatRp(c.owed)}` : ""}
                </small>
              </div>
              <div className="um-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={() => {
                    setDraft({ id: c.id, name: c.name, phone: c.phone, address: c.address, type: c.type, discountPct: c.discountPct ? String(c.discountPct) : "", note: c.note, termDays: c.termDays ? String(c.termDays) : "" });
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
                    onClick={async () => {
                      const picked = await ask({
                        title: `Hapus pelanggan ${c.name}?`,
                        lines: [["Nama", c.name], ["No. HP", c.phone || "-"], "Transaksi lamanya tetap ada, hanya tidak lagi terhubung ke pelanggan ini."],
                        confirmLabel: "Hapus pelanggan",
                        danger: true,
                      });
                      if (picked !== null) void run(() => api(`/api/customers/${c.id}`, { method: "DELETE" }), `${c.name} dihapus.`);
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
    </>
  );
}
