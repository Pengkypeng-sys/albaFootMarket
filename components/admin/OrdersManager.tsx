"use client";

import { useMemo, useState } from "react";
import { formatRp } from "@/data/products";
import { parseOrderMessage } from "@/lib/cart";
import { ORDER_STATUSES, orderLabels, type Order, type OrderStatus } from "@/lib/orders";
import { dayKey } from "@/lib/sales";
import { ChartCard, Columns, DonutLegend, HBars, Kpi } from "./Charts";
import { useConfirm } from "./Confirm";
import { formatWaktu } from "./Receipt";

type Filter = "aktif" | "po" | "semua" | OrderStatus;

const ACTIVE: OrderStatus[] = ["baru", "diproses", "siap", "dikirim"];

const STATUS_COLORS: Record<OrderStatus, string> = {
  baru: "#d90700",
  diproses: "#a95d00",
  siap: "#e0a100",
  dikirim: "#1d6b82",
  selesai: "#167a3c",
  batal: "#c9bdab",
};

function OrdersPanel({ orders }: { orders: Order[] }) {
  const d = useMemo(() => {
    const perDay = new Map<string, number>();
    for (const o of orders) {
      const k = dayKey(o.at);
      perDay.set(k, (perDay.get(k) ?? 0) + 1);
    }
    const today = dayKey(Date.now());
    const days = Array.from({ length: 14 }, (_, i) => {
      const key = dayKey(Date.now() - (13 - i) * 86_400_000);
      return { key, n: perDay.get(key) ?? 0 };
    });
    const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<OrderStatus, number>;
    for (const o of orders) byStatus[o.status] += 1;
    const live = orders.filter((o) => o.status !== "batal");
    const active = orders.filter((o) => ACTIVE.includes(o.status));
    return {
      days,
      today,
      byStatus,
      activeValue: active.reduce((s, o) => s + o.totalEst, 0),
      antar: live.filter((o) => o.delivery === "antar").length,
      ambil: live.filter((o) => o.delivery === "ambil").length,
      web: live.filter((o) => o.source === "web").length,
      staff: live.filter((o) => o.source === "staff").length,
    };
  }, [orders]);

  const week = d.days.slice(-7).map((x) => x.n);
  const prep = d.byStatus.diproses + d.byStatus.siap;

  return (
    <div className="dv-tab">
      <div className="dv-strip">
        <Kpi label="Pesanan baru" value={String(d.byStatus.baru)} sub="menunggu diproses" color="#d90700" series={week} />
        <Kpi label="Diproses / Siap" value={String(prep)} sub={`${d.byStatus.dikirim} sedang dikirim`} color="#a95d00" />
        <Kpi label="Selesai" value={String(d.byStatus.selesai)} sub={`${d.byStatus.batal} dibatalkan`} color="#167a3c" />
        <Kpi label="Perkiraan nilai aktif" value={formatRp(d.activeValue)} sub="pesanan belum selesai" color="#1d6b82" />
      </div>
      <div className="dv-two">
        <ChartCard title="Pesanan per status" hint="Semua pesanan tercatat">
          {orders.length === 0 ? (
            <p className="adm-empty">Belum ada pesanan.</p>
          ) : (
            <DonutLegend
              slices={ORDER_STATUSES.map((s) => ({ label: orderLabels[s], value: d.byStatus[s], color: STATUS_COLORS[s] }))}
              center={String(orders.length)}
              sub="pesanan"
            />
          )}
        </ChartCard>
        <ChartCard title="Pesanan 14 hari terakhir" hint="Jumlah pesanan masuk per hari">
          <Columns
            items={d.days.map((x) => ({
              label: x.key.slice(8),
              value: x.n,
              tip: `${x.key.split("-").reverse().join("/")} · ${x.n} pesanan`,
              hi: x.key === d.today,
            }))}
            every={2}
          />
        </ChartCard>
      </div>
      <div className="dv-two">
        <ChartCard title="Antar vs ambil" hint="Tanpa pesanan batal">
          <HBars
            items={[
              { label: "Diantar", value: d.antar, display: String(d.antar), color: "#1d6b82" },
              { label: "Ambil di toko", value: d.ambil, display: String(d.ambil), color: "#a95d00" },
            ]}
          />
        </ChartCard>
        <ChartCard title="Asal pesanan" hint="Tanpa pesanan batal">
          <HBars
            items={[
              { label: "Web", value: d.web, display: String(d.web), color: "#d90700" },
              { label: "Dicatat staf", value: d.staff, display: String(d.staff), color: "#167a3c" },
            ]}
          />
        </ChartCard>
      </div>
    </div>
  );
}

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
  const ask = useConfirm();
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
    const picked = await ask({
      title: "Catat pesanan dari pesan WhatsApp?",
      lines: [
        ["Nama", p.name],
        ["No. HP", p.phone],
        ["Ambil/antar", p.mode === "antar" ? "Antar" : "Ambil di toko"],
        ...(p.mode === "antar" ? [["Alamat antar", p.address] as [string, string]] : []),
        ...p.items.map((i): [string, string] => [i.slug, `${i.qty} pack`]),
      ],
      confirmLabel: "Catat pesanan",
    });
    if (picked === null) return;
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
      <OrdersPanel orders={orders} />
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
  const ask = useConfirm();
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
          onChange={async (e) => {
            const next = e.target.value as OrderStatus;
            const picked = await ask({
              title: `Ubah status ${o.id}?`,
              lines: [["Pesanan", `${o.id} · ${o.name}`], ["Status", `${orderLabels[o.status]} → ${orderLabels[next]}`]],
              confirmLabel: "Ubah status",
            });
            if (picked !== null) void run({ status: next });
          }}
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
              onClick={async () => {
                const nextDeposit = Number(deposit.replace(/\D/g, "")) || 0;
                const picked = await ask({
                  title: `Simpan DP dan tanggal ${o.id}?`,
                  lines: [
                    ["Pesanan", `${o.id} · ${o.name}`],
                    ["DP", `${formatRp(o.deposit)} → ${formatRp(nextDeposit)}`],
                    ["Tanggal ambil/kirim", `${o.pickupDate || "-"} → ${date || "-"}`],
                    "DP dihitung sebagai uang yang sudah diterima saat pesanan diproses di Kasir.",
                  ],
                  confirmLabel: "Simpan",
                });
                if (picked !== null) void run({ deposit: nextDeposit, pickupDate: date });
              }}
            >
              Simpan
            </button>
          ) : null}
        </div>
      ) : null}

      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        {o.status === "baru" ? (
          <button
            className="btn btn-sm"
            type="button"
            disabled={busy}
            style={{ background: "#0b7a2f", borderColor: "#0b7a2f", color: "#fff" }}
            onClick={async () => {
              const picked = await ask({
                title: `Konfirmasi pesanan ${o.id}?`,
                lines: [
                  ["Pesanan", `${o.id} · ${o.name}`],
                  ["Status", `${orderLabels[o.status]} → ${orderLabels.diproses}`],
                  "Halaman pembelian pelanggan akan berubah menjadi Terkonfirmasi.",
                ],
                confirmLabel: "Konfirmasi pesanan",
              });
              if (picked !== null) void run({ status: "diproses" });
            }}
          >
            Konfirmasi pesanan
          </button>
        ) : null}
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
            onClick={async () => {
              const picked = await ask({
                title: `Batalkan pesanan ${o.id}?`,
                lines: [["Pesanan", `${o.id} · ${o.name}`], ["Perkiraan", formatRp(o.totalEst)], o.deposit > 0 ? `DP ${formatRp(o.deposit)} yang sudah diterima harus dikembalikan manual.` : "Pesanan ditandai Batal."],
                confirmLabel: "Batalkan pesanan",
                danger: true,
              });
              if (picked !== null) void run({ status: "batal" });
            }}
          >
            Batalkan pesanan
          </button>
        ) : null}
      </div>
    </li>
  );
}
