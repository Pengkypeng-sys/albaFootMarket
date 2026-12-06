"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CartLines, CartTotal } from "@/components/CartLines";
import { newOrderRef, orderCaption, orderMessage, useCart, type OrderForm } from "@/lib/cart";
import { OrderReview } from "@/components/OrderReview";
import { HONEYPOT_FIELD } from "@/lib/orders";
import { fileSlug, uploadSlip } from "@/lib/logoImage";
import { orderImage } from "@/lib/orderImage";
import { waLink } from "@/lib/brand";

export default function CartPage() {
  const router = useRouter();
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

  /** Catat pesanan di dashboard toko (daftar Pesanan). Mengembalikan true bila berhasil tersimpan di server. */
  const record = async (currentRef: string): Promise<boolean> => {
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          ref: currentRef,
          [HONEYPOT_FIELD]: trap,
          name: form.name,
          phone: form.phone,
          mode: form.mode,
          address: form.address,
          note: form.note,
          items: items.map((i) => ({ slug: i.slug, qty: i.qty })),
        }),
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      setRef(newOrderRef());
    }
  };

  /** Simpan struk PNG di server, lalu langsung buka chat WhatsApp toko berisi teks + tautan pratinjau PNG (cukup tekan Kirim). */
  const send = async () => {
    setHint("");
    setSending(true);
    const currentRef = ref || newOrderRef();
    // Tab dibuka lebih dulu (langsung dari klik) supaya tidak diblokir browser; diarahkan ke chat toko setelah tautan struk siap.
    const tab = window.open("about:blank", "_blank");
    const openChat = (url: string) => {
      if (tab && !tab.closed) tab.location.href = url;
      else window.location.href = url;
    };
    try {
      const [recorded, blob] = await Promise.all([
        record(currentRef),
        orderImage(items, form, total, currentRef).catch(() => null),
      ]);
      if (!blob) {
        // Gambar gagal dibuat (mis. browser lama): kirim teks seperti sebelumnya.
        openChat(waLink(message));
        return;
      }
      const slipUrl = recorded ? await uploadSlip("order", currentRef, blob) : null;
      if (slipUrl) {
        setHint("Chat WhatsApp toko dibuka dengan struk PNG dan teks pesanan. Tunggu pratinjau gambar muncul lalu tekan Kirim.");
        openChat(waLink(orderCaption(items, form, total, currentRef, slipUrl)));
        if (tab && !tab.closed) {
          clear();
          router.push(new URL(slipUrl).pathname);
        }
        return;
      }
      // Cadangan bila unggah gambar gagal (mis. offline): salin/unduh gambar seperti sebelumnya agar tetap bisa pesan.
      const file = new File([blob], `pesanan-${[fileSlug(form.name), currentRef].filter(Boolean).join("-")}.png`, { type: "image/png" });
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
        setHint("Gambar pesanan disalin. Di chat WhatsApp toko yang terbuka, tempel (Ctrl+V) lalu kirim.");
      } catch {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        setHint("Gambar pesanan tersimpan. Di chat WhatsApp toko yang terbuka, lampirkan gambar itu lalu kirim.");
      }
      openChat(waLink(orderCaption(items, form, total, currentRef)));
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
