"use client";

import { useEffect, useState } from "react";
import { formatRp } from "@/data/products";
import { bankText, contact } from "@/lib/brand";
import { waNumber } from "./OrdersManager";
import { fileSlug, uploadSlip } from "@/lib/logoImage";
import { saleImage } from "@/lib/receiptImage";
import { changeOf, formatDue, goodsOf, owed, type Sale } from "@/lib/sales";
import { Icon, type IconName } from "./icons";

const fmtDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
export const formatWaktu = (iso: string) => `${fmtDate.format(new Date(iso))} WIB`;

/** Teks kuitansi untuk dikirim lewat WhatsApp. */
export function receiptText(s: Sale): string {
  const rows = s.items.map((i) => `${i.name}${i.pack ? ` (${i.pack})` : ""}\n  ${i.qty} x ${formatRp(i.price)} = ${formatRp(i.qty * i.price)}`);
  const left = owed(s);
  return [
    `*Kuitansi ${contact.name}*`,
    `No: ${s.id}`,
    formatWaktu(s.at),
    s.buyer ? `Pelanggan: ${s.buyer}` : "",
    s.status === "batal" ? `*DIBATALKAN*${s.cancelReason ? `: ${s.cancelReason}` : ""}` : "",
    "",
    ...rows,
    "",
    s.discount > 0 || s.shipping > 0 ? `Subtotal barang: ${formatRp(goodsOf(s) + s.discount)}` : "",
    s.discount > 0 ? `Potongan: ${formatRp(s.discount)}` : "",
    s.shipping > 0 ? `Ongkir: ${formatRp(s.shipping)}` : "",
    `*Total: ${formatRp(s.total)}*`,
    ...s.payments.map((p) => `Dibayar ${formatRp(p.amount)} (${p.method})`),
    left > 0 ? `*Sisa tagihan: ${formatRp(left)}*${s.dueDate ? ` (jatuh tempo ${formatDue(s.dueDate)})` : ""}` : "",
    s.note ? `Catatan: ${s.note}` : "",
    "",
    s.by ? `Dilayani oleh ${s.by}` : "",
    left > 0 ? `\n${bankText()}` : "",
    "Terima kasih sudah berbelanja.",
  ]
    .filter((l, i, a) => l !== "" || a[i - 1] !== "")
    .join("\n");
}

/** Teks kuitansi ringkas di WhatsApp: sapaan, ringkasan, tautan kuitansi PNG, dan rekening bila masih ada tagihan. */
export function receiptCaption(s: Sale, slipUrl?: string | null): string {
  const left = owed(s);
  const sapa = s.buyer ? `Halo kak *${s.buyer}*` : "Halo kak";
  if (s.status === "batal") {
    return [
      `${sapa}, transaksi *${s.id}* di *${contact.name}* telah *dibatalkan*.${s.cancelReason ? `\nAlasan: ${s.cancelReason}` : ""}`,
      ...(slipUrl ? ["", `Kuitansi: ${slipUrl}`] : []),
      "",
      `Info: ${contact.phone}`,
    ].join("\n");
  }
  return [
    `${sapa}, terima kasih sudah berbelanja di *${contact.name}*.`,
    "",
    `No. *${s.id}* · ${formatWaktu(s.at)}`,
    ...(s.shipping > 0 ? [`Barang: ${formatRp(goodsOf(s))} + Ongkir: ${formatRp(s.shipping)}`] : []),
    left > 0
      ? `Total: *${formatRp(s.total)}* · Sisa tagihan: *${formatRp(left)}*${s.dueDate ? ` · jatuh tempo *${formatDue(s.dueDate)}*` : ""}`
      : `Total: *${formatRp(s.total)}* · *LUNAS*`,
    ...(slipUrl ? ["", `Kuitansi: ${slipUrl}`] : []),
    ...(left > 0 ? ["", bankText(), "", "Mohon kirim bukti transfer ke chat ini ya kak. Terima kasih."] : []),
  ].join("\n");
}

function Info({ icon, label, children }: { icon: IconName; label: string; children: React.ReactNode }) {
  return (
    <div className="inv-info">
      <Icon name={icon} size={22} />
      <div>
        <small>{label}</small>
        <b>{children}</b>
      </div>
    </div>
  );
}

