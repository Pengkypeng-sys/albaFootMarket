"use client";

import { useMemo, useState } from "react";
import { formatRp } from "@/data/products";
import { parseOrderMessage } from "@/lib/cart";
import { ORDER_STATUSES, orderLabels, type Order, type OrderStatus } from "@/lib/orders";
import { formatWaktu } from "./Receipt";

type Filter = "aktif" | "po" | "semua" | OrderStatus;

const ACTIVE: OrderStatus[] = ["baru", "diproses", "siap", "dikirim"];

/** Nomor HP ke format wa.me (62...). Kosong bila tidak terbaca. */
export function waNumber(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (d.length < 8) return "";
  if (d.startsWith("62")) return d;
  return d.startsWith("0") ? `62${d.slice(1)}` : `62${d}`;
}

export function OrdersManager({
  orders,
  error,
  onPatch,
  onCreate,
  onProcess,
  onReload,
}: {
  orders: Order[];
  error: string;
  onPatch: (id: string, body: Partial<Pick<Order, "status" | "deposit" | "pickupDate" | "note">>) => Promise<Order>;
  onCreate: (body: Record<string, unknown>) => Promise<Order>;
  onProcess: (o: Order) => void;
  onReload: () => Promise<void>;
}) {
  const [filter, setFilter] = useState<Filter>("aktif");
  const [pasted, setPasted] = useState("");
  const [info, setInfo] = useState<{ ok: boolean; text: string } | null>(null);

  const count = (f: Filter) => orders.filter((o) => match(o, f)).length;
  const list = useMemo(() => orders.filter((o) => match(o, filter)), [orders, filter]);

  const importOrder = async () => {
    const p = parseOrderMessage(pasted);
    if (!p || p.items.length === 0) {
      setInfo({ ok: false, text: "Kode pesanan tidak ditemukan. Tempel seluruh pesan WhatsApp dari pelanggan." });
      return;
    }
    try {
      const o = await onCreate({
        ref: p.ref || undefined,
        name: p.name,
        phone: p.phone,
        mode: p.mode || "ambil",
        address: p.address,
        note: p.note,
        items: p.items,
      });
      setInfo({ ok: true, text: `Tercatat sebagai ${o.id}.` });
      setPasted("");
    } catch (err) {
      setInfo({ ok: false, text: err instanceof Error ? err.message : "Gagal mencatat pesanan." });
    }
  };

  return (
    <div className="adm-orders">
      <div className="adm-pos-chips adm-chips-wrap" style={{ marginBottom: "1rem" }}>
        {(
          [
            ["aktif", "Perlu diproses"],
            ["baru", "Baru"],
            ["po", "Pre-order"],
            ["selesai", "Selesai"],
            ["batal", "Batal"],
            ["semua", "Semua"],
          ] as [Filter, string][]
        ).map(([f, text]) => (
          <button key={f} type="button" className="chip" data-on={filter === f} onClick={() => setFilter(f)}>
            {text} ({count(f)})
          </button>
        ))}
        <button type="button" className="link-btn" onClick={() => void onReload()}>
          Muat ulang
        </button>
      </div>
      {error ? <p className="adm-warn">{error}</p> : null}

      <details className="adm-order-import">
        <summary>Tempel pesan WhatsApp</summary>
        <textarea rows={4} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="Tempel pesan pelanggan" aria-label="Pesan pesanan WhatsApp" />
        <button type="button" className="btn btn-sm" disabled={!pasted.trim()} onClick={importOrder}>
          Catat pesanan
        </button>
        {info ? (
          <p className="fine" data-ok={info.ok} role="status">
            {info.text}
          </p>
        ) : null}
      </details>

      {list.length === 0 ? (
        <p className="adm-empty">Tidak ada pesanan.</p>
      ) : (
        <ul className="adm-order-list" style={{ listStyle: "none", padding: 0, display: "grid", gap: "1rem" }}>
          {list.map((o) => (
            <OrderCard key={`${o.id}:${o.updatedAt}`} order={o} onPatch={onPatch} onProcess={onProcess} />
          ))}
        </ul>
      )}
    </div>
  );
}

function match(o: Order, f: Filter): boolean {
  if (f === "semua") return true;
  if (f === "aktif") return ACTIVE.includes(o.status);
  if (f === "po") return o.preorder && o.status !== "batal";
  return o.status === f;
}

