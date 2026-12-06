"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatRp } from "@/data/products";
import { contact, waLink } from "@/lib/brand";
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

const POLL_MS = 5000;

const stageDetail: Record<OrderStatus, string> = {
  baru: "Pesanan sudah masuk ke Alba Food Market. Halaman ini akan otomatis berubah menjadi Terkonfirmasi setelah admin mengonfirmasi pesanan.",
  diproses: "Pesanan sudah dikonfirmasi dan sedang disiapkan oleh toko.",
  siap: "Pesanan sudah dikonfirmasi dan siap diambil atau dikirim.",
  dikirim: "Pesanan sudah dikonfirmasi dan sedang dalam pengiriman.",
  selesai: "Pesanan sudah selesai. Terima kasih telah berbelanja di Alba Food Market!",
  batal: "Pesanan ini telah dibatalkan. Hubungi WhatsApp toko bila ada pertanyaan.",
};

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
  const [dynamicUrl, setDynamicUrl] = useState<string | null>(null);

  const serverImg = `/api/slips/${id}`;
  const isTerminal =
    live.kind === "order"
      ? live.status === "selesai" || live.status === "batal"
      : live.status === "lunas" || live.status === "batal";

  // Cek status terbaru setiap 5 detik (dan langsung saat tab kembali aktif) selama belum selesai/batal.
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

      <div className="slip-card">
        {/* eslint-disable-next-line @next/next/no-img-element -- PNG struk dinamis */}
        <img src={imgSrc} alt={title} width={width} height={height} />
      </div>

      <div className="slip-actions">
        <a className="btn btn-red" href={downloadHref} download={filename}>
          Unduh PNG
        </a>
        <a className="btn" href={waLink(`Halo ${contact.name}, saya ingin menanyakan ${title}.`)} target="_blank" rel="noreferrer">
          Hubungi WhatsApp
        </a>
        <Link className="btn" href="/produk">
          Lihat produk
        </Link>
      </div>
    </section>
  );
}
