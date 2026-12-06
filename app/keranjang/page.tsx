"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CartLines, CartTotal } from "@/components/CartLines";
import { newOrderRef, orderCaption, orderMessage, useCart, type OrderForm } from "@/lib/cart";
import { OrderReview } from "@/components/OrderReview";
import { HONEYPOT_FIELD } from "@/lib/orders";
import { fileSlug } from "@/lib/logoImage";
import { orderImage } from "@/lib/orderImage";
import { waLink } from "@/lib/brand";

export default function CartPage() {
  const { lines, items, total, clear, ready } = useCart();
  const [form, setForm] = useState<OrderForm>({ name: "", phone: "", mode: "antar", address: "", note: "" });
  const set = (patch: Partial<OrderForm>) => setForm((f) => ({ ...f, ...patch }));
  // Kode dibuat di browser (bukan saat render server) agar tidak berbeda antara server dan klien.
  const [ref, setRef] = useState("");
  const [sending, setSending] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [trap, setTrap] = useState(""); // kolom umpan: manusia tidak pernah mengisinya
  const [hint, setHint] = useState("");
  useEffect(() => setRef(newOrderRef()), []);

  const message = useMemo(() => orderMessage(items, form, total, ref || undefined), [items, form, total, ref]);
  const valid = form.name.trim().length >= 2 && (form.mode === "ambil" || form.address.trim().length >= 5);

  /** Catat pesanan di dashboard toko (daftar Pesanan). Gagal pun gambar pesanan tetap terkirim ke WhatsApp. */
  const record = () => {
    void fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        ref,
        [HONEYPOT_FIELD]: trap,
        name: form.name,
        phone: form.phone,
        mode: form.mode,
        address: form.address,
        note: form.note,
        items: items.map((i) => ({ slug: i.slug, qty: i.qty })),
      }),
    }).catch(() => undefined);
    setRef(newOrderRef());
  };

  /** Kirim struk PNG langsung ke WhatsApp toko: gambar disalin (atau diunduh), chat toko terbuka dengan teks, lalu pembeli menempel gambarnya. */
  const send = async () => {
    setHint("");
    setSending(true);
    // Tab dibuka lebih dulu (langsung dari klik) supaya tidak diblokir browser; diarahkan ke chat toko setelah gambar siap.
    const tab = window.open("about:blank", "_blank");
    const openChat = (url: string) => {
      if (tab) tab.location.href = url;
      else window.location.href = url;
    };
    try {
      let file: File;
      try {
        file = new File([await orderImage(items, form, total, ref)], `pesanan-${[fileSlug(form.name), ref].filter(Boolean).join("-")}.png`, { type: "image/png" });
      } catch {
        // Gambar gagal dibuat (mis. browser lama): kirim teks seperti sebelumnya.
        record();
        openChat(waLink(message));
        return;
      }
      const caption = orderCaption(items, form, total, ref);
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
        setHint("Gambar pesanan sudah disalin. Di chat WhatsApp toko yang terbuka, tempel gambarnya (tekan lama atau Ctrl+V) lalu kirim.");
      } catch {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        setHint("Gambar pesanan tersimpan. Di chat WhatsApp toko yang terbuka, lampirkan gambar itu lalu kirim.");
      }
      record();
      openChat(waLink(caption));
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="wrap section">
      <h1 style={{ marginBottom: "1.5rem" }}>Keranjang</h1>
      {!ready ? null : lines.length === 0 ? (
        <p className="muted">
          Masih kosong. <Link href="/produk" style={{ color: "var(--red)", fontWeight: 600 }}>Lihat produk</Link>
        </p>
      ) : (
        <div className="checkout">
          <div>
            <CartLines />
            <button type="button" className="link-btn" style={{ marginTop: "1rem" }} onClick={clear}>
              Kosongkan keranjang
            </button>
          </div>
          <form className="form" onSubmit={(e) => e.preventDefault()}>
            <CartTotal />
            {/* Kolom umpan untuk bot pengisi form: di luar layar, tidak bisa difokus, tidak dibaca pembaca layar. */}
            <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
              <label>
                Jangan diisi
                <input name={HONEYPOT_FIELD} value={trap} onChange={(e) => setTrap(e.target.value)} tabIndex={-1} autoComplete="off" data-lpignore="true" data-1p-ignore="true" />
              </label>
            </div>
            <label className="field">
              Nama
              <input value={form.name} onChange={(e) => set({ name: e.target.value })} autoComplete="name" required />
            </label>
            <label className="field">
              No. HP / WhatsApp <small>(opsional)</small>
              <input
                value={form.phone}
                onChange={(e) => set({ phone: e.target.value })}
                inputMode="tel"
                autoComplete="tel"
                placeholder="Contoh: 0812-3456-7890"
              />
            </label>
            <label className="field">
              Ambil atau antar
              <select value={form.mode} onChange={(e) => set({ mode: e.target.value as OrderForm["mode"] })}>
                <option value="antar">Pesan antar</option>
                <option value="ambil">Ambil di toko</option>
              </select>
            </label>
            {form.mode === "antar" ? (
              <label className="field">
                Alamat
                <textarea value={form.address} onChange={(e) => set({ address: e.target.value })} autoComplete="street-address" required />
              </label>
            ) : null}
            <label className="field">
              Catatan
              <textarea value={form.note} onChange={(e) => set({ note: e.target.value })} />
            </label>
            <button type="button" className="btn btn-red btn-block" disabled={!valid || sending} onClick={() => setReviewing(true)}>
              {sending ? "Menyiapkan gambar…" : "Kirim pesanan via WhatsApp"}
            </button>
            <p className="fine">
              {hint ||
                (valid
                  ? "Pesanan dikirim sebagai gambar struk ke WhatsApp. Ongkir dikonfirmasi admin."
                  : `Isi nama${form.mode === "antar" ? " dan alamat antar" : ""} dulu agar pesanan bisa dikirim.`)}
            </p>
          </form>
          {reviewing ? (
            <OrderReview
              items={items}
              form={form}
              total={total}
              onClose={() => setReviewing(false)}
              onConfirm={() => {
                setReviewing(false);
                void send();
              }}
            />
          ) : null}
        </div>
      )}
    </section>
  );
}
