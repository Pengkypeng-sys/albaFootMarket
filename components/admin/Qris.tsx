"use client";

import { useEffect, useRef, useState } from "react";
import { formatRp } from "@/data/products";
import { api } from "@/lib/api";
import { uploadProductPhoto } from "@/lib/photos";
import { useConfirm } from "./Confirm";
import { Icon } from "./icons";

/** Gambar QRIS toko dari server; null bila belum diunggah. */
export function useQris() {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    api<{ src: string | null }>("/api/qris").then((r) => setSrc(r.src), () => undefined);
  }, []);
  return [src, setSrc] as const;
}

/** Kartu Pengaturan (pemilik): unggah atau hapus gambar QRIS toko. */
export function QrisCard() {
  const ask = useConfirm();
  const [src, setSrc] = useQris();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const save = async (next: () => Promise<string | null>, what: string) => {
    const picked = await ask({
      title: `${what} QRIS toko?`,
      lines: ["QR ini yang ditampilkan Kasir ke pembeli. Pastikan gambarnya benar dan milik toko."],
      confirmLabel: what,
      danger: what === "Hapus",
    });
    if (picked === null) return;
    setBusy(true);
    setError("");
    try {
      const value = await next();
      const res = await api<{ src: string | null }>("/api/qris", { method: "PUT", json: { src: value } });
      setSrc(res.src);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyimpan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="dash-card">
      <h3>QRIS toko</h3>
      <div className="qr-set">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- gambar unggahan sendiri, ukuran sudah dikompres
          <img src={src} alt="QRIS toko" />
        ) : (
          <p className="fine">Belum ada QR. Unggah gambar QRIS dari bank atau dompet digital.</p>
        )}
        <div className="qr-set-actions">
          <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>
            <Icon name="upload" size={16} />
            {src ? "Ganti QR" : "Unggah QR"}
          </button>
          {src ? (
            <button type="button" className="link-btn adm-danger" disabled={busy} onClick={() => save(async () => null, "Hapus")}>
              Hapus
            </button>
          ) : null}
        </div>
        {error ? <p className="adm-warn">{error}</p> : null}
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void save(() => uploadProductPhoto(file, 1400, 480 * 1024), src ? "Ganti" : "Unggah");
          }}
        />
      </div>
    </div>
  );
}

/** Jendela QR besar untuk dipindai pembeli; nominal ditampilkan karena QRIS statis diketik sendiri oleh pembeli. */
export function QrisModal({ src, amount, onClose }: { src: string; amount: number; onClose: () => void }) {
  return (
    <div className="rc-bg" onClick={onClose} role="presentation">
      <div className="rc-wrap qr-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="QRIS toko">
        <div className="qr-modal-card">
          <small>Scan untuk bayar</small>
          <strong>{formatRp(amount)}</strong>
          {/* eslint-disable-next-line @next/next/no-img-element -- gambar unggahan sendiri */}
          <img src={src} alt="QRIS toko" />
          <p>Pembeli mengetik nominal sendiri di aplikasinya.</p>
        </div>
        <button className="btn btn-red" type="button" onClick={onClose}>
          Selesai
        </button>
      </div>
    </div>
  );
}
