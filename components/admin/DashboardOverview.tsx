"use client";

import { useMemo } from "react";
import { formatRp, thumb } from "@/data/products";
import { useCatalog } from "@/lib/catalog";
import { dayKey, LOW_STOCK, owed, useSales, type Sale } from "@/lib/sales";
import { formatWaktu } from "./Receipt";
import { Icon } from "./icons";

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
  const priced = useMemo(() => products.filter((p) => p.price), [products]);
  // Transaksi batal tidak masuk omzet, grafik, maupun peringkat.
  const sales = useMemo(() => allSales.filter((s) => s.status === "ok"), [allSales]);
  const owedTotal = useMemo(() => sales.reduce((sum, s) => sum + owed(s), 0), [sales]);

  // 1. Perhitungan Omzet & Metrik Utama
  const totalRevenue = useMemo(() => sales.reduce((sum, s) => sum + s.total, 0), [sales]);
  const totalItemsSold = useMemo(
    () => sales.reduce((sum, s) => sum + s.items.reduce((acc, it) => acc + it.qty, 0), 0),
    [sales],
  );

  const todayStr = dayKey(new Date());
  const todaySales = useMemo(() => sales.filter((s) => dayKey(s.at) === todayStr), [sales, todayStr]);
  const todayRevenue = useMemo(() => todaySales.reduce((sum, s) => sum + s.total, 0), [todaySales]);
  const todayItems = useMemo(
    () => todaySales.reduce((sum, s) => sum + s.items.reduce((acc, it) => acc + it.qty, 0), 0),
    [todaySales],
  );

  // 2. Analisis Stok
  const lowStockItems = useMemo(() => {
    return priced.filter((p) => (stockOf(p.slug) ?? Infinity) <= LOW_STOCK);
  }, [priced, stockOf]);

  const outOfStockItems = useMemo(() => {
    return priced.filter((p) => (stockOf(p.slug) ?? Infinity) <= 0);
  }, [priced, stockOf]);

  const untrackedCount = useMemo(() => priced.filter((p) => stockOf(p.slug) === undefined).length, [priced, stockOf]);

  // 3. Tren 7 Hari Terakhir untuk Grafik Batang
  const last7Days = useMemo(() => {
    const list: { key: string; label: string; date: string; total: number; count: number }[] = [];
    const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = dayKey(d);
      const daySales = sales.filter((s) => dayKey(s.at) === key);
      const total = daySales.reduce((sum, s) => sum + s.total, 0);

      list.push({
        key,
        label: i === 0 ? "Hari Ini" : dayNames[d.getDay()],
        date: d.toLocaleDateString("id-ID", { day: "numeric", month: "short" }),
        total,
        count: daySales.length,
      });
    }
    return list;
  }, [sales]);

  const maxRevenueInChart = useMemo(() => {
    const max = Math.max(...last7Days.map((d) => d.total));
    return max > 0 ? max : 100000;
  }, [last7Days]);

  // 4. Produk Terlaris
  const topProducts = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; image: string; pack?: string; qty: number; revenue: number }>();

    for (const s of sales) {
      for (const item of s.items) {
        const prod = products.find((p) => p.slug === item.slug);
        const existing = map.get(item.slug);
        if (existing) {
          existing.qty += item.qty;
          existing.revenue += item.qty * item.price;
        } else {
          map.set(item.slug, {
            slug: item.slug,
            name: item.name,
            image: prod?.image || "/products/sambosa-frozen.jpg",
            pack: item.pack || prod?.pack,
            qty: item.qty,
            revenue: item.qty * item.price,
          });
        }
      }
    }


    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [sales, products]);

  const maxSoldQty = useMemo(() => {
    return Math.max(...topProducts.map((p) => p.qty), 1);
  }, [topProducts]);

  // 5. Uang masuk per metode (dari pembayaran yang tercatat, termasuk pelunasan dan DP)
  const paymentStats = useMemo(() => {
    const counts: Record<string, { count: number; total: number }> = {
      Tunai: { count: 0, total: 0 },
      QRIS: { count: 0, total: 0 },
      Transfer: { count: 0, total: 0 },
    };

    for (const s of sales) {
      for (const p of s.payments) {
        counts[p.method] ??= { count: 0, total: 0 };
        counts[p.method].count += 1;
        counts[p.method].total += p.amount;
      }
    }
    return counts;
  }, [sales]);

  return (
    <div className="dash-overview">
      <div className="ov-band">
        <div className="ov-metric">
          <span>Pendapatan</span>
          <strong>{formatRp(totalRevenue)}</strong>
          <small>
            Hari ini <b>{formatRp(todayRevenue)}</b>
          </small>
        </div>
        <div className="ov-metric">
          <span>Transaksi</span>
          <strong>{sales.length}</strong>
          <small>
            Hari ini <b>{todaySales.length}</b>
          </small>
        </div>
        <div className="ov-metric">
          <span>Terjual</span>
          <strong>{totalItemsSold} pack</strong>
          <small>
            Hari ini <b>{todayItems}</b>
          </small>
        </div>
      </div>

      <div className="ov-attn">
        {newOrders !== null ? (
          <button type="button" data-tone={newOrders > 0 ? "alert" : "ok"} onClick={() => onSwitchTab("orders")}>
            <span className="ov-attn-icon">
              <Icon name="inbox" size={20} />
            </span>
            <span className="ov-attn-text">
              <span>Pesanan baru</span>
              <strong>{newOrders}</strong>
            </span>
            <Icon name="arrow" size={16} />
          </button>
        ) : null}
        <button
          type="button"
          data-tone={outOfStockItems.length > 0 ? "alert" : lowStockItems.length > 0 ? "warn" : untrackedCount > 0 ? "" : "ok"}
          onClick={() => onSwitchTab("stok")}
        >
          <span className="ov-attn-icon">
            <Icon name="box" size={20} />
          </span>
          <span className="ov-attn-text">
            <span>Stok menipis</span>
            <strong>{lowStockItems.length}</strong>
            {outOfStockItems.length > 0 ? <small>{outOfStockItems.length} habis</small> : null}
          </span>
          <Icon name="arrow" size={16} />
        </button>
        <button type="button" data-tone={owedTotal > 0 ? "warn" : "ok"} onClick={() => onSwitchTab("terjual", { status: "piutang" })}>
          <span className="ov-attn-icon">
            <Icon name="wallet" size={20} />
          </span>
          <span className="ov-attn-text">
            <span>Piutang</span>
            <strong>{formatRp(owedTotal)}</strong>
          </span>
          <Icon name="arrow" size={16} />
        </button>
      </div>

      <div className="dash-card dash-chart-card">
        <div className="dash-card-header">
          <h3>Penjualan 7 hari</h3>
          <button type="button" className="btn btn-sm btn-red" onClick={() => onSwitchTab("kasir")}>
            <Icon name="plus" size={15} />
            Kasir
          </button>
        </div>

        <div className="dash-chart-container">
          <div className="dash-bars-wrap">
            {last7Days.map((d) => {
              const heightPct = d.total > 0 ? Math.max(5, Math.round((d.total / maxRevenueInChart) * 100)) : 0;
              const isToday = d.key === todayStr;
              return (
                <div key={d.key} className="dash-bar-col" data-today={isToday}>
                  <div className="dash-bar-tooltip">
                    <strong>{formatRp(d.total)}</strong>
                    <small>{d.count} transaksi</small>
                  </div>
                  <div className="dash-bar-track">
                    <div className="dash-bar-fill" style={{ height: `${heightPct}%` }} />
                  </div>
                  <div className="dash-bar-labels">
                    <span className="dash-bar-day">{d.label}</span>
                    <span className="dash-bar-date">{d.date}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="dash-grid-two">
        <div className="dash-card">
          <div className="dash-card-header">
            <h3>Terlaris</h3>
            <button type="button" className="link-btn" onClick={() => onSwitchTab("terjual")}>
              Semua
            </button>
          </div>

          <div className="dash-rank-list">
            {topProducts.length === 0 ? <p className="adm-empty">Belum ada penjualan.</p> : null}
            {topProducts.map((p, idx) => {
              const pct = Math.round((p.qty / maxSoldQty) * 100);
              return (
                <div key={p.slug} className="dash-rank-item">
                  <span className={`dash-rank-badge dash-rank-${idx + 1}`}>{idx + 1}</span>
                  <div className="dash-rank-img">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumb(p.image, 120)} alt={p.name} width={42} height={42} />
                  </div>
                  <div className="dash-rank-details">
                    <div className="dash-rank-name-row">
                      <strong>{p.name}</strong>
                      <span className="dash-rank-revenue">{formatRp(p.revenue)}</span>
                    </div>
                    <div className="dash-rank-bar-wrap">
                      <div className="dash-rank-bar" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="dash-rank-meta">
                      <small>{p.qty} pack</small>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="dash-card">
          <div className="dash-card-header">
            <h3>Uang masuk</h3>
          </div>

          <div className="dash-pay-grid">
            {Object.entries(paymentStats).map(([method, data]) => (
              <div key={method} className="dash-pay-card">
                <span className="dash-pay-method">{method}</span>
                <strong className="dash-pay-total">{formatRp(data.total)}</strong>
              </div>
            ))}
          </div>

          <div className="dash-recent-header">
            <h3>Transaksi terakhir</h3>
            <button type="button" className="link-btn" onClick={() => onSwitchTab("terjual")}>
              Semua
            </button>
          </div>

          {sales.length === 0 ? (
            <p className="adm-empty">Belum ada transaksi.</p>
          ) : (
            <ul className="dash-recent-list">
              {sales.slice(0, 4).map((s) => (
                <li key={s.id} className="dash-recent-item" onClick={() => onOpenReceipt(s)}>
                  <div className="dash-recent-info">
                    <strong>{s.id}</strong>
                    <small>
                      {formatWaktu(s.at)} · {s.buyer || "Pelanggan"} · {s.pay}
                    </small>
                  </div>
                  <b>{formatRp(s.total)}</b>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
