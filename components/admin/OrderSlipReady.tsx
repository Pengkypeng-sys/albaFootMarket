"use client";

import { useState } from "react";
import { formatRp } from "@/data/products";
import { bankText, contact } from "@/lib/brand";
import type { Order } from "@/lib/orders";
import { waNumber } from "./OrdersManager";

/** Pesan WhatsApp ke pembeli: nomor pesanan, perkiraan total, tautan slip, dan rekening (pesanan belum dibayar). */
function slipText(o: Order, url: string | null) {
  const total = o.totalEst > 0 ? `*${formatRp(o.totalEst)}*${o.unpriced ? " (belum termasuk barang yang harganya dikonfirmasi)" : ""}` : "dikonfirmasi admin";
  return [
    `Halo kak${o.name ? ` *${o.name}*` : ""}, pesanan Anda di *${contact.name}* sudah kami catat.`,
    "",
    `No. pesanan: *${o.id}*`,
    `Total: ${total}${o.delivery === "antar" ? " + ongkir (dikonfirmasi admin)" : ""}`,
    "Status: *menunggu pembayaran*",
    ...(url ? ["", `Slip pesanan: ${url}`] : []),
    "",
    bankText(),
    "",
    "Mohon kirim bukti transfer ke chat ini ya kak. Terima kasih.",
  ].join("\n");
}

/** Dialog setelah kasir membuat slip pesanan: tautan slip, salin, dan kirim ke WhatsApp pembeli. */
export function OrderSlipReady({ order, url, onClose }: { order: Order; url: string | null; onClose: () => void }) {
  const [hint, setHint] = useState("");
  const to = waNumber(order.phone);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url ?? "");
      setHint("Tautan disalin.");
    } catch {
      setHint("Gagal menyalin. Pilih dan salin tautannya secara manual.");
    }
  };

  return (
    <div className="rc-bg" onClick={onClose} role="presentation">
      <div className="rc-wrap cf-wrap" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Slip pesanan dibuat">
        <div className="cf-card">
          <h3>Slip pesanan dibuat</h3>
          <p className="cf-buyer">
            No. <b>{order.id}</b> · {order.name}
          </p>
          <p className="cf-note">Status menunggu pembayaran. Stok belum berkurang. Saat pembeli membayar, buka tab Pesanan lalu tekan Proses untuk menjadikannya transaksi.</p>
          {url ? (
            <label className="field">
              Tautan slip untuk pembeli
              <input value={url} readOnly onFocus={(e) => e.currentTarget.select()} />
            </label>
          ) : (
            <p className="adm-warn">Gambar slip gagal diunggah. Pesanan tetap tercatat di tab Pesanan; pesan WhatsApp dikirim tanpa tautan.</p>
          )}
          {hint ? <p className="cf-note">{hint}</p> : null}
          {!order.phone ? <p className="adm-warn">Nomor HP kosong. Pesan akan dibuka tanpa tujuan; pilih chat pembeli di WhatsApp.</p> : null}
        </div>
        <div className="rc-actions cf-actions">
          <a
            className="btn btn-red"
            href={`https://wa.me/${to}?text=${encodeURIComponent(slipText(order, url))}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Kirim WhatsApp
          </a>
          {url ? (
            <button className="btn" type="button" onClick={copy}>
              Salin tautan
            </button>
          ) : null}
          <button className="btn" type="button" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
