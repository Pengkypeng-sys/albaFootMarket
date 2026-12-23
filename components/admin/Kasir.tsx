"use client";

import { useEffect, useMemo, useState } from "react";
import { categories, formatRp, thumb, unitPrice, type Product } from "@/data/products";
import { newOrderRef, parseOrderMessage } from "@/lib/cart";
import { uploadSlip } from "@/lib/logoImage";
import { orderSlipImage } from "@/lib/orderImage";
import type { Order } from "@/lib/orders";
import { customerDiscount, phoneKey, wibDate, type Customer } from "@/lib/customers";
import { PAYMENTS } from "@/lib/payments";
import { dayKey, formatDue, goodsOf, LOW_STOCK, saleTotal, useSales, type Delivery, type SaleInput, type SaleItem } from "@/lib/sales";
import { ChartCard, Columns, Kpi } from "./Charts";
import { useConfirm } from "./Confirm";
import { ConfirmSale } from "./ConfirmSale";
import { OrderSlipReady } from "./OrderSlipReady";
import { QrisModal, useQris } from "./Qris";
import "./Kasir-charts.css";

/** Pesanan yang akan diproses; `nonce` berubah tiap kali agar pesanan yang sama bisa dimuat ulang. */
export type KasirPrefill = { order: Order; nonce: number };

/** Hanya angka; kosong = 0. */
const num = (s: string) => Number(s.replace(/\D/g, "")) || 0;

