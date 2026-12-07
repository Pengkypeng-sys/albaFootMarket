"use client";

import { useMemo, useState } from "react";
import { formatRp, thumb } from "@/data/products";
import { useCatalog } from "@/lib/catalog";
import { dayKey, goodsOf, LOW_STOCK, owed, useSales, type Sale } from "@/lib/sales";
import { AreaChart, Donut, Ring, shortRp, Sparkline, type AreaPoint } from "./Charts";
import { formatWaktu } from "./Receipt";
import { Icon } from "./icons";

const DAY_NAMES = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const RANGES = [7, 14, 30] as const;
const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 06.00–22.00
const METHOD_COLOR: Record<string, string> = { Tunai: "#167a3c", QRIS: "#d90700", Transfer: "#1d6b82" };
const itemQty = (s: Sale) => s.items.reduce((sum, it) => sum + it.qty, 0);

/** Selisih hari ini vs kemarin: teks + arah untuk lencana kartu. */
function delta(today: number, yesterday: number): { text: string; dir: "up" | "down" | "flat" } {
  if (today === 0 && yesterday === 0) return { text: "Belum ada data", dir: "flat" };
  if (yesterday === 0) return { text: "Baru hari ini", dir: "up" };
  const pct = Math.round(((today - yesterday) / yesterday) * 100);
  if (pct === 0) return { text: "Sama dgn kemarin", dir: "flat" };
  return { text: `${pct > 0 ? "+" : ""}${pct}% vs kemarin`, dir: pct > 0 ? "up" : "down" };
}

