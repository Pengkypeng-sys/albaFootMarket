"use client";

import { useEffect, useState } from "react";
import { formatRp } from "@/data/products";
import { isBlank } from "@/lib/blank";
import type { CartItem, OrderForm } from "@/lib/cart";

/** Isi data pembeli; kosong diberi tanda ("Belum diisi"), `warn` bila kosongnya kemungkinan kelalaian. */
function Val({ v, warn }: { v: string; warn?: boolean }) {
  return <dd>{isBlank(v) ? <span className="mark-empty" data-warn={warn ? "true" : undefined}>Belum diisi</span> : v}</dd>;
}

/**
 * Langkah terakhir pembeli: periksa barang, total, dan data diri, lalu centang sebelum pesanan dikirim ke WhatsApp,
 * supaya salah ketik nama, alamat, atau jumlah ketahuan sebelum terkirim.
 */
export function OrderReview({
  items,
  form,
  total,
  onConfirm,
  onClose,
}: {
  items: CartItem[];
  form: OrderForm;
  total: { sum: number; unpriced: number };
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="vmodal-backdrop" onClick={onClose} role="presentation">
      <form
        className="vmodal-card rv-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rv-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (checked) onConfirm();
        }}
      >
        <h3 id="rv-title" className="rv-title">
          Periksa pesanan Anda
        </h3>

        <ul className="rv-items">
          {items.map(({ product: p, qty, subtotal }) => (
            <li key={p.slug}>
              <span>
                {qty}× {p.name}
                {p.pack ? <small> ({p.pack})</small> : null}
              </span>
              <b>{subtotal === undefined ? "harga dikonfirmasi" : formatRp(subtotal)}</b>
            </li>
          ))}
        </ul>
        <p className="rv-total">
          <span>Total</span>
          <b>{formatRp(total.sum)}</b>
        </p>
        {total.unpriced ? <p className="fine">+ {total.unpriced} barang belum ada harga; admin menginformasikannya lewat WhatsApp.</p> : null}

        <dl className="rv-data">
          <dt>Nama</dt>
          <Val v={form.name.trim()} />
          <dt>No. HP</dt>
          <Val v={form.phone.trim()} warn />
          <dt>Diterima</dt>
          <dd>{form.mode === "ambil" ? "Ambil di toko" : "Diantar"}</dd>
          {form.mode === "antar" ? (
            <>
              <dt>Alamat</dt>
              <Val v={form.address.trim()} warn />
            </>
          ) : null}
          <dt>Catatan</dt>
          <Val v={form.note.trim()} />
        </dl>
        {!form.phone.trim() ? <p className="fine">Nomor HP kosong. Admin hanya bisa membalas lewat chat WhatsApp ini.</p> : null}

        <label className="rv-check">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} autoFocus />
          <span>Saya sudah memeriksa pesanan dan data saya sudah benar</span>
        </label>

        <div className="rv-actions">
          <button className="btn btn-red btn-block" type="submit" disabled={!checked}>
            Buat pesanan & lihat kuitansi
          </button>
          <button className="btn btn-block" type="button" onClick={onClose}>
            Kembali, ubah dulu
          </button>
        </div>
      </form>
    </div>
  );
}
