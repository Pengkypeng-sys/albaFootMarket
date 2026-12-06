"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { ABOUT_LIMITS, type About } from "@/lib/about";
import { useConfirm } from "./Confirm";

type Loaded = { about: About; custom: boolean };

/** Pemilik mengisi halaman "Tentang kami". Sebelum diisi, website menampilkan contoh. */
export function AboutEditor() {
  const ask = useConfirm();
  const [form, setForm] = useState<About | null>(null);
  const [custom, setCustom] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<Loaded>("/api/about")
      .then((d) => {
        setForm(d.about);
        setCustom(d.custom);
      })
      .catch((err) => setMsg({ ok: false, text: err instanceof Error ? err.message : "Gagal memuat." }));
  }, []);

  if (!form) return <div className="dash-card">{msg ? <p className="um-msg" data-ok={false}>{msg.text}</p> : <p className="muted">Memuat…</p>}</div>;

  const set = (patch: Partial<About>) => setForm((f) => (f ? { ...f, ...patch } : f));
  const setValue = (i: number, patch: Partial<About["values"][number]>) => set({ values: form.values.map((v, n) => (n === i ? { ...v, ...patch } : v)) });

  const submit = async (action: () => Promise<Loaded>, done: string) => {
    setBusy(true);
    try {
      const d = await action();
      setForm(d.about);
      setCustom(d.custom);
      setMsg({ ok: true, text: done });
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Gagal menyimpan." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dash-card">
      <h3>Tentang toko</h3>
      <p className="muted" style={{ margin: "0 0 1rem" }}>
        {custom
          ? "Halaman Tentang di website memakai tulisan Anda di bawah."
          : "Halaman Tentang di website sekarang memakai CONTOH tulisan dari pengembang. Ganti dengan cerita toko Anda, lalu Simpan."}{" "}
        <Link href="/tentang" target="_blank" style={{ color: "var(--red)", fontWeight: 600 }}>
          Lihat halamannya
        </Link>
      </p>

      <form
        className="um-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const picked = await ask({
            title: "Simpan halaman Tentang?",
            lines: [
              ["Judul", form.title],
              ["Kalimat pembuka", form.intro || "-"],
              ["Cerita toko", `${form.story.length} huruf, ${form.story.split(/\n\s*\n/).filter(Boolean).length} paragraf`],
              ["Keunggulan", form.values.filter((v) => v.title.trim()).map((v) => v.title.trim()).join(", ") || "-"],
              "Halaman Tentang di website langsung berubah dan bisa dibaca pengunjung.",
            ],
            confirmLabel: "Simpan",
          });
          if (picked !== null) void submit(() => api<Loaded>("/api/about", { method: "PUT", json: form }), "Tersimpan. Halaman Tentang di website sudah berubah.");
        }}
      >
        <label className="field" style={{ gridColumn: "1 / -1" }}>
          <span>Judul</span>
          <input value={form.title} maxLength={ABOUT_LIMITS.title} onChange={(e) => set({ title: e.target.value })} required />
        </label>
        <label className="field" style={{ gridColumn: "1 / -1" }}>
          <span>Kalimat pembuka (singkat)</span>
          <textarea rows={2} value={form.intro} maxLength={ABOUT_LIMITS.intro} onChange={(e) => set({ intro: e.target.value })} />
        </label>
        <label className="field" style={{ gridColumn: "1 / -1" }}>
          <span>Cerita toko (pisahkan paragraf dengan baris kosong)</span>
          <textarea rows={10} value={form.story} maxLength={ABOUT_LIMITS.story} onChange={(e) => set({ story: e.target.value })} />
        </label>

        <div style={{ gridColumn: "1 / -1" }}>
          <h4 style={{ margin: "0.4rem 0 0.6rem" }}>Keunggulan toko (maksimal {ABOUT_LIMITS.values})</h4>
          {form.values.map((v, i) => (
            <div key={i} className="um-form" style={{ marginBottom: "0.6rem" }}>
              <label className="field">
                <span>Judul</span>
                <input value={v.title} maxLength={ABOUT_LIMITS.valueTitle} onChange={(e) => setValue(i, { title: e.target.value })} />
              </label>
              <label className="field">
                <span>Keterangan</span>
                <input value={v.text} maxLength={ABOUT_LIMITS.valueText} onChange={(e) => setValue(i, { text: e.target.value })} />
              </label>
              <button type="button" className="link-btn pm-del-btn" onClick={() => set({ values: form.values.filter((_, n) => n !== i) })}>
                Hapus
              </button>
            </div>
          ))}
          {form.values.length < ABOUT_LIMITS.values ? (
            <button type="button" className="btn btn-sm" onClick={() => set({ values: [...form.values, { title: "", text: "" }] })}>
              + Tambah keunggulan
            </button>
          ) : null}
        </div>

        <div className="um-actions" style={{ gridColumn: "1 / -1" }}>
          <button type="submit" className="btn btn-red" disabled={busy}>
            Simpan
          </button>
          {custom ? (
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={async () => {
                const picked = await ask({
                  title: "Kembalikan Tentang ke contoh?",
                  lines: ["Tulisan Anda di halaman Tentang akan hilang dan diganti contoh dari pengembang."],
                  confirmLabel: "Kembalikan ke contoh",
                  danger: true,
                });
                if (picked !== null) void submit(() => api<Loaded>("/api/about", { method: "PUT", json: { reset: true } }), "Dikembalikan ke contoh.");
              }}
            >
              Kembalikan ke contoh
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
      <p className="fine">Alamat, jam buka, dan layanan di halaman Tentang diambil dari data toko, bukan dari form ini.</p>
    </div>
  );
}
