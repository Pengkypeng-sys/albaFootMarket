"use client";

import { useEffect, useState } from "react";
import { useCatalog } from "@/lib/catalog";
import { api } from "@/lib/api";
import type { StockLogEntry } from "@/lib/sales";
import { formatWaktu } from "./Receipt";

const reasonLabel = (e: StockLogEntry) =>
  e.reason === "jual" ? `Terjual (${e.ref})` : e.reason === "batal" ? `Transaksi dibatalkan (${e.ref})` : e.reason === "produk" ? "Diubah di form produk" : `Diubah manual${e.ref ? `: ${e.ref}` : ""}`;

const qtyLabel = (n: number | null) => (n === null ? "belum diatur" : String(n));

/** Riwayat perubahan stok: siapa, kapan, dari berapa ke berapa. `slug` kosong = semua produk. */
export function StockHistory({ slug, onClose }: { slug: string; onClose: () => void }) {
  const { getProduct } = useCatalog();
  const [entries, setEntries] = useState<StockLogEntry[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    api<{ entries: StockLogEntry[] }>(`/api/stock-log?limit=100${slug ? `&slug=${encodeURIComponent(slug)}` : ""}`)
      .then((r) => live && setEntries(r.entries))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [slug]);

  return (
    <div className="rc-bg" onClick={onClose} role="presentation">
      <div className="rc-wrap rc-wide" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Riwayat stok">
        <article className="receipt" style={{ maxHeight: "75vh", overflowY: "auto" }}>
          <header>
            <h2>Riwayat Stok</h2>
            <p>{slug ? (getProduct(slug)?.name ?? slug) : "Semua produk, 100 perubahan terakhir"}</p>
          </header>
          {error ? <p className="adm-warn">{error}</p> : null}
          {entries === null && !error ? <p className="fine">Memuat…</p> : null}
          {entries && entries.length === 0 ? <p className="fine">Belum ada perubahan stok tercatat.</p> : null}
          {entries?.map((e) => (
            <div key={e.id} style={{ padding: "0.5rem 0", borderBottom: "1px dashed var(--line)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem" }}>
                <b>{slug ? "" : `${getProduct(e.slug)?.name ?? e.slug}: `}{qtyLabel(e.before)} → {qtyLabel(e.after)}</b>
                <small>{e.before !== null && e.after !== null ? `${e.after - e.before > 0 ? "+" : ""}${e.after - e.before}` : ""}</small>
              </div>
              <small style={{ display: "block", opacity: 0.75 }}>
                {reasonLabel(e)} · {e.by} · {formatWaktu(e.at)}
              </small>
            </div>
          ))}
        </article>
        <div className="rc-actions">
          <button className="btn" type="button" style={{ gridColumn: "1 / -1" }} onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
