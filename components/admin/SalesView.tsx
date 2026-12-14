"use client";

import { useMemo, useState } from "react";
import { formatRp } from "@/data/products";
import { contact } from "@/lib/brand";
import { PAYMENTS } from "@/lib/payments";
import { costOf, dayKey, formatDue, goodsOf, overdue, owed, type Sale } from "@/lib/sales";
import { AreaChart, ChartCard, DonutLegend, HBars, Kpi, shortRp, type AreaPoint } from "./Charts";
import { useConfirm } from "./Confirm";
import { formatWaktu } from "./Receipt";
import { Icon } from "./icons";

type Status = "semua" | "lunas" | "piutang" | "batal";

const money = (n: number) => formatRp(n);

/** Hitung ringkasan untuk daftar transaksi yang sedang tampil (transaksi batal tidak masuk omzet). */
function summarize(list: Sale[]) {
  const ok = list.filter((s) => s.status === "ok");
  const byMethod: Record<string, number> = {};
  const byStaff: Record<string, { n: number; sum: number }> = {};
  const products: Record<string, { name: string; qty: number; sum: number }> = {};
  let profit = 0;
  let profitSales = 0;
  for (const s of ok) {
    for (const p of s.payments) byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount;
    const staff = (byStaff[s.by ?? "-"] ??= { n: 0, sum: 0 });
    staff.n += 1;
    staff.sum += goodsOf(s);
    for (const i of s.items) {
      const cur = (products[i.slug] ??= { name: i.name, qty: 0, sum: 0 });
      cur.qty += i.qty;
      cur.sum += i.qty * i.price;
    }
    const c = costOf(s);
    if (c.complete) {
      profit += goodsOf(s) - c.cost;
      profitSales += 1;
    }
  }
  return {
    ok,
    omzet: ok.reduce((a, s) => a + goodsOf(s), 0),
    discount: ok.reduce((a, s) => a + s.discount, 0),
    shipping: ok.reduce((a, s) => a + s.shipping, 0),
    received: ok.reduce((a, s) => a + s.paid, 0),
    owed: ok.reduce((a, s) => a + owed(s), 0),
    packs: ok.reduce((a, s) => a + s.items.reduce((x, i) => x + i.qty, 0), 0),
    cancelled: list.length - ok.length,
    byMethod,
    byStaff,
    products: Object.values(products).sort((a, b) => b.qty - a.qty),
    profit,
    profitSales,
    costUnknown: ok.length - profitSales,
  };
}