/** Lembar kuitansi + tombol unduh/kirim gambar. */
export function Receipt({ sale, onClose }: { sale: Sale; onClose: () => void }) {
  const left = owed(sale);
  const change = changeOf(sale);
  const cancelled = sale.status === "batal";
  const delivery = sale.delivery === "antar" ? `Diantar${sale.address ? `: ${sale.address}` : ""}` : sale.delivery === "ambil" ? "Ambil di toko" : "";
  const [busy, setBusy] = useState<"png" | "wa" | "share" | null>(null);
  const [hint, setHint] = useState("");
  const [canShare, setCanShare] = useState(false);
  const fileName = `kuitansi-${[fileSlug(sale.buyer ?? ""), sale.id.replace(/[^\w-]+/g, "-")].filter(Boolean).join("-")}.png`;

  useEffect(() => {
    try {
      setCanShare(Boolean(navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] })));
    } catch {
      setCanShare(false);
    }
  }, []);

  const makeFile = async () => new File([await saleImage(sale)], fileName, { type: "image/png" });

  /** Di HP: kirim foto PNG asli + teks sekaligus lewat lembar bagikan WhatsApp. */
  const sharePng = async () => {
    setHint("");
    setBusy("share");
    try {
      const file = await makeFile();
      const slipUrl = await uploadSlip("sale", sale.id, file);
      const caption = receiptCaption(sale, slipUrl);
      await navigator.share({ files: [file], text: caption });
      if (sale.phone) setHint(`Di WhatsApp, pilih chat ${sale.buyer || sale.phone} (${sale.phone}).`);
    } catch (e) {
      if ((e as Error).name !== "AbortError") setHint("Gagal membagikan gambar. Coba Kirim WhatsApp atau Unduh PNG.");
    } finally {
      setBusy(null);
    }
  };

  const download = async () => {
    setHint("");
    setBusy("png");
    try {
      const file = await makeFile();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      setHint("Gambar kuitansi diunduh.");
    } catch {
      setHint("Gambar gagal dibuat. Coba lagi.");
    } finally {
      setBusy(null);
    }
  };

  /** Simpan kuitansi PNG di server, lalu langsung buka chat WhatsApp ke nomor pembeli berisi teks + tautan pratinjau PNG (cukup tekan Kirim). */
  const send = async () => {
    setHint("");
    setBusy("wa");
    const to = waNumber(sale.phone ?? "");
    // Tab dibuka lebih dulu (langsung dari klik) supaya tidak diblokir browser; isinya diarahkan setelah tautan kuitansi siap.
    const tab = window.open("about:blank", "_blank");
    const openChat = (url: string) => {
      if (tab && !tab.closed) tab.location.href = url;
      else window.open(url, "_blank", "noopener,noreferrer");
    };
    try {
      const blob = await saleImage(sale).catch(() => null);
      if (!blob) {
        // Gambar gagal dibuat (mis. browser lama): kirim teks seperti sebelumnya.
        openChat(`https://wa.me/${to}?text=${encodeURIComponent(receiptText(sale))}`);
        setHint("Gambar gagal dibuat; teks kuitansi dibuka di WhatsApp.");
        return;
      }
      const slipUrl = await uploadSlip("sale", sale.id, blob);
      if (slipUrl) {
        const caption = receiptCaption(sale, slipUrl);
        setHint(
          `Chat WhatsApp${to ? ` ke ${sale.buyer || sale.phone}` : ""} dibuka dengan kuitansi PNG dan teks. Tunggu pratinjau gambar muncul lalu tekan Kirim.`,
        );
        openChat(`https://wa.me/${to}?text=${encodeURIComponent(caption)}`);
        return;
      }
      // Cadangan bila unggah gambar gagal: salin/unduh gambar seperti sebelumnya.
      const file = new File([blob], fileName, { type: "image/png" });
      try {
        await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
        setHint(`Gambar kuitansi disalin. Di chat WhatsApp${to ? ` ke ${sale.buyer || sale.phone}` : ""} yang terbuka, tempel (Ctrl+V) lalu kirim.`);
      } catch {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        setHint("Gambar kuitansi tersimpan. Lampirkan gambar itu di chat WhatsApp yang terbuka.");
      }
      openChat(`https://wa.me/${to}?text=${encodeURIComponent(receiptCaption(sale))}`);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rc-bg" onClick={onClose} role="presentation">
      <div className="rc-wrap rc-invoice" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Kuitansi ${sale.id}`}>
        <article className="receipt inv">
          <div className="inv-band" aria-hidden="true" />
          <header className="inv-head">
            <div className="inv-brand">
              {/* eslint-disable-next-line @next/next/no-img-element -- logo statis kecil; ikut tercetak apa adanya */}
              <img src="/logo-mark.png" alt="" width={56} height={56} />
              <h2>{contact.name}</h2>
            </div>
            <p>{contact.addressShort}</p>
            <p>WA {contact.phoneIntl}</p>
          </header>

          <p className="inv-status" data-s={cancelled ? "batal" : left > 0 ? "piutang" : "lunas"}>
            {cancelled ? "Dibatalkan" : left > 0 ? "Belum lunas" : "Lunas"}
          </p>
          {cancelled && sale.cancelReason ? <p className="inv-cancel">Alasan: {sale.cancelReason}</p> : null}

          <section className="inv-card">
            <Info icon="calendar" label="Dibeli pada">{formatWaktu(sale.at)}</Info>
            <Info icon="receipt" label="Nomor kuitansi">{sale.id}</Info>
            {sale.buyer || sale.phone ? (
              <Info icon="users" label="Pelanggan">
                {sale.buyer || sale.phone}
                {sale.buyer && sale.phone ? <span> · {sale.phone}</span> : null}
              </Info>
            ) : null}
            {delivery ? <Info icon="store" label="Pengambilan">{delivery}</Info> : null}
            {!cancelled && left > 0 && sale.dueDate ? <Info icon="calendar" label="Jatuh tempo">{formatDue(sale.dueDate)}</Info> : null}
          </section>

          <ul className="inv-items">
            {sale.items.map((i) => (
              <li key={i.slug}>
                <em>{i.qty}×</em>
                <span>
                  <b>{i.name}</b>
                  <small>{[i.pack, formatRp(i.price)].filter(Boolean).join(" · ")}</small>
                </span>
                <strong>{formatRp(i.qty * i.price)}</strong>
              </li>
            ))}
          </ul>

          <div className="inv-sum">
            <p><span>{sale.shipping > 0 ? "Subtotal barang" : "Subtotal"}</span><span>{formatRp(goodsOf(sale) + sale.discount)}</span></p>
            {sale.discount > 0 ? <p><span>Potongan</span><span>−{formatRp(sale.discount)}</span></p> : null}
            {sale.shipping > 0 ? <p><span>Ongkir</span><span>+{formatRp(sale.shipping)}</span></p> : null}
            <p className="inv-grand"><span>Grand Total</span><span>{formatRp(sale.total)}</span></p>
          </div>

          {!cancelled ? (
            <div className="inv-pay" data-owed={left > 0}>
              <span className="inv-pay-ico"><Icon name={left > 0 ? "alert" : "check"} size={20} /></span>
              <small>{left > 0 ? "Sisa tagihan" : `Lunas · ${sale.pay}`}</small>
              <b>{formatRp(left > 0 ? left : sale.total)}</b>
            </div>
          ) : null}

          <section className="inv-box">
            <p><small>Total dibayar</small><b>{formatRp(sale.paid)}</b></p>
            <p><small>Sisa tagihan</small><b>{formatRp(left)}</b></p>
            {sale.received > 0 ? (
              <>
                <p><small>Uang diterima</small><b>{formatRp(sale.received)}</b></p>
                <p><small>Kembalian</small><b>{formatRp(change)}</b></p>
              </>
            ) : null}
          </section>

          {sale.payments.length > 1 ? (
            <ul className="inv-history">
              {sale.payments.map((p, n) => (
                <li key={n}>
                  <span>{p.method}{p.note ? ` · ${p.note}` : ""}</span>
                  <span>{formatRp(p.amount)}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {sale.note ? <p className="inv-note">Catatan: {sale.note}</p> : null}
          {sale.by ? <p className="inv-by">Dilayani oleh <b>{sale.by}</b></p> : null}
          <footer className="inv-foot">
            <b>Terima kasih sudah berbelanja!</b>
            <span>{contact.name} · {contact.company} © {new Date().getFullYear()}</span>
          </footer>
        </article>
        <div className="rc-actions">
          <button className="btn btn-red" type="button" onClick={download} disabled={busy !== null}>
            {busy === "png" ? "Menyiapkan gambar…" : "Unduh PNG"}
          </button>
          <button className="btn" type="button" onClick={send} disabled={busy !== null}>
            {busy === "wa" ? "Menyiapkan…" : "Kirim WhatsApp"}
          </button>
          {canShare ? (
            <button className="btn" type="button" onClick={sharePng} disabled={busy !== null}>
              {busy === "share" ? "Menyiapkan…" : "Bagikan PNG"}
            </button>
          ) : null}
          <button className="btn" type="button" onClick={onClose}>
            Tutup
          </button>
        </div>
        {hint ? <p className="rc-hint" role="status">{hint}</p> : null}
      </div>
    </div>
  );
}
