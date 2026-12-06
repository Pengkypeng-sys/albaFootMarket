"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatRp } from "@/data/products";
import { banks, bankText, contact, waLink } from "@/lib/brand";
import { orderSlipImage, type OrderSlipSnapshot } from "@/lib/orderImage";
import type { OrderStatus } from "@/lib/orders";

export type LiveOrderState = {
  kind: "order";
  status: OrderStatus;
  pickupDate: string;
  deposit: number;
};

export type LiveSaleState = {
  kind: "sale";
  status: "lunas" | "piutang" | "batal";
  owed: number;
};

export type LiveSlipState = LiveOrderState | LiveSaleState;

const POLL_MS = 4000;

const stageDetail: Record<OrderStatus, string> = {
  baru: "Pesanan sudah masuk ke Alba Food Market. Halaman ini akan otomatis berubah menjadi Terkonfirmasi setelah admin mengonfirmasi pesanan.",
  diproses: "Pesanan sudah dikonfirmasi dan sedang disiapkan oleh toko.",
  siap: "Pesanan sudah dikonfirmasi dan siap diambil atau dikirim.",
  dikirim: "Pesanan sudah dikonfirmasi dan sedang dalam pengiriman.",
  selesai: "Pesanan sudah selesai. Terima kasih telah berbelanja di Alba Food Market!",
  batal: "Pesanan ini telah dibatalkan. Hubungi WhatsApp toko bila ada pertanyaan.",
};

function buildOrderWaText(order: OrderSlipSnapshot, status: OrderStatus, slipUrl: string): string {
  const rows = order.items.map(
    (it) => `• ${it.qty}× ${it.name}${it.price !== undefined ? ` — ${formatRp(it.price * it.qty)}` : ""}`,
  );
  return [
    `Halo *${contact.name}* 👋`,
    "",
    `Saya *${order.name || "pembeli"}* ingin mengonfirmasi pesanan.${status !== "baru" ? "" : " Struk PNG terlampir."}`,
    `🖼️ Halaman kuitansi:\n${slipUrl}`,
    "",
    `🧾 No. pesanan: *${order.ref}*`,
    ...rows,
    `💰 Total: ${order.totalEst === 0 && order.unpriced ? "*Menunggu konfirmasi admin*" : `*${formatRp(order.totalEst)}*${order.unpriced ? ` (+ ${order.unpriced} item harga dikonfirmasi)` : ""}`}`,
    `📍 ${order.delivery === "ambil" ? "Ambil di toko" : `Diantar${order.address ? `: ${order.address}` : ""}`}`,
    ...(order.note ? [`📝 Catatan: ${order.note}`] : []),
    "",
    bankText(),
    "",
    "Mohon dikonfirmasi stok dan ongkirnya ya. Terima kasih 🙏",
  ].join("\n");
}