function OrderCard({
  order: o,
  onPatch,
  onProcess,
}: {
  order: Order;
  onPatch: (id: string, body: Partial<Pick<Order, "status" | "deposit" | "pickupDate" | "note">>) => Promise<Order>;
  onProcess: (o: Order) => void;
}) {
  const [deposit, setDeposit] = useState(o.deposit ? String(o.deposit) : "");
  const [date, setDate] = useState(o.pickupDate);
  const [busy, setBusy] = useState(false);
  const wa = waNumber(o.phone);
  const closed = o.status === "selesai" || o.status === "batal";
  const dirty = (Number(deposit.replace(/\D/g, "")) || 0) !== o.deposit || date !== o.pickupDate;

  const run = async (body: Partial<Pick<Order, "status" | "deposit" | "pickupDate" | "note">>) => {
    setBusy(true);
    try {
      await onPatch(o.id, body);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal menyimpan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="dash-card" data-status={o.status} style={{ opacity: o.status === "batal" ? 0.65 : 1 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: "0.5rem", flexWrap: "wrap" }}>
        <div>
          <strong>{o.id}</strong>
          {o.preorder ? <span className="pm-tag" style={{ marginLeft: "0.4rem" }}>Pre-order</span> : null}
          <small style={{ display: "block" }}>
            {formatWaktu(o.at)} · {o.source === "staff" ? "dicatat staf" : "dari website"}
          </small>
        </div>
        <select
          value={o.status}
          disabled={busy || Boolean(o.saleId)}
          aria-label={`Status ${o.id}`}
          onChange={(e) => void run({ status: e.target.value as OrderStatus })}
        >
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {orderLabels[s]}
            </option>
          ))}
        </select>
      </div>

      <p style={{ margin: "0.6rem 0 0.2rem" }}>
        <b>{o.name}</b>
        {o.phone ? (
          <>
            {" · "}
            {wa ? (
              <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">
                {o.phone}
              </a>
            ) : (
              o.phone
            )}
          </>
        ) : null}
      </p>
      <p className="fine" style={{ margin: 0 }}>
        {o.delivery === "antar" ? `Antar ke: ${o.address}` : "Ambil di toko"}
      </p>

      <ul style={{ margin: "0.6rem 0", paddingLeft: "1.1rem" }}>
        {o.items.map((i) => (
          <li key={i.slug}>
            {i.qty} × {i.name}
            {i.pack ? ` (${i.pack})` : ""}
            {i.price !== undefined ? ` · ${formatRp(i.price * i.qty)}` : " · harga dikonfirmasi"}
          </li>
        ))}
      </ul>
      <p style={{ margin: "0 0 0.4rem" }}>
        <b>Perkiraan {formatRp(o.totalEst)}</b>
        {o.unpriced ? ` (+ ${o.unpriced} item belum ada harga)` : ""}
      </p>
      {o.note ? <p className="fine">Catatan: {o.note}</p> : null}

      {o.saleId ? (
        <p className="fine">
          Sudah jadi transaksi <b>{o.saleId}</b>.
        </p>
      ) : null}

      {!closed || o.status === "selesai" ? (
        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "flex-end", margin: "0.6rem 0" }}>
          <label className="field" style={{ margin: 0 }}>
            <span>DP (Rp)</span>
            <input
              value={deposit}
              disabled={closed}
              onChange={(e) => setDeposit(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              placeholder="0"
            />
          </label>
          <label className="field" style={{ margin: 0 }}>
            <span>Tanggal ambil</span>
            <input type="date" value={date} disabled={closed} onChange={(e) => setDate(e.target.value)} />
          </label>
          {dirty && !closed ? (
            <button
              className="btn btn-sm"
              type="button"
              disabled={busy}
              onClick={() => void run({ deposit: Number(deposit.replace(/\D/g, "")) || 0, pickupDate: date })}
            >
              Simpan
            </button>
          ) : null}
        </div>
      ) : null}

      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        {!closed ? (
          <button className="btn btn-red btn-sm" type="button" disabled={busy} onClick={() => onProcess(o)}>
            Proses ke Kasir
          </button>
        ) : null}
        {!closed ? (
          <button
            className="link-btn"
            type="button"
            style={{ color: "var(--red)" }}
            disabled={busy}
            onClick={() => {
              if (confirm(`Batalkan pesanan ${o.id}?`)) void run({ status: "batal" });
            }}
          >
            Batalkan pesanan
          </button>
        ) : null}
      </div>
    </li>
  );
}