export function DashboardOverview({
  sales: allSales,
  newOrders,
  onOpenReceipt,
  onSwitchTab,
}: {
  sales: Sale[];
  /** Jumlah pesanan website berstatus baru; null bila akun tidak punya akses pesanan. */
  newOrders: number | null;
  onOpenReceipt: (sale: Sale) => void;
  onSwitchTab: (tab: "products" | "kasir" | "terjual" | "stok" | "orders", opts?: { status: "piutang" }) => void;
}) {
  const { products } = useCatalog();
  const { stockOf } = useSales();
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);
  const priced = useMemo(() => products.filter((p) => p.price), [products]);
  // Transaksi batal tidak masuk omzet, grafik, maupun peringkat.
  const sales = useMemo(() => allSales.filter((s) => s.status === "ok"), [allSales]);
  const owedTotal = useMemo(() => sales.reduce((sum, s) => sum + owed(s), 0), [sales]);
  const totalRevenue = useMemo(() => sales.reduce((sum, s) => sum + goodsOf(s), 0), [sales]);
  const totalItemsSold = useMemo(() => sales.reduce((sum, s) => sum + itemQty(s), 0), [sales]);

  // Ringkasan per hari untuk 30 hari terakhir; grafik dan kartu mengambil irisannya.
  const days = useMemo(() => {
    const byDay = new Map<string, { total: number; count: number; items: number }>();
    for (const s of sales) {
      const k = dayKey(s.at);
      const d = byDay.get(k) ?? { total: 0, count: 0, items: 0 };
      d.total += goodsOf(s);
      d.count += 1;
      d.items += itemQty(s);
      byDay.set(k, d);
    }
    const out: (AreaPoint & { items: number })[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = dayKey(d);
      const v = byDay.get(key) ?? { total: 0, count: 0, items: 0 };
      out.push({
        key,
        label: i === 0 ? "Hari ini" : d.getDate() === 1 || i === 29 ? d.toLocaleDateString("id-ID", { day: "numeric", month: "short" }) : String(d.getDate()),
        sub: `${DAY_NAMES[d.getDay()]}, ${d.toLocaleDateString("id-ID", { day: "numeric", month: "short" })}`,
        value: v.total,
        count: v.count,
        items: v.items,
        today: i === 0,
      });
    }
    return out;
  }, [sales]);

  const week = days.slice(-7);
  const today = days[days.length - 1];
  const yesterday = days[days.length - 2];
  const chartPoints = days.slice(-range).map((d) => (range === 7 ? { ...d, label: d.today ? "Hari ini" : d.sub.slice(0, 3) } : d));
  const rangeTotal = chartPoints.reduce((s, p) => s + p.value, 0);
  const rangeCount = chartPoints.reduce((s, p) => s + p.count, 0);
  const best = chartPoints.reduce((b, p) => (p.value > b.value ? p : b), chartPoints[0]);

  const kpis = [
    {
      key: "rev",
      label: "Pendapatan",
      big: formatRp(totalRevenue),
      today: formatRp(today.value),
      series: week.map((d) => d.value),
      color: "#d90700",
      d: delta(today.value, yesterday.value),
    },
    {
      key: "trx",
      label: "Transaksi",
      big: String(sales.length),
      today: String(today.count),
      series: week.map((d) => d.count),
      color: "#1d6b82",
      d: delta(today.count, yesterday.count),
    },
    {
      key: "qty",
      label: "Terjual",
      big: `${totalItemsSold} pack`,
      today: String(today.items),
      series: week.map((d) => d.items),
      color: "#167a3c",
      d: delta(today.items, yesterday.items),
    },
    {
      key: "avg",
      label: "Rata-rata",
      big: formatRp(sales.length ? Math.round(totalRevenue / sales.length) : 0),
      today: formatRp(today.count ? Math.round(today.value / today.count) : 0),
      series: week.map((d) => (d.count ? d.value / d.count : 0)),
      color: "#a95d00",
      d: delta(today.count ? today.value / today.count : 0, yesterday.count ? yesterday.value / yesterday.count : 0),
    },
  ];

  // Stok
  const stockStats = useMemo(() => {
    const out = priced.filter((p) => (stockOf(p.slug) ?? Infinity) <= 0);
    const low = priced.filter((p) => {
      const q = stockOf(p.slug) ?? Infinity;
      return q > 0 && q <= LOW_STOCK;
    });
    const untracked = priced.filter((p) => stockOf(p.slug) === undefined);
    const healthy = priced.length - out.length - low.length - untracked.length;
    const attention = [...out, ...low]
      .map((p) => ({ slug: p.slug, name: p.name, image: p.image, qty: stockOf(p.slug) ?? 0 }))
      .sort((a, b) => a.qty - b.qty)
      .slice(0, 5);
    return { out: out.length, low: low.length, untracked: untracked.length, healthy, attention };
  }, [priced, stockOf]);
  const needRestock = stockStats.out + stockStats.low;

  // Produk terlaris
  const topProducts = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; image: string; qty: number; revenue: number }>();
    for (const s of sales) {
      for (const item of s.items) {
        const prod = products.find((p) => p.slug === item.slug);
        const cur = map.get(item.slug) ?? { slug: item.slug, name: item.name, image: prod?.image || "/products/sambosa-frozen.jpg", qty: 0, revenue: 0 };
        cur.qty += item.qty;
        cur.revenue += item.qty * item.price;
        map.set(item.slug, cur);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [sales, products]);
  const maxSoldQty = Math.max(...topProducts.map((p) => p.qty), 1);

  // Uang masuk per metode (dari pembayaran yang tercatat, termasuk pelunasan dan DP)
  const paymentSlices = useMemo(() => {
    const totals: Record<string, number> = { Tunai: 0, QRIS: 0, Transfer: 0 };
    for (const s of sales) for (const p of s.payments) totals[p.method] = (totals[p.method] ?? 0) + p.amount;
    return Object.entries(totals).map(([label, value]) => ({ label, value, color: METHOD_COLOR[label] ?? "#988c7e" }));
  }, [sales]);
  const paidTotal = paymentSlices.reduce((s, x) => s + x.value, 0);

  // Jam ramai: jumlah transaksi per jam
  const hourly = useMemo(() => {
    const counts = HOURS.map(() => 0);
    for (const s of sales) {
      const i = new Date(s.at).getHours() - HOURS[0];
      if (i >= 0 && i < counts.length) counts[i] += 1;
    }
    return counts;
  }, [sales]);
  const maxHour = Math.max(...hourly, 1);
  const peakHour = hourly.some((c) => c > 0) ? HOURS[hourly.indexOf(Math.max(...hourly))] : null;

  // Piutang: porsi tagihan (barang + ongkir) yang sudah dibayar
  const billed = sales.reduce((sum, s) => sum + s.total, 0);
  const paidShare = billed > 0 ? Math.round(((billed - owedTotal) / billed) * 100) : 100;
  const stockSegments = [
    { label: "Aman", n: stockStats.healthy, color: "#167a3c" },
    { label: "Menipis", n: stockStats.low, color: "#e0a100" },
    { label: "Habis", n: stockStats.out, color: "#d90700" },
    { label: "Tak dilacak", n: stockStats.untracked, color: "#c9bdab" },
  ];

  return (
    <div className="dash-overview dv">
      <section className="dv-kpis">
        {kpis.map((k) => (
          <article key={k.key} className="dv-kpi" style={{ ["--c" as string]: k.color }}>
            <header>
              <span>{k.label}</span>
              <em data-dir={k.d.dir}>{k.d.text}</em>
            </header>
            <strong>{k.big}</strong>
            <small>
              Hari ini <b>{k.today}</b>
            </small>
            <Sparkline values={k.series} color={k.color} />
          </article>
        ))}
      </section>

      <section className="dv-attn">
        {newOrders !== null ? (
          <button type="button" className="dv-card dv-attn-card" data-tone={newOrders > 0 ? "alert" : "ok"} onClick={() => onSwitchTab("orders")}>
            <span className="dv-attn-ico">
              <Icon name="inbox" size={22} />
            </span>
            <span className="dv-attn-text">
              <small>Pesanan baru</small>
              <strong>{newOrders}</strong>
              <em>{newOrders > 0 ? "Perlu diproses" : "Semua beres"}</em>
            </span>
            <Icon name="arrow" size={16} />
          </button>
        ) : null}
        <button
          type="button"
          className="dv-card dv-attn-card"
          data-tone={stockStats.out > 0 ? "alert" : stockStats.low > 0 ? "warn" : "ok"}
          onClick={() => onSwitchTab("stok")}
        >
          <span className="dv-attn-ring">
            <Ring pct={priced.length ? (stockStats.healthy / priced.length) * 100 : 100} color={stockStats.out > 0 ? "#d90700" : stockStats.low > 0 ? "#e0a100" : "#167a3c"} />
            <Icon name="box" size={18} />
          </span>
          <span className="dv-attn-text">
            <small>Stok menipis</small>
            <strong>{needRestock}</strong>
            <em>{stockStats.out > 0 ? `${stockStats.out} habis` : `${stockStats.healthy} dari ${priced.length} aman`}</em>
          </span>
          <Icon name="arrow" size={16} />
        </button>
        <button type="button" className="dv-card dv-attn-card" data-tone={owedTotal > 0 ? "warn" : "ok"} onClick={() => onSwitchTab("terjual", { status: "piutang" })}>
          <span className="dv-attn-ring">
            <Ring pct={paidShare} color={owedTotal > 0 ? "#e0a100" : "#167a3c"} />
            <Icon name="wallet" size={18} />
          </span>
          <span className="dv-attn-text">
            <small>Piutang</small>
            <strong>{formatRp(owedTotal)}</strong>
            <em>{paidShare}% omzet sudah lunas</em>
          </span>
          <Icon name="arrow" size={16} />
        </button>
      </section>

      <section className="dv-card dv-main">
        <header className="dv-head">
          <div>
            <h3>Tren penjualan</h3>
            <p>
              <b>{formatRp(rangeTotal)}</b> dari {rangeCount} transaksi · {range} hari terakhir
              {best && best.value > 0 ? (
                <>
                  {" "}
                  · terbaik <b>{best.sub}</b> ({shortRp(best.value)})
                </>
              ) : null}
            </p>
          </div>
          <div className="dv-head-actions">
            <div className="dv-seg" role="group" aria-label="Rentang waktu">
              {RANGES.map((r) => (
                <button key={r} type="button" data-on={r === range} onClick={() => setRange(r)}>
                  {r} hari
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-sm btn-red" onClick={() => onSwitchTab("kasir")}>
              <Icon name="plus" size={15} />
              Kasir
            </button>
          </div>
        </header>
        <AreaChart key={range} points={chartPoints} format={formatRp} />
      </section>

      <div className="dv-two">
        <section className="dv-card">
          <header className="dv-head">
            <div>
              <h3>Uang masuk</h3>
              <p>Per metode pembayaran</p>
            </div>
          </header>
          <div className="dv-pay">
            <Donut slices={paymentSlices} center={shortRp(paidTotal)} sub="total masuk" />
            <ul className="dv-legend">
              {paymentSlices.map((s) => (
                <li key={s.label}>
                  <i style={{ background: s.color }} />
                  <span>{s.label}</span>
                  <b>{formatRp(s.value)}</b>
                  <small>{paidTotal > 0 ? Math.round((s.value / paidTotal) * 100) : 0}%</small>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="dv-card">
          <header className="dv-head">
            <div>
              <h3>Jam ramai</h3>
              <p>{peakHour !== null ? `Puncak sekitar jam ${String(peakHour).padStart(2, "0")}.00` : "Belum ada transaksi"}</p>
            </div>
          </header>
          <div className="dv-hours">
            {hourly.map((c, i) => (
              <div key={HOURS[i]} className="dv-hour" data-peak={c > 0 && c === maxHour} tabIndex={0}>
                <span className="dv-hour-tip">
                  {String(HOURS[i]).padStart(2, "0")}.00 · {c} transaksi
                </span>
                <div className="dv-hour-track">
                  <div className="dv-hour-fill" style={{ height: `${c ? Math.max(8, (c / maxHour) * 100) : 0}%`, animationDelay: `${i * 25}ms` }} />
                </div>
                <small>{i % 2 === 0 ? HOURS[i] : ""}</small>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="dv-two">
        <section className="dv-card">
          <header className="dv-head">
            <div>
              <h3>Produk terlaris</h3>
              <p>Berdasarkan jumlah pack terjual</p>
            </div>
            <button type="button" className="link-btn" onClick={() => onSwitchTab("terjual")}>
              Semua
            </button>
          </header>
          {topProducts.length === 0 ? <p className="adm-empty">Belum ada penjualan.</p> : null}
          <ol className="dv-rank">
            {topProducts.map((p, idx) => (
              <li key={p.slug}>
                <span className="dv-rank-no" data-n={idx + 1}>
                  {idx + 1}
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={thumb(p.image, 120)} alt="" width={42} height={42} />
                <div>
                  <p>
                    <strong>{p.name}</strong>
                    <b>{formatRp(p.revenue)}</b>
                  </p>
                  <div className="dv-bar">
                    <i style={{ width: `${Math.round((p.qty / maxSoldQty) * 100)}%`, animationDelay: `${idx * 70}ms` }} />
                  </div>
                  <small>{p.qty} pack</small>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="dv-card">
          <header className="dv-head">
            <div>
              <h3>Kondisi stok</h3>
              <p>{priced.length} produk berharga</p>
            </div>
            <button type="button" className="link-btn" onClick={() => onSwitchTab("stok")}>
              Kelola
            </button>
          </header>
          <div className="dv-stack" role="img" aria-label="Komposisi stok">
            {stockSegments.map((s) => (s.n > 0 ? <i key={s.label} style={{ flexGrow: s.n, background: s.color }} /> : null))}
          </div>
          <ul className="dv-stock-legend">
            {stockSegments.map((s) => (
              <li key={s.label}>
                <i style={{ background: s.color }} />
                {s.label} <b>{s.n}</b>
              </li>
            ))}
          </ul>
          {stockStats.attention.length === 0 ? (
            <p className="adm-empty">Semua stok aman.</p>
          ) : (
            <ul className="dv-restock">
              {stockStats.attention.map((p) => (
                <li key={p.slug}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(p.image, 96)} alt="" width={34} height={34} />
                  <span>{p.name}</span>
                  <div className="dv-bar" data-tone={p.qty <= 0 ? "alert" : "warn"}>
                    <i style={{ width: `${Math.max(p.qty <= 0 ? 0 : 6, (p.qty / (LOW_STOCK * 2)) * 100)}%` }} />
                  </div>
                  <b>{p.qty <= 0 ? "Habis" : p.qty}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="dv-card">
        <header className="dv-head">
          <div>
            <h3>Transaksi terakhir</h3>
            <p>Klik untuk membuka kuitansi</p>
          </div>
          <button type="button" className="link-btn" onClick={() => onSwitchTab("terjual")}>
            Semua
          </button>
        </header>
        {sales.length === 0 ? (
          <p className="adm-empty">Belum ada transaksi.</p>
        ) : (
          <ul className="dv-recent">
            {sales.slice(0, 5).map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => onOpenReceipt(s)}>
                  <span className="dv-recent-ico" style={{ background: `${METHOD_COLOR[s.pay] ?? "#988c7e"}1f`, color: METHOD_COLOR[s.pay] ?? "#988c7e" }}>
                    <Icon name="wallet" size={18} />
                  </span>
                  <span className="dv-recent-info">
                    <strong>{s.buyer || "Pelanggan"}</strong>
                    <small>
                      {s.id} · {formatWaktu(s.at)} · {s.pay}
                    </small>
                  </span>
                  <b>{formatRp(s.total)}</b>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