export function SlipView({
  id,
  title,
  filename,
  width,
  height,
  initial,
  orderData,
}: {
  id: string;
  title: string;
  filename: string;
  width: number;
  height: number;
  initial: LiveSlipState;
  orderData?: OrderSlipSnapshot;
}) {
  const [live, setLive] = useState<LiveSlipState>(initial);
  const [dynamicBlob, setDynamicBlob] = useState<Blob | null>(null);
  const [dynamicUrl, setDynamicUrl] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [hint, setHint] = useState("");
  const [copiedBank, setCopiedBank] = useState<string | null>(null);
  const [pageUrl, setPageUrl] = useState("");

  const copyRek = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = num;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopiedBank(num);
    setTimeout(() => setCopiedBank((cur) => (cur === num ? null : cur)), 2000);
  };

  useEffect(() => {
    setPageUrl(`${window.location.origin}/struk/${id}`);
  }, [id]);

  const serverImg = `/api/slips/${id}`;
  const isTerminal =
    live.kind === "order"
      ? live.status === "selesai" || live.status === "batal"
      : live.status === "lunas" || live.status === "batal";

  // Cek status terbaru setiap 4 detik (dan langsung saat tab kembali aktif) selama belum selesai/batal.
  useEffect(() => {
    if (isTerminal) return;
    let stop = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/slips/${id}/status`, { cache: "no-store" });
        if (!res.ok || stop) return;
        const data = (await res.json()) as Partial<LiveOrderState> | Partial<LiveSaleState>;
        if (data.kind === "order" && data.status) {
          setLive({
            kind: "order",
            status: data.status,
            pickupDate: data.pickupDate ?? "",
            deposit: data.deposit ?? 0,
          });
        } else if (data.kind === "sale" && data.status) {
          setLive({
            kind: "sale",
            status: data.status,
            owed: data.owed ?? 0,
          });
        }
      } catch {
        /* abaikan gangguan jaringan sementara */
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    const timer = setInterval(onVisible, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      stop = true;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [id, isTerminal]);

  // Bila status pesanan berubah dari "baru" (jadi Terkonfirmasi atau Dibatalkan), gambar struk PNG ikut diperbarui.
  useEffect(() => {
    if (live.kind !== "order" || !orderData || live.status === "baru") {
      setDynamicBlob(null);
      setDynamicUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      return;
    }
    let cancelled = false;
    let created: string | null = null;
    void orderSlipImage(orderData, live.status)
      .then((blob) => {
        if (cancelled) return;
        created = URL.createObjectURL(blob);
        setDynamicBlob(blob);
        setDynamicUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return created;
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [live.kind, live.status, orderData]);

  const imgSrc = dynamicUrl ?? serverImg;
  const downloadHref = dynamicUrl ?? `${serverImg}?download=1`;
  const waText =
    live.kind === "order" && orderData
      ? buildOrderWaText(orderData, live.status, pageUrl || `https://albafootmarket.vercel.app/struk/${id}`)
      : `Halo ${contact.name}, saya ingin menanyakan ${title}.\n${pageUrl || `https://albafootmarket.vercel.app/struk/${id}`}`;

  /** Kirim gambar PNG asli + teks ke WhatsApp; halaman kuitansi ini tetap terbuka di browser. */
  const shareToWa = async () => {
    setHint("");
    setSharing(true);
    try {
      const blob = dynamicBlob ?? (await fetch(serverImg).then((r) => (r.ok ? r.blob() : null)).catch(() => null));
      if (blob) {
        const file = new File([blob], filename, { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({ files: [file], text: waText });
            setHint(`Pilih WhatsApp lalu chat ${contact.name} (${contact.phone}). Setelah terkirim, kembali ke halaman ini untuk memantau konfirmasi.`);
            return;
          } catch (e) {
            if ((e as Error).name === "AbortError") return;
          }
        }
        // Komputer / browser tanpa lembar bagikan file: salin PNG (atau unduh) lalu buka chat WA toko di tab baru.
        try {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": file })]);
          setHint("Gambar struk PNG sudah disalin. Di tab WhatsApp yang terbuka, tempel (Ctrl+V) lalu kirim.");
        } catch {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(file);
          a.download = file.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
          setHint("Gambar struk PNG diunduh. Lampirkan di chat WhatsApp yang terbuka lalu kirim.");
        }
      }
      window.open(waLink(waText), "_blank", "noopener,noreferrer");
    } finally {
      setSharing(false);
    }
  };

  const banner =
    live.kind === "order"
      ? live.status === "baru"
        ? { tone: "wait" as const, heading: "Menunggu konfirmasi", text: stageDetail.baru }
        : live.status === "batal"
          ? { tone: "cancel" as const, heading: "Dibatalkan", text: stageDetail.batal }
          : { tone: "ok" as const, heading: "Terkonfirmasi", text: stageDetail[live.status] }
      : live.status === "lunas"
        ? { tone: "ok" as const, heading: "Lunas", text: "Pembayaran telah diterima penuh. Terima kasih sudah berbelanja!" }
        : live.status === "batal"
          ? { tone: "cancel" as const, heading: "Dibatalkan", text: "Transaksi ini telah dibatalkan." }
          : { tone: "wait" as const, heading: "Belum lunas", text: `Sisa tagihan ${formatRp(live.owed)}.` };

  const extras: string[] = [];
  if (live.kind === "order") {
    if (live.pickupDate) extras.push(`Jadwal ambil/kirim: ${live.pickupDate}`);
    if (live.deposit > 0) extras.push(`DP tercatat: ${formatRp(live.deposit)}`);
  }

  return (
    <section className="wrap section slip-page">
      <div className="slip-banner" data-tone={banner.tone} role="status" aria-live="polite">
        <div className="slip-banner-head">
          <span className="slip-dot" aria-hidden="true">
            {banner.tone === "ok" ? "✓" : banner.tone === "cancel" ? "✕" : ""}
          </span>
          <strong>{banner.heading}</strong>
        </div>
        <p>{banner.text}</p>
        {extras.length > 0 ? <small>{extras.join(" · ")}</small> : null}
      </div>

      <div className="slip-actions">
        {live.kind === "order" ? (
          <>
            <button className="btn btn-red" type="button" disabled={sharing} onClick={shareToWa}>
              {sharing ? "Menyiapkan PNG…" : "Kirim PNG + teks ke WhatsApp"}
            </button>
            <a className="btn" href={waLink(waText)} target="_blank" rel="noreferrer">
              Chat langsung WA Alba
            </a>
            <a className="btn" href={downloadHref} download={filename}>
              Unduh PNG
            </a>
          </>
        ) : (
          <>
            <a className="btn btn-red" href={downloadHref} download={filename}>
              Unduh PNG
            </a>
            <a className="btn" href={waLink(waText)} target="_blank" rel="noreferrer">
              Hubungi WhatsApp
            </a>
            <Link className="btn" href="/produk">
              Lihat produk
            </Link>
          </>
        )}
      </div>
      {hint ? (
        <p className="fine slip-hint" role="status">
          {hint}
        </p>
      ) : null}

      {(live.kind === "order" && live.status !== "selesai" && live.status !== "batal") ||
      (live.kind === "sale" && live.status === "piutang") ? (
        <section className="slip-banks" aria-label="Rekening transfer">
          <p className="slip-banks-title">Pembayaran via transfer</p>
          <ul>
            {banks.map((b) => (
              <li key={b.number}>
                <div>
                  <b>{b.bank}</b>
                  <strong>{b.number}</strong>
                  <small>a.n. {b.holder}</small>
                </div>
                <button
                  type="button"
                  className="btn slip-copy"
                  data-copied={copiedBank === b.number}
                  onClick={() => void copyRek(b.number)}
                >
                  {copiedBank === b.number ? "✓ Disalin" : "Salin"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="slip-card">
        {/* eslint-disable-next-line @next/next/no-img-element -- PNG struk dinamis */}
        <img src={imgSrc} alt={title} width={width} height={height} />
      </div>

      <div className="slip-actions">
        <Link className="btn" href="/produk">
          Belanja lagi
        </Link>
      </div>
    </section>
  );
}
