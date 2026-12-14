"use client";

import { useEffect, useState } from "react";
import { formatRp } from "@/data/products";
import { bankText, contact } from "@/lib/brand";
import type { Order } from "@/lib/orders";
import { fileSlug } from "@/lib/logoImage";
import { waNumber } from "./OrdersManager";

/** Pesan WhatsApp ke pembeli: nomor pesanan, perkiraan total, tautan slip, dan rekening (pesanan belum dibayar). */
function slipText(o: Order, url: string | null) {
  const total = o.totalEst > 0 ? `*${formatRp(o.totalEst)}*${o.unpriced ? " (belum termasuk barang yang harganya dikonfirmasi)" : ""}` : "dikonfirmasi admin";
  return [
    `Halo kak${o.name ? ` *${o.name}*` : ""}, pesanan Anda di *${contact.name}* sudah kami catat.`,
    "",
    `No. pesanan: *${o.id}*`,
    ...(o.discount > 0 ? [`Subtotal: ${formatRp(o.totalEst + o.discount)} · Potongan: ${formatRp(o.discount)}`] : []),
    `Total: ${total}${o.delivery === "antar" ? " + ongkir (dikonfirmasi admin)" : ""}`,
    "Status: *menunggu pembayaran*",
    ...(url ? ["", `Slip pesanan: ${url}`] : []),
    "",
    bankText(),
    "",
    "Mohon kirim bukti transfer ke chat ini ya kak. Terima kasih.",
  ].join("\n");
}

/** Dialog setelah kasir membuat slip pesanan: gambar PNG slip untuk dikirim ke WhatsApp pembeli, plus tautan slip. */
export function OrderSlipReady({ order, url, blob, onClose }: { order: Order; url: string | null; blob: Blob | null; onClose: () => void }) {
  const [hint, setHint] = useState("");
  const [canShare, setCanShare] = useState(false);
  const to = waNumber(order.phone);
  const chat = `https://wa.me/${to}?text=${encodeURIComponent(slipText(order, url))}`;
  const file = blob ? new File([blob], `pesanan-${[fileSlug(order.name), order.ref ?? order.id].filter(Boolean).join("-")}.png`, { type: "image/png" }) : null;

  useEffect(() => {
    try {
      setCanShare(Boolean(navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] })));
    } catch {
      setCanShare(false);
    }
  }, []);

  const download = () => {
    if (!file) return;
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  /** HP: kirim gambar PNG asli + teks lewat lembar bagikan. Komputer: unduh PNG, buka chat pembeli, lalu lampirkan gambarnya. */
  const send = async () => {
    setHint("");
    if (file && canShare) {
      try {
        await navigator.share({ files: [file], text: slipText(order, url) });
        if (order.phone) setHint(`Di WhatsApp, pilih chat ${order.name} (${order.phone}).`);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setHint("Gagal membagikan gambar. Coba Unduh PNG.");
      }
      return;
    }
    if (file) {
      download();
      setHint("Gambar slip diunduh. Lampirkan gambar itu di chat WhatsApp yang terbuka.");
    }
    window.open(chat, "_blank", "noopener,noreferrer");
  };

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
          <button className="btn btn-red" type="button" onClick={send}>
            Kirim WhatsApp{file ? " (PNG)" : ""}
          </button>
          {file ? (
            <button className="btn" type="button" onClick={download}>
              Unduh PNG
            </button>
          ) : null}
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
