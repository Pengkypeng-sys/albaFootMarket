"use client";

import { useState } from "react";
import { formatRp } from "@/data/products";
import { PAYMENTS } from "@/lib/payments";
import { isBlank } from "@/lib/blank";
import { formatDue, type Delivery, type SaleItem } from "@/lib/sales";

/** Satu baris data pembeli. Kosong ditandai "Kosong" (kuning); `warn` = kosong di sini kemungkinan kelalaian, jadi lebih mencolok. */
function Row({ label, value, hint, warn }: { label: string; value: string; hint?: string; warn?: boolean }) {
  return (
    <p>
      <span>{label}</span>
      {isBlank(value) ? (
        <b className="mark-empty" data-warn={warn ? "true" : undefined}>
          Kosong{hint ? ` · ${hint}` : ""}
        </b>
      ) : (
        <b>{value}</b>
      )}
    </p>
  );
}

type Props = {
  items: SaleItem[];
  buyer: string;
  phone: string;
  delivery: Delivery;
  address: string;
  pay: string;
  onPay: (method: string) => void;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  dp: number;
  paidNow: number;
  owedLater: number;
  /** Jatuh tempo (YYYY-MM-DD) bila sisanya jadi piutang pelanggan bertempo; kosong bila tidak ada. */
  dueDate: string;
  received: number;
  change: number;
  hasQr: boolean;
  saving: boolean;
  onShowQr: () => void;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Langkah terakhir sebelum transaksi disimpan: periksa ringkasan, pilih metode bayar, dan pastikan uang non-tunai sudah masuk. */
export function ConfirmSale(p: Props) {
  const cash = p.pay === "Tunai";
  const needsCheck = !cash && p.paidNow > 0;
  const [received, setReceived] = useState(false);
  const [checked, setChecked] = useState(false);
  const blocked = !checked || (needsCheck && !received);

  return (
    <div className="rc-bg" onClick={p.saving ? undefined : p.onCancel} role="presentation">
      <div className="rc-wrap cf-wrap" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Konfirmasi transaksi">
        <div className="cf-card">
          <h3>Konfirmasi transaksi</h3>

          {/* Data pembeli: yang kosong diberi tanda supaya tidak terlewat (mis. antar tanpa alamat atau ongkir). */}
          <div className="cf-sum cf-data">
            <Row label="Pembeli" value={p.buyer} hint="pembeli umum" />
            <Row label="No. HP" value={p.phone} />
            <Row label="Pengambilan" value={p.delivery === "antar" ? "Antar" : p.delivery === "ambil" ? "Ambil di toko" : "Beli di toko"} />
            {p.delivery === "antar" ? <Row label="Alamat antar" value={p.address} warn /> : null}
            {p.delivery === "antar" && p.shipping === 0 ? <Row label="Ongkir" value="" hint="tanpa ongkir" warn /> : null}
          </div>

          <ul className="cf-items">
            {p.items.map((i) => (
              <li key={i.slug}>
                <span>
                  {i.qty}× {i.name}
                  {i.manual ? <small className="mark-empty" data-warn="true" style={{ marginLeft: "0.4rem" }}>harga manual {formatRp(i.price)}</small> : null}
                </span>
                <b>{formatRp(i.qty * i.price)}</b>
              </li>
            ))}
          </ul>

          <div className="cf-sum">
            {p.discount > 0 || p.shipping > 0 ? (
              <p><span>Subtotal barang</span><span>{formatRp(p.subtotal)}</span></p>
            ) : null}
            {p.discount > 0 ? <p><span>Potongan</span><span>−{formatRp(p.discount)}</span></p> : null}
            {p.shipping > 0 ? <p><span>Ongkir</span><span>+{formatRp(p.shipping)}</span></p> : null}
            <p className="cf-total"><span>Total</span><b>{formatRp(p.total)}</b></p>
            {p.dp > 0 ? <p><span>DP sudah diterima</span><span>{formatRp(p.dp)}</span></p> : null}
            {p.owedLater > 0 ? <p className="cf-owe"><span>Jadi piutang</span><b>{formatRp(p.owedLater)}</b></p> : null}
            {p.owedLater > 0 && p.dueDate ? <p className="cf-owe"><span>Jatuh tempo</span><b>{formatDue(p.dueDate)}</b></p> : null}
          </div>

          <div className="cf-pay">
            <span className="cf-label">Metode bayar</span>
            <div className="adm-seg" role="radiogroup" aria-label="Metode bayar">
              {PAYMENTS.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={p.pay === m}
                  onClick={() => {
                    p.onPay(m);
                    setReceived(false);
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {p.paidNow === 0 ? (
            <p className="cf-note">Belum ada pembayaran. Seluruh tagihan dicatat sebagai piutang.</p>
          ) : cash ? (
            <p className="cf-note">
              Dibayar tunai {formatRp(p.paidNow)}
              {p.received > 0 ? ` · diterima ${formatRp(p.received)} · kembalian ${formatRp(p.change)}` : ""}
            </p>
          ) : (
            <>
              {p.pay === "QRIS" && p.hasQr ? (
                <button className="btn btn-sm" type="button" onClick={p.onShowQr}>
                  Tampilkan QR toko
                </button>
              ) : null}
              <label className="adm-check cf-check">
                <input type="checkbox" checked={received} onChange={(e) => setReceived(e.target.checked)} />
                <span>
                  Uang {formatRp(p.paidNow)} sudah masuk lewat {p.pay}
                </span>
              </label>
            </>
          )}
          <label className="adm-check cf-check">
            <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <span>Saya sudah memeriksa barang, jumlah, dan total di atas dan sudah benar</span>
          </label>
        </div>

        <div className="rc-actions cf-actions">
          <button className="btn btn-red" type="button" disabled={blocked || p.saving} onClick={p.onConfirm}>
            {p.saving ? "Menyimpan…" : "Simpan transaksi"}
          </button>
          <button className="btn" type="button" disabled={p.saving} onClick={p.onCancel}>
            Kembali
          </button>
        </div>
      </div>
    </div>
  );
}