export function SalesView({
  sales,
  onOpen,
  canCancel,
  canPay,
  canSeeProfit,
  onCancel,
  onPay,
  who,
  initialStatus,
}: {
  sales: Sale[];
  onOpen: (s: Sale) => void;
  canCancel: boolean;
  canPay: boolean;
  canSeeProfit: boolean;
  onCancel: (id: string, reason: string) => Promise<void>;
  onPay: (id: string, amount: number, method: string, note?: string) => Promise<void>;
  who: string;
  /** Filter status saat dibuka (mis. dari kartu Piutang di Ringkasan). */
  initialStatus?: Status;
}) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [staff, setStaff] = useState("");
  const [method, setMethod] = useState("");
  const [status, setStatus] = useState<Status>(initialStatus ?? "semua");
  const ask = useConfirm();
  const [payingId, setPayingId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState(PAYMENTS[0]);
  const [payNote, setPayNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState(false);

  const staffNames = useMemo(() => [...new Set(sales.map((s) => s.by ?? "-"))].sort(), [sales]);
  const list = useMemo(
    () =>
      sales.filter((s) => {
        const d = dayKey(s.at);
        if (from && d < from) return false;
        if (to && d > to) return false;
        if (staff && (s.by ?? "-") !== staff) return false;
        if (method && s.pay !== method && !s.payments.some((p) => p.method === method)) return false;
        if (status === "batal") return s.status === "batal";
        if (status === "lunas") return s.status === "ok" && owed(s) === 0;
        if (status === "piutang") return owed(s) > 0;
        return true;
      }),
    [sales, from, to, staff, method, status],
  );
  const sum = useMemo(() => summarize(list), [list]);
  const filtered = Boolean(from || to || staff || method || status !== "semua");
  const label = from || to ? `${from || "awal"} s/d ${to || "sekarang"}` : "Semua tanggal";
  const today = dayKey(new Date());
  const presets: [string, string, string][] = [
    ["Hari ini", today, today],
    ["7 hari terakhir", dayKey(Date.now() - 6 * 86_400_000), today],
    ["Bulan ini", `${today.slice(0, 8)}01`, today],
    ["Semua tanggal", "", ""],
  ];

  const exportCsv = () => {
    // Teks yang diawali = + - @ dianggap rumus oleh Excel; nama/alamat berasal dari pembeli publik, jadi diberi tanda petik. Nomor HP murni tetap.
    const esc = (v: string | number) => {
      const s = String(v);
      const formula = typeof v === "string" && /^[=+\-@\t\r]/.test(s) && !/^\+?[0-9\s()-]+$/.test(s);
      return `"${(formula ? `'${s}` : s).replaceAll('"', '""')}"`;
    };
    const head = ["No Kuitansi", "Waktu", "Status", "Pembeli", "HP", "Antar/Ambil", "Alamat", "Metode Bayar", "Kasir", "Produk", "Jumlah", "Harga Satuan", "Subtotal Barang", "Potongan", "Ongkir", "Total Tagihan", "Dibayar", "Sisa Tagihan", "Alasan Batal"];
    if (canSeeProfit) head.push("Modal Satuan");
    const rows: (string | number)[][] = [head];
    for (const s of list)
      s.items.forEach((i, n) => {
        const row: (string | number)[] = [
          s.id,
          formatWaktu(s.at),
          s.status === "batal" ? "Batal" : owed(s) > 0 ? "Piutang" : "Lunas",
          s.buyer || "-",
          s.phone || "-",
          s.delivery || "-",
          s.address || "-",
          s.pay,
          s.by ?? "-",
          i.name,
          i.qty,
          i.price,
          i.qty * i.price,
          // Nilai tingkat transaksi hanya di baris pertama agar jumlahnya tidak terhitung ganda di Excel.
          n === 0 ? s.discount : "",
          n === 0 ? s.shipping : "",
          n === 0 ? s.total : "",
          n === 0 ? s.paid : "",
          n === 0 ? owed(s) : "",
          n === 0 ? (s.cancelReason ?? "") : "",
        ];
        if (canSeeProfit) row.push(i.cost ?? "");
        rows.push(row);
      });
    const url = URL.createObjectURL(new Blob(["\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv;charset=utf-8;" }));
    const a = Object.assign(document.createElement("a"), {
      href: url,
      download: `laporan-penjualan-alba-${from || "awal"}_${to || "sekarang"}.csv`,
    });
    a.click();
    URL.revokeObjectURL(url);
  };

  const submitPay = async (s: Sale) => {
    const amount = Number(payAmount.replace(/\D/g, ""));
    if (!amount) return;
    const picked = await ask({
      title: `Catat pembayaran ${s.id}?`,
      lines: [
        ["Transaksi", `${s.id}${s.buyer ? ` · ${s.buyer}` : ""}`],
        ["Sisa tagihan", formatRp(owed(s))],
        ["Dibayar sekarang", formatRp(amount)],
        ["Metode", payMethod],
        ["Sisa setelah ini", formatRp(Math.max(0, owed(s) - amount))],
        ...(amount > owed(s) ? ["Jumlah melebihi sisa tagihan; server akan menolaknya."] : []),
      ],
      confirmLabel: "Catat pembayaran",
    });
    if (picked === null) return;
    setBusy(true);
    try {
      await onPay(s.id, amount, payMethod, payNote.trim() || undefined);
      setPayingId(null);
      setPayAmount("");
      setPayNote("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal mencatat pembayaran.");
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (s: Sale) => {
    const reason = await ask({
      title: `Batalkan transaksi ${s.id}?`,
      lines: [
        ["Transaksi", `${s.id}${s.buyer ? ` · ${s.buyer}` : ""}`],
        ["Total", formatRp(s.total)],
        "Stok barang dikembalikan dan transaksi tidak dihitung di omzet. Uang yang sudah diterima harus dikembalikan manual.",
      ],
      input: { label: "Alasan pembatalan (minimal 3 huruf)", minLength: 3 },
      confirmLabel: "Batalkan transaksi",
      danger: true,
    });
    if (reason === null) return;
    try {
      await onCancel(s.id, reason);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Gagal membatalkan transaksi.");
    }
  };

  // Panel grafik memakai seluruh transaksi (bukan hasil filter); transaksi batal tidak masuk omzet.
  const panel = useMemo(() => {
    const ok = sales.filter((s) => s.status === "ok");
    const byDay = new Map<string, { total: number; count: number }>();
    const byMethod: Record<string, number> = {};
    const byProduct = new Map<string, { name: string; sum: number }>();
    let profit = 0;
    let profitSales = 0;
    let lunas = 0;
    let piutang = 0;
    for (const s of ok) {
      const k = dayKey(s.at);
      const d = byDay.get(k) ?? { total: 0, count: 0 };
      d.total += goodsOf(s);
      d.count += 1;
      byDay.set(k, d);
      for (const p of s.payments) byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount;
      for (const i of s.items) {
        const cur = byProduct.get(i.slug) ?? { name: i.name, sum: 0 };
        cur.sum += i.qty * i.price;
        byProduct.set(i.slug, cur);
      }
      const c = costOf(s);
      if (c.complete) {
        profit += goodsOf(s) - c.cost;
        profitSales += 1;
      }
      if (owed(s) > 0) piutang += 1;
      else lunas += 1;
    }
    const days: AreaPoint[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const v = byDay.get(dayKey(d)) ?? { total: 0, count: 0 };
      const date = d.toLocaleDateString("id-ID", { day: "numeric", month: "short" });
      days.push({
        key: dayKey(d),
        label: i === 0 ? "Hari ini" : String(d.getDate()),
        sub: `${d.toLocaleDateString("id-ID", { weekday: "short" })}, ${date}`,
        value: v.total,
        count: v.count,
        today: i === 0,
      });
    }
    const colors = ["#d90700", "#167a3c", "#1d6b82", "#e0a100", "#a95d00", "#c9bdab"];
    return {
      omzet: ok.reduce((a, s) => a + goodsOf(s), 0),
      count: ok.length,
      owed: ok.reduce((a, s) => a + owed(s), 0),
      owedCount: piutang,
      profit,
      profitSales,
      days,
      methods: Object.entries(byMethod)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([label, value], i) => ({ label, value, color: colors[i % colors.length] })),
      top: [...byProduct.values()]
        .sort((a, b) => b.sum - a.sum)
        .slice(0, 5)
        .map((p) => ({ label: p.name, value: p.sum, display: money(p.sum) })),
      status: [
        { label: "Lunas", value: lunas, color: "#167a3c" },
        { label: "Piutang", value: piutang, color: "#e0a100" },
        { label: "Batal", value: sales.length - ok.length, color: "#c9bdab" },
      ].filter((x) => x.value > 0),
    };
  }, [sales]);
  const empty = (text: string) => <p className="adm-empty">{text}</p>;

  return (
    <div className="adm-sold">
      <div className="dv-tab">
        <div className="dv-strip">
          <Kpi label="Omzet" value={money(panel.omzet)} sub="Tanpa transaksi batal" color="#d90700" />
          <Kpi label="Transaksi" value={String(panel.count)} sub="Transaksi berhasil" color="#1d6b82" />
          <Kpi label="Piutang" value={money(panel.owed)} sub={`${panel.owedCount} transaksi belum lunas`} color="#a95d00" />
          {canSeeProfit && panel.profitSales > 0 && (
            <Kpi
              label="Laba"
              value={money(panel.profit)}
              sub={panel.profitSales < panel.count ? `Dari ${panel.profitSales} transaksi bermodal lengkap` : "Omzet dikurangi modal"}
              color="#167a3c"
            />
          )}
        </div>
        <ChartCard title="Omzet 14 hari terakhir" hint="Semua transaksi, tanpa filter">
          <AreaChart points={panel.days} format={money} />
        </ChartCard>
        <div className="dv-two">
          <ChartCard title="Metode pembayaran" hint="Uang masuk per metode">
            {panel.methods.length ? <DonutLegend slices={panel.methods} center={shortRp(panel.methods.reduce((a, m) => a + m.value, 0))} sub="uang masuk" format={money} /> : empty("Belum ada pembayaran.")}
          </ChartCard>
          <ChartCard title="Status transaksi" hint="Lunas, piutang, dan batal">
            {panel.status.length ? <DonutLegend slices={panel.status} center={String(sales.length)} sub="transaksi" /> : empty("Belum ada transaksi.")}
          </ChartCard>
        </div>
        <ChartCard title="5 produk terlaris" hint="Menurut omzet">
          {panel.top.length ? <HBars items={panel.top} /> : empty("Belum ada penjualan.")}
        </ChartCard>
      </div>
      <div className="adm-stats">
        <p>
          <span>Omzet</span>
          <b>{money(sum.omzet)}</b>
        </p>
        <p>
          <span>Transaksi</span>
          <b>{sum.ok.length}</b>
          {sum.cancelled ? <small>{sum.cancelled} batal</small> : null}
        </p>
        <p>
          <span>Terjual</span>
          <b>{sum.packs} pack</b>
        </p>
        <p>
          <span>Piutang</span>
          <b>{money(sum.owed)}</b>
        </p>
        {sum.discount > 0 ? (
          <p>
            <span>Potongan</span>
            <b>{money(sum.discount)}</b>
          </p>
        ) : null}
        {sum.shipping > 0 ? (
          <p>
            <span>Ongkir</span>
            <b>{money(sum.shipping)}</b>
            <small>di luar omzet dan laba</small>
          </p>
        ) : null}
        {canSeeProfit ? (
          <p>
            <span>Laba kotor</span>
            <b>{sum.profitSales ? money(sum.profit) : "-"}</b>
            {sum.costUnknown > 0 ? <small>{sum.costUnknown} transaksi belum ada modal</small> : null}
          </p>
        ) : null}
      </div>

      <div className="adm-pos-chips adm-chips-wrap" role="group" aria-label="Periode cepat">
        {presets.map(([text, f, t]) => (
          <button
            key={text}
            type="button"
            className="chip"
            data-on={from === f && to === t}
            onClick={() => {
              setFrom(f);
              setTo(t);
            }}
          >
            {text}
          </button>
        ))}
      </div>

      <div className="adm-bar" style={{ flexWrap: "wrap", gap: "0.6rem" }}>
        <label className="field" style={{ margin: 0 }}>
          <span>Dari</span>
          <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field" style={{ margin: 0 }}>
          <span>Sampai</span>
          <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </label>
        {staffNames.length > 1 ? (
          <label className="field" style={{ margin: 0 }}>
            <span>Kasir</span>
            <select value={staff} onChange={(e) => setStaff(e.target.value)}>
              <option value="">Semua</option>
              {staffNames.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="field" style={{ margin: 0 }}>
          <span>Metode</span>
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="">Semua</option>
            {[...PAYMENTS, "Piutang"].map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="field" style={{ margin: 0 }}>
          <span>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
            <option value="semua">Semua</option>
            <option value="lunas">Lunas</option>
            <option value="piutang">Piutang</option>
            <option value="batal">Batal</option>
          </select>
        </label>
        {filtered ? (
          <button
            className="link-btn"
            type="button"
            onClick={() => {
              setFrom("");
              setTo("");
              setStaff("");
              setMethod("");
              setStatus("semua");
            }}
          >
            Reset
          </button>
        ) : null}
        <button className="btn" type="button" disabled={!list.length} onClick={exportCsv}>
          <Icon name="download" size={16} />
          Ekspor CSV
        </button>
        <button className="btn" type="button" disabled={!list.length} onClick={() => setReport(true)}>
          <Icon name="printer" size={16} />
          Laporan Tutup Kasir
        </button>
      </div>

      {list.length === 0 ? (
        <p className="adm-empty">Belum ada penjualan{filtered ? " untuk filter ini" : ""}.</p>
      ) : (
        <>
          <div className="dash-card">
            <h3>Uang masuk</h3>
            <ol className="adm-rank">
              {Object.entries(sum.byMethod).map(([m, n]) => (
                <li key={m}>
                  <span>{m}</span>
                  <span />
                  <b>{money(n)}</b>
                </li>
              ))}
              {sum.owed > 0 ? (
                <li>
                  <span>Piutang</span>
                  <span />
                  <b>{money(sum.owed)}</b>
                </li>
              ) : null}
            </ol>
          </div>

          <div className="dash-card">
            <h3>Produk terjual</h3>
            <ol className="adm-rank">
              {sum.products.map((r) => (
                <li key={r.name}>
                  <span>{r.name}</span>
                  <span>{r.qty} terjual</span>
                  <b>{money(r.sum)}</b>
                </li>
              ))}
            </ol>
          </div>

          <div className="dash-card">
            <h3>Transaksi</h3>
            <ul className="adm-list">
              {list.map((s) => {
                const left = owed(s);
                return (
                  <li key={s.id} className="adm-tx" data-batal={s.status === "batal"}>
                    <button type="button" onClick={() => onOpen(s)} title="Buka kuitansi">
                      <span>
                        <strong>{s.id}</strong>
                        {s.status === "batal" ? <em className="adm-tag">Batal</em> : null}
                        {left > 0 ? <em className="adm-tag">Piutang</em> : null}
                        {overdue(s) ? <em className="adm-tag" style={{ background: "#fde4e2", color: "#a30500" }}>Lewat tempo</em> : null}
                        <small>
                          {formatWaktu(s.at)}
                          {s.buyer ? ` · ${s.buyer}` : ""} · {s.pay === "Piutang" && left === 0 ? "Piutang lunas" : s.pay}
                          {s.discount > 0 ? ` · potongan ${money(s.discount)}` : ""}
                          {s.shipping > 0 ? ` · ongkir ${money(s.shipping)}` : ""}
                          {left > 0 && s.dueDate ? ` · jatuh tempo ${formatDue(s.dueDate)}` : ""}
                          {s.by ? ` · ${s.by}` : ""}
                        </small>
                      </span>
                      <b>{money(s.total)}</b>
                    </button>
                    <span className="adm-tx-actions">
                      {canPay && left > 0 ? (
                        <button
                          className="link-btn"
                          type="button"
                          onClick={() => {
                            setPayingId(payingId === s.id ? null : s.id);
                            setPayAmount(String(left));
                          }}
                        >
                          Bayar sisa {money(left)}
                        </button>
                      ) : null}
                      {canCancel && s.status === "ok" ? (
                        <button className="link-btn adm-danger" type="button" onClick={() => cancel(s)}>
                          Batalkan
                        </button>
                      ) : null}
                    </span>
                    {payingId === s.id ? (
                      <div className="adm-tx-pay">
                        <label className="field">
                          <span>Jumlah (Rp), sisa {money(left)}</span>
                          <input value={payAmount} onChange={(e) => setPayAmount(e.target.value.replace(/\D/g, ""))} inputMode="numeric" />
                        </label>
                        <label className="field">
                          <span>Metode</span>
                          <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                            {PAYMENTS.map((m) => (
                              <option key={m}>{m}</option>
                            ))}
                          </select>
                        </label>
                        <label className="field">
                          <span>Catatan</span>
                          <input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="Opsional" />
                        </label>
                        <button className="btn btn-red btn-sm" type="button" disabled={busy || !payAmount} onClick={() => submitPay(s)}>
                          Simpan
                        </button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}

      {report ? (
        <div className="rc-bg" onClick={() => setReport(false)} role="presentation">
          <div className="rc-wrap rc-wide" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Laporan tutup kasir">
            <article className="receipt rc-report">
              <header>
                <h2>Laporan Tutup Kasir</h2>
                <p>{contact.name} · {contact.company}</p>
                <p>Periode: {label}{staff ? ` · ${staff}` : ""}</p>
                <p>Dicetak {formatWaktu(new Date().toISOString())} oleh {who}</p>
              </header>
              <p className="rc-total"><span>Omzet</span><b>{money(sum.omzet)}</b></p>
              <p className="rc-pay">{sum.ok.length} transaksi, {sum.packs} pack{sum.cancelled ? `, ${sum.cancelled} batal` : ""}{sum.discount ? `, potongan ${money(sum.discount)}` : ""}{sum.shipping ? `, ongkir ${money(sum.shipping)} (di luar omzet)` : ""}</p>
              <h3 className="rc-h">Uang masuk</h3>
              {Object.entries(sum.byMethod).map(([m, n]) => (
                <p key={m} className="rc-pay rc-row"><span>{m}</span><b>{money(n)}</b></p>
              ))}
              <p className="rc-pay rc-row"><span>Total uang masuk</span><b>{money(Object.values(sum.byMethod).reduce((a, n) => a + n, 0))}</b></p>
              {sum.owed > 0 ? <p className="rc-pay rc-row"><span>Piutang belum dibayar</span><b>{money(sum.owed)}</b></p> : null}
              {Object.keys(sum.byStaff).length > 1 ? (
                <>
                  <h3 className="rc-h">Per kasir/sales</h3>
                  {Object.entries(sum.byStaff).map(([n, v]) => (
                    <p key={n} className="rc-pay rc-row"><span>{n} ({v.n} transaksi)</span><b>{money(v.sum)}</b></p>
                  ))}
                </>
              ) : null}
              <h3 className="rc-h">Produk terjual</h3>
              {sum.products.map((r) => (
                <p key={r.name} className="rc-pay rc-row"><span>{r.name} × {r.qty}</span><b>{money(r.sum)}</b></p>
              ))}
              {sum.cancelled > 0 ? (
                <p className="rc-pay">Transaksi batal tidak dihitung di omzet. Uang yang sudah diterima dari transaksi batal harus dikembalikan.</p>
              ) : null}
            </article>
            <div className="rc-actions">
              <button className="btn btn-red" type="button" onClick={() => window.print()}>
                Cetak / PDF
              </button>
              <button className="btn" type="button" style={{ gridColumn: "1 / -1" }} onClick={() => setReport(false)}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