export function Kasir({
  priced,
  stockOf,
  onSave,
  onCreateOrder,
  canWholesale,
  canPrice,
  canDiscount,
  canCredit,
  customers,
  prefill,
  onPrefillDone,
}: {
  priced: Product[];
  stockOf: (slug: string) => number | undefined;
  onSave: (s: SaleInput) => Promise<void>;
  /** Mencatat pesanan belum bayar (slip pesanan); mengembalikan pesanan dari server. */
  onCreateOrder: (body: Record<string, unknown>) => Promise<Order>;
  canWholesale: boolean;
  /** Boleh mengetik harga satuan manual (izin `price`: Pemilik, Sales kanvasing). */
  canPrice: boolean;
  canDiscount: boolean;
  canCredit: boolean;
  customers: Customer[];
  prefill: KasirPrefill | null;
  onPrefillDone: () => void;
}) {
  const ask = useConfirm();
  const [qty, setQty] = useState<Record<string, number>>({});
  const [buyer, setBuyer] = useState("");
  const [phone, setPhone] = useState("");
  const [delivery, setDelivery] = useState<Delivery>("");
  const [address, setAddress] = useState("");
  const [pay, setPay] = useState(PAYMENTS[0]);
  const [wholesale, setWholesale] = useState(false);
  const [discount, setDiscount] = useState("");
  const [shipping, setShipping] = useState("");
  const [paidText, setPaidText] = useState("");
  const [received, setReceived] = useState("");
  const [note, setNote] = useState("");
  const [orderId, setOrderId] = useState("");
  const [orderDeposit, setOrderDeposit] = useState(0);
  const [search, setSearch] = useState("");
  const [activeCat, setActiveCat] = useState("semua");
  const [orderText, setOrderText] = useState("");
  const [orderInfo, setOrderInfo] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [slip, setSlip] = useState<{ order: Order; url: string | null; blob: Blob | null } | null>(null);
  const [slipBusy, setSlipBusy] = useState(false);
  const [customerId, setCustomerId] = useState<number | null>(null);
  /** Harga satuan manual per barang (slug -> teks angka); kosong = harga katalog/grosir otomatis. Hanya akun berizin grosir. */
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [qrisSrc] = useQris();
  const [showQr, setShowQr] = useState(false);

  const filteredPriced = useMemo(() => {
    return priced.filter((p) => {
      const matchCat = activeCat === "semua" || p.category === activeCat;
      const matchQuery =
        !search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        p.summary.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchQuery;
    });
  }, [priced, activeCat, search]);

  // Ringkasan "Hari ini" di atas kasir: omzet 7 hari terakhir dan transaksi per jam (WIB).
  const { sales } = useSales();
  const today = useMemo(() => {
    const ok = sales.filter((s) => s.status === "ok");
    const revenue = new Map<string, number>();
    for (const s of ok) revenue.set(dayKey(s.at), (revenue.get(dayKey(s.at)) ?? 0) + goodsOf(s));
    const week = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      return revenue.get(dayKey(d)) ?? 0;
    });
    const todayKey = dayKey(new Date());
    const list = ok.filter((s) => dayKey(s.at) === todayKey);
    const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", hour: "2-digit", hourCycle: "h23" });
    const hours = Array.from({ length: 17 }, (_, i) => ({ label: String(i + 6).padStart(2, "0"), count: 0 }));
    for (const s of list) {
      const h = hours[Number(hourFmt.format(new Date(s.at))) - 6];
      if (h) h.count += 1;
    }
    const total = list.reduce((sum, s) => sum + goodsOf(s), 0);
    const peak = Math.max(...hours.map((h) => h.count));
    return { week, count: list.length, total, avg: list.length ? Math.round(total / list.length) : 0, hours, peak };
  }, [sales]);

  const customer = customers.find((c) => c.id === customerId);
  // Pelanggan grosir dapat harga grosir otomatis; diskon pelanggan dan potongan manual: yang lebih besar dipakai (server menghitung sama).
  const ws = wholesale || customer?.type === "grosir";
  const items: SaleItem[] = priced
    .filter((p) => qty[p.slug] > 0)
    .map((p) => {
      const auto = unitPrice(p, qty[p.slug], ws);
      const typed = canPrice ? Math.min(num(prices[p.slug] ?? ""), 100_000_000) : 0;
      return { slug: p.slug, name: p.name, pack: p.pack, qty: qty[p.slug], price: typed > 0 ? typed : auto, ...(typed > 0 && typed !== auto ? { manual: true } : {}) };
    });
  const subtotal = saleTotal(items);
  const totalItemsCount = items.reduce((a, i) => a + i.qty, 0);
  const [confirming, setConfirming] = useState(false);
  const over = items.filter((i) => i.qty > (stockOf(i.slug) ?? Infinity));

  // Tagihan: subtotal - potongan + ongkir; DP pesanan dihitung sudah dibayar; sisanya dibayar sekarang atau jadi piutang.
  const manual = canDiscount ? Math.min(num(discount), subtotal) : 0;
  const disc = Math.min(Math.max(manual, customerDiscount(subtotal, customer)), subtotal);
  // Ongkir hanya untuk pesanan antar (server menolak ongkir bila bukan antar); ditagihkan di atas barang setelah potongan.
  const ship = delivery === "antar" ? Math.min(num(shipping), 5_000_000) : 0; // batas sama dengan server
  const net = subtotal - disc + ship;
  const dp = Math.min(orderDeposit, net);
  const dueNow = net - dp;
  // Pelanggan bertempo (TOP): tagihan otomatis jadi piutang (Dibayar 0) sampai jatuh tempo; semua akun kasir boleh, server menegakkannya.
  const terms = customer?.termDays ?? 0;
  const creditOk = canCredit || terms > 0;
  const explicitPaid = creditOk && (paidText !== "" || terms > 0);
  const paidNow = explicitPaid ? Math.min(num(paidText), dueNow) : dueNow;
  const owedLater = dueNow - paidNow;
  const dueDate = owedLater > 0 && terms > 0 ? wibDate(terms) : "";
  const cash = pay === "Tunai" && paidNow > 0;
  const recv = num(received);
  const short = cash && recv > 0 && recv < paidNow;
  const change = cash && recv >= paidNow && recv > 0 ? recv - paidNow : 0;
  // Pecahan uang yang biasa diberikan pembeli: pembulatan ke atas yang berbeda dari jumlah pas, maksimal tiga.
  const cashChoices = cash
    ? [...new Set([5000, 10000, 20000, 50000, 100000].map((u) => Math.ceil(paidNow / u) * u))].filter((v) => v > paidNow).sort((a, b) => a - b).slice(0, 3)
    : [];

  const setCount = (p: Product, n: number) =>
    setQty((m) => ({ ...m, [p.slug]: Math.min(stockOf(p.slug) ?? Infinity, Math.max(0, n)) }));

  const reset = () => {
    setQty({});
    setPrices({});
    setBuyer("");
    setPhone("");
    setDelivery("");
    setAddress("");
    setDiscount("");
    setShipping("");
    setPaidText("");
    setReceived("");
    setNote("");
    setOrderId("");
    setOrderDeposit(0);
    setWholesale(false);
    setCustomerId(null);
    setOrderText("");
    setOrderInfo(null);
  };

  /** Slip pesanan: catat sebagai Pesanan (belum bayar, stok belum berkurang), buat PNG-nya, lalu kirim ke pembeli. */
  const makeSlip = async () => {
    if (!items.length || slipBusy) return;
    if (delivery !== "ambil" && delivery !== "antar") {
      alert("Pilih Pengambilan: Ambil di toko atau Antar, lalu buat slip pesanan.");
      return;
    }
    const picked = await ask({
      title: "Buat slip pesanan?",
      lines: [
        ["Pembeli", buyer.trim()],
        ["No. HP", phone.trim()],
        ["Pengambilan", delivery === "antar" ? "Antar" : "Ambil di toko"],
        ...(delivery === "antar" ? [["Alamat antar", address.trim()] as [string, string]] : []),
        ...items.map((i): [string, string] => [i.name, `${i.qty} pack`]),
        `Belum ada pembayaran dan stok belum berkurang. Harga ${ws ? "grosir" : "eceran"}${customer && customerDiscount(subtotal, customer) > 0 ? " dan diskon pelanggan dipakai" : " dipakai"}; potongan manual dan ongkir dihitung saat pesanan diproses di Kasir.`,
      ],
      confirmLabel: "Buat slip",
    });
    if (picked === null) return;
    setSlipBusy(true);
    try {
      const ref = newOrderRef();
      const order = await onCreateOrder({
        ref,
        name: buyer.trim(),
        phone: phone.trim(),
        mode: delivery,
        address: delivery === "antar" ? address.trim() : "",
        note: note.trim(),
        items: items.map((i) => ({ slug: i.slug, qty: i.qty, ...(i.manual ? { price: i.price } : {}) })),
        // Server menghitung harga grosir dan diskon pelanggan sendiri, sama seperti transaksi.
        ...(customerId !== null ? { customerId } : {}),
        ...(wholesale ? { wholesale: true } : {}),
      });
      const blob = await orderSlipImage({ ...order, ref }, "baru").catch(() => null);
      const url = blob ? await uploadSlip("order", ref, blob) : null;
      setSlip({ order, url, blob });
      reset();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Slip pesanan gagal dibuat.");
    } finally {
      setSlipBusy(false);
    }
  };

  const save = async () => {
    if (over.length || short || saving) return;
    setSaving(true);
    try {
      await onSave({
        buyer: buyer.trim(),
        pay,
        note: note.trim(),
        items,
        wholesale,
        ...(manual > 0 ? { discount: manual } : {}),
        ...(customerId !== null ? { customerId } : {}),
        ...(ship > 0 ? { shipping: ship } : {}),
        ...(explicitPaid ? { paid: paidNow } : {}),
        ...(cash && recv > 0 ? { received: recv } : {}),
        phone: phone.trim(),
        address: delivery === "antar" ? address.trim() : "",
        delivery,
        ...(orderId ? { orderId } : {}),
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Transaksi gagal disimpan.");
      setSaving(false);
      return;
    }
    setSaving(false);
    reset();
    setConfirming(false);
  };

  /** Isi kasir dari pesanan yang dipilih di tab Pesanan. */
  useEffect(() => {
    if (!prefill) return;
    const o = prefill.order;
    const next: Record<string, number> = {};
    const skipped: string[] = [];
    for (const l of o.items) {
      const p = priced.find((x) => x.slug === l.slug);
      if (!p) {
        skipped.push(`${l.name} (belum punya harga)`);
        continue;
      }
      const q = Math.min(l.qty, stockOf(p.slug) ?? l.qty);
      if (q < l.qty) skipped.push(`${p.name} (diminta ${l.qty}, stok ${stockOf(p.slug)})`);
      if (q > 0) next[p.slug] = (next[p.slug] ?? 0) + q;
    }
    setQty(next);
    setBuyer(o.name);
    setPhone(o.phone);
    setDelivery(o.delivery);
    setAddress(o.address);
    setNote(o.note ? `Pesanan ${o.id}. ${o.note}` : `Pesanan ${o.id}`);
    setOrderId(o.id);
    setOrderDeposit(o.deposit);
    setWholesale(false);
    // Pesanan buatan staf membawa pelanggannya (harga slip = harga transaksi); pesanan website dicocokkan lewat nomor HP.
    const match = o.customerId !== undefined && customers.some((c) => c.id === o.customerId) ? { id: o.customerId, warn: "" } : matchCustomer(o.phone);
    setCustomerId(match.id);
    // Slip buatan staf bisa memuat harga manual (B2B). Akun berizin grosir membawanya; akun lain diberi tahu bahwa total bisa berbeda dari slip.
    const wsOrder = customers.find((c) => c.id === match.id)?.type === "grosir";
    const carried: Record<string, string> = {};
    if (o.source === "staff") {
      for (const l of o.items) {
        const p = priced.find((x) => x.slug === l.slug);
        const q = next[l.slug];
        if (!p || !q || l.price === undefined || l.price === unitPrice(p, q, wsOrder)) continue;
        if (canPrice) carried[l.slug] = String(l.price);
        else skipped.push(`${l.name} (harga slip ${formatRp(l.price)} diatur Pemilik atau Sales kanvasing; total di Kasir bisa berbeda)`);
      }
    }
    setPrices(carried);
    setDiscount("");
    setPaidText("");
    setReceived("");
    setOrderInfo({
      ok: skipped.length === 0 && !match.warn,
      text:
        (skipped.length ? `Dimuat sebagian. Periksa: ${skipped.join("; ")}. ` : `Pesanan ${o.id} dimuat. `) +
        (o.deposit > 0 ? `DP ${formatRp(o.deposit)} sudah dihitung sebagai pembayaran.` : "Cek lalu simpan transaksi.") +
        match.warn,
    });
    onPrefillDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefill]);

  /** Isi keranjang kasir dari teks pesanan WhatsApp pelanggan (kode pesanan di akhir pesan). */
  const loadOrder = () => {
    const parsed = parseOrderMessage(orderText);
    if (!parsed || parsed.items.length === 0) {
      setOrderInfo({ ok: false, text: "Kode pesanan tidak ditemukan. Tempel seluruh pesan WhatsApp dari pelanggan." });
      return;
    }
    const next: Record<string, number> = {};
    const skipped: string[] = [];
    for (const l of parsed.items) {
      const p = priced.find((x) => x.slug === l.slug);
      if (!p) skipped.push(`${l.slug} (tidak ada/belum berharga)`);
      else {
        const q = Math.min(l.qty, stockOf(p.slug) ?? l.qty);
        if (q < l.qty) skipped.push(`${p.name} (diminta ${l.qty}, stok ${stockOf(p.slug)})`);
        if (q > 0) next[p.slug] = (next[p.slug] ?? 0) + q;
      }
    }
    setQty(next);
    setPrices({});
    setBuyer(parsed.name);
    setPhone(parsed.phone);
    setDelivery(parsed.mode);
    setAddress(parsed.address);
    setNote(parsed.note ? `Pesanan WhatsApp. ${parsed.note}` : "Pesanan WhatsApp");
    setOrderId("");
    const match = matchCustomer(parsed.phone);
    setCustomerId(match.id);
    setOrderDeposit(0);
    setOrderInfo({
      ok: skipped.length === 0 && !match.warn,
      text: (skipped.length ? `Dimuat sebagian. Periksa: ${skipped.join("; ")}` : "Pesanan dimuat. Cek lalu simpan transaksi.") + match.warn,
    });
  };

  /**
   * Cocokkan nomor HP pesanan ke pelanggan. Nomor itu diisi pembeli dan belum terverifikasi, jadi pelanggan grosir atau
   * berdiskon tidak dipilih otomatis (harga khusus); kasir memilihnya sendiri bila memang orangnya.
   */
  const matchCustomer = (phone: string) => {
    const c = customers.find((x) => x.phone && phoneKey(x.phone) === phoneKey(phone));
    if (!c) return { id: null, warn: "" };
    if (c.type === "umum" && c.discountPct === 0) return { id: c.id, warn: "" };
    return { id: null, warn: ` Nomor ini cocok dengan pelanggan ${c.type === "grosir" ? "grosir" : "berdiskon"} ${c.name}; pilih di "Pelanggan terdaftar" bila memang orangnya.` };
  };

  return (
    <>
    <div className="dv-tab dvx-kasir">
      <div className="dv-strip">
        <Kpi label="Omzet hari ini" value={formatRp(today.total)} sub="7 hari terakhir" color="#d90700" series={today.week} />
        <Kpi label="Transaksi hari ini" value={String(today.count)} color="#1d6b82" />
        <Kpi label="Rata-rata per transaksi" value={formatRp(today.avg)} color="#a95d00" />
      </div>
      <div className="dvx-kasir-chart">
        <ChartCard title="Transaksi per jam" hint="Hari ini, 06.00–22.00">
          {today.count ? (
            <Columns
              items={today.hours.map((h) => ({ label: h.label, value: h.count, tip: `${h.label}.00 · ${h.count} transaksi`, hi: h.count === today.peak }))}
              every={2}
              height={90}
            />
          ) : (
            <p className="muted">Belum ada transaksi hari ini.</p>
          )}
        </ChartCard>
      </div>
    </div>
    <div className="adm-kasir">
      <div className="adm-pos-catalog">
        {/* Filter & Pencarian Cepat di Kasir */}
        <div className="adm-pos-filter-bar">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari produk"
            className="adm-pos-search"
          />
          <div className="adm-pos-chips">
            <button type="button" className="chip" data-on={activeCat === "semua"} onClick={() => setActiveCat("semua")}>
              Semua
            </button>
            {categories
              .filter((c) => c.id !== "semua")
              .map((c) => (
                <button key={c.id} type="button" className="chip" data-on={activeCat === c.id} onClick={() => setActiveCat(c.id)}>
                  {c.label}
                </button>
              ))}
          </div>
        </div>

        {/* Daftar Produk Kasir */}
        <ul className="adm-pick">
          {filteredPriced.map((p) => {
            const left = stockOf(p.slug);
            const isSelected = (qty[p.slug] ?? 0) > 0;
            return (
              <li key={p.slug} data-cat={p.category} data-on={isSelected}>
                <div className="adm-pick-img-wrap">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumb(p.image, 100)} alt={p.name} width={42} height={42} />
                </div>
                <div className="adm-pick-info">
                  <strong>{p.name}</strong>
                  <small>
                    {p.pack ? `${p.pack} · ` : ""}
                    <b style={{ color: "var(--red)" }}>{formatRp(unitPrice(p, Math.max(qty[p.slug] ?? 0, 1), wholesale))}</b>
                    {wholesale && p.wholesalePrice && p.wholesaleMin ? <em> · grosir min {p.wholesaleMin}</em> : null}
                    {left !== undefined && <em data-low={left <= LOW_STOCK}> · {left <= 0 ? "stok habis" : `stok ${left}`}</em>}
                  </small>
                </div>
                <span className="qty">
                  <button type="button" aria-label={`Kurangi ${p.name}`} onClick={() => setCount(p, (qty[p.slug] ?? 0) - 1)}>
                    −
                  </button>
                  <input
                    aria-label={`Jumlah ${p.name}`}
                    inputMode="numeric"
                    autoComplete="off"
                    value={qty[p.slug] ?? 0}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setCount(p, Number(e.target.value.replace(/\D/g, "").slice(0, 6)))}
                  />
                  <button
                    type="button"
                    aria-label={`Tambah ${p.name}`}
                    disabled={left !== undefined && (qty[p.slug] ?? 0) >= left}
                    onClick={() => setCount(p, (qty[p.slug] ?? 0) + 1)}
                  >
                    +
                  </button>
                </span>
              </li>
            );
          })}
        </ul>

        {/* Tombol Cepat Melayang Bayar di Layar HP */}
        {totalItemsCount > 0 && (
          <div className="adm-pos-mobile-bar">
            <div className="adm-pos-mobile-info">
              <span className="adm-pos-mobile-badge">{totalItemsCount} item</span>
              <strong className="adm-pos-mobile-total">{formatRp(net)}</strong>
            </div>
            <button
              type="button"
              className="btn btn-red adm-pos-mobile-jump"
              onClick={() => document.getElementById("adm-pay-section")?.scrollIntoView({ behavior: "smooth" })}
            >
              Bayar Sekarang ↓
            </button>
          </div>
        )}
      </div>

      {/* Sisi Ringkasan Transaksi Pembeli */}
      <aside className="adm-pay" id="adm-pay-section">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
          <h2 style={{ margin: 0 }}>Detail Transaksi</h2>
          {items.length > 0 || orderId ? (
            <button
              type="button"
              className="link-btn"
              style={{ color: "var(--red)" }}
              onClick={async () => {
                const picked = await ask({
                  title: "Kosongkan semua isian?",
                  lines: [`${items.length} barang dan semua isian pembeli di kasir akan dihapus (belum ada transaksi yang tersimpan).`],
                  confirmLabel: "Kosongkan",
                  danger: true,
                });
                if (picked !== null) reset();
              }}
            >
              Kosongkan semua
            </button>
          ) : null}
        </div>
        {items.length > 0 ? (
          <ul aria-label="Belanjaan" style={{ listStyle: "none", padding: 0, margin: "0.8rem 0", display: "grid", gap: "0.15rem" }}>
            {items.map((i) => (
              <li key={i.slug} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", fontSize: "0.92rem" }}>
                <span>
                  {i.qty} × {i.name}
                  {i.pack ? ` (${i.pack})` : ""}
                </span>
                <span style={{ whiteSpace: "nowrap" }}>
                  {canPrice ? (
                    <input
                      aria-label={`Harga satuan ${i.name} (Rp)`}
                      title={i.manual ? "Harga manual; kosongkan untuk kembali ke harga otomatis" : "Ketik harga satuan untuk harga grosir/B2B manual"}
                      value={prices[i.slug] ?? ""}
                      onChange={(e) => setPrices((m) => ({ ...m, [i.slug]: e.target.value.replace(/\D/g, "").slice(0, 9) }))}
                      inputMode="numeric"
                      placeholder={String(unitPrice(priced.find((p) => p.slug === i.slug)!, i.qty, ws))}
                      autoComplete="off"
                      style={{ width: "5.5rem", marginRight: "0.4rem", padding: "0.2rem 0.4rem", borderRadius: 8, border: i.manual ? "1.5px solid #e0a000" : "1px solid #d8cdb8", textAlign: "right" }}
                    />
                  ) : null}
                  <b>{formatRp(i.qty * i.price)}</b>
                  <button
                    type="button"
                    className="link-btn"
                    aria-label={`Hapus ${i.name} dari belanjaan`}
                    style={{ padding: "0.4rem 0.6rem" }}
                    onClick={() => setQty((m) => ({ ...m, [i.slug]: 0 }))}
                  >
                    ✕
                  </button>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        <details className="adm-order-import" open={Boolean(orderInfo)}>
          <summary>Tempel pesan WhatsApp</summary>
          <textarea
            rows={4}
            value={orderText}
            onChange={(e) => setOrderText(e.target.value)}
            placeholder="Tempel pesan pelanggan"
            aria-label="Teks pesanan WhatsApp"
          />
          <button type="button" className="btn btn-sm" disabled={!orderText.trim()} onClick={loadOrder}>
            Isi kasir
          </button>
          {orderInfo ? (
            <p className="fine" data-ok={orderInfo.ok} role="status">
              {orderInfo.text}
            </p>
          ) : null}
        </details>

        {customers.length > 0 || customer ? (
          <div className="field">
            Pelanggan terdaftar
            {customer ? (
              <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.2rem 0.6rem" }}>
                <strong>{customer.name}</strong>
                {customer.type === "grosir" ? <small>harga grosir otomatis</small> : null}
                {customer.discountPct > 0 ? <small>diskon {customer.discountPct}%</small> : null}
                <button type="button" className="link-btn" onClick={() => setCustomerId(null)}>
                  Lepas
                </button>
              </span>
            ) : (
              <select
                value=""
                onChange={(e) => {
                  const c = customers.find((x) => x.id === Number(e.target.value));
                  if (!c) return;
                  setCustomerId(c.id);
                  setBuyer(c.name);
                  setPhone(c.phone);
                  if (c.address) setAddress(c.address);
                }}
              >
                <option value="">Pilih pelanggan…</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.type === "grosir" ? " (grosir)" : ""}
                    {c.phone ? ` · ${c.phone}` : ""}
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : null}

        <div className="adm-pay-row">
          <label className="field">
            Pembeli
            <input value={buyer} onChange={(e) => setBuyer(e.target.value)} placeholder="Nama" autoComplete="off" />
          </label>
          <label className="field">
            HP
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="0812…" autoComplete="off" />
          </label>
        </div>
        <label className="field">
          Pengambilan
          <select value={delivery} onChange={(e) => setDelivery(e.target.value as Delivery)}>
            <option value="">Beli di toko</option>
            <option value="ambil">Ambil di toko</option>
            <option value="antar">Antar</option>
          </select>
        </label>
        {delivery === "antar" ? (
          <label className="field">
            Alamat antar
            <textarea rows={2} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="off" />
          </label>
        ) : null}

        {delivery === "antar" ? (
          <label className="field">
            Ongkir (Rp)
            <input value={shipping} onChange={(e) => setShipping(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="0 = tanpa ongkir" autoComplete="off" />
          </label>
        ) : null}

        {canWholesale ? (
          <label className="adm-check">
            <input type="checkbox" checked={wholesale} onChange={(e) => setWholesale(e.target.checked)} />
            <span>Harga grosir</span>
          </label>
        ) : null}

        {canDiscount || creditOk ? (
          <div className="adm-pay-row">
            {canDiscount ? (
              <label className="field">
                Potongan (Rp)
                <input value={discount} onChange={(e) => setDiscount(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="0" autoComplete="off" />
              </label>
            ) : null}
            {creditOk ? (
              <label className="field">
                Dibayar (Rp)
                <input
                  value={paidText}
                  onChange={(e) => setPaidText(e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  placeholder={terms > 0 ? "0 = semua jadi piutang" : String(dueNow)}
                  autoComplete="off"
                />
              </label>
            ) : null}
          </div>
        ) : null}

        <div className="adm-seg" role="radiogroup" aria-label="Pembayaran">
          {PAYMENTS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={pay === m} onClick={() => setPay(m)}>
              {m}
            </button>
          ))}
        </div>

        {pay === "QRIS" ? (
          !qrisSrc ? (
            <p className="fine">QR toko belum diunggah. Pemilik bisa mengunggahnya di Pengaturan.</p>
          ) : (
            <>
              <button className="btn btn-sm" type="button" disabled={paidNow <= 0} onClick={() => setShowQr(true)}>
                Tampilkan QR toko
              </button>
              {paidNow <= 0 ? <p className="fine">Pilih barang dulu, lalu QR tampil dengan nominalnya.</p> : null}
            </>
          )
        ) : null}

        {cash ? (
          <div className="adm-cash">
            <label className="field">
              Uang diterima (Rp)
              <input
                value={received}
                onChange={(e) => setReceived(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                placeholder={String(paidNow)}
                autoComplete="off"
              />
            </label>
            <div className="adm-cash-chips" role="group" aria-label="Uang diterima cepat">
              <button type="button" className="chip" data-on={recv === paidNow} onClick={() => setReceived(String(paidNow))}>
                Uang pas
              </button>
              {cashChoices.map((v) => (
                <button key={v} type="button" className="chip" data-on={recv === v} onClick={() => setReceived(String(v))}>
                  {formatRp(v)}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <label className="field">
          Catatan
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" autoComplete="off" />
        </label>

        <div className="total">
          <div>
            <span>Total</span>
            <strong>{formatRp(net)}</strong>
          </div>
          {disc > 0 ? <p>Subtotal {formatRp(subtotal)} − potongan {formatRp(disc)}</p> : null}
          {dp > 0 ? <p>DP diterima {formatRp(dp)}</p> : null}
          {change > 0 ? (
            <p>
              <b>Kembalian {formatRp(change)}</b>
            </p>
          ) : null}
          {owedLater > 0 ? (
            <p>
              <b>Piutang {formatRp(owedLater)}</b>
              {dueDate ? ` · jatuh tempo ${formatDue(dueDate)} (TOP ${terms} hari)` : ""}
            </p>
          ) : null}
        </div>

        {short ? <p className="adm-warn">Uang kurang dari {formatRp(paidNow)}.</p> : null}
        {over.length ? (
          <p className="adm-warn">Stok tidak cukup: {over.map((i) => `${i.name} (sisa ${stockOf(i.slug)})`).join(", ")}</p>
        ) : null}

        <button className="btn btn-red btn-block" type="button" disabled={!items.length || over.length > 0 || short || saving} onClick={() => setConfirming(true)}>
          Simpan transaksi
        </button>
        {!orderId ? (
          <button className="btn btn-block" type="button" disabled={!items.length || saving || slipBusy} onClick={makeSlip}>
            {slipBusy ? "Membuat slip…" : "Buat slip pesanan (belum bayar)"}
          </button>
        ) : null}
      </aside>
      {slip ? <OrderSlipReady order={slip.order} url={slip.url} blob={slip.blob} onClose={() => setSlip(null)} /> : null}
      {confirming ? (
        <ConfirmSale
          items={items}
          buyer={buyer.trim()}
          phone={phone.trim()}
          delivery={delivery}
          address={address.trim()}
          pay={pay}
          onPay={setPay}
          subtotal={subtotal}
          discount={disc}
          shipping={ship}
          total={net}
          dp={dp}
          paidNow={paidNow}
          owedLater={owedLater}
          dueDate={dueDate}
          received={recv}
          change={change}
          hasQr={Boolean(qrisSrc)}
          saving={saving}
          onShowQr={() => setShowQr(true)}
          onConfirm={save}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
      {showQr && qrisSrc ? <QrisModal src={qrisSrc} amount={paidNow} onClose={() => setShowQr(false)} /> : null}
    </div>
    </>
  );
}
