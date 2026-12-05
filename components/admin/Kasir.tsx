"use client";

import { useEffect, useMemo, useState } from "react";
import { categories, formatRp, thumb, unitPrice, type Product } from "@/data/products";
import { parseOrderMessage } from "@/lib/cart";
import type { Order } from "@/lib/orders";
import { customerDiscount, phoneKey, type Customer } from "@/lib/customers";
import { PAYMENTS } from "@/lib/payments";
import { LOW_STOCK, saleTotal, type Delivery, type SaleInput, type SaleItem } from "@/lib/sales";
import { ConfirmSale } from "./ConfirmSale";
import { QrisModal, useQris } from "./Qris";

/** Pesanan yang akan diproses; `nonce` berubah tiap kali agar pesanan yang sama bisa dimuat ulang. */
export type KasirPrefill = { order: Order; nonce: number };

/** Hanya angka; kosong = 0. */
const num = (s: string) => Number(s.replace(/\D/g, "")) || 0;

export function Kasir({
  priced,
  stockOf,
  onSave,
  canWholesale,
  canDiscount,
  canCredit,
  customers,
  prefill,
  onPrefillDone,
}: {
  priced: Product[];
  stockOf: (slug: string) => number | undefined;
  onSave: (s: SaleInput) => Promise<void>;
  canWholesale: boolean;
  canDiscount: boolean;
  canCredit: boolean;
  customers: Customer[];
  prefill: KasirPrefill | null;
  onPrefillDone: () => void;
}) {
  const [qty, setQty] = useState<Record<string, number>>({});
  const [buyer, setBuyer] = useState("");
  const [phone, setPhone] = useState("");
  const [delivery, setDelivery] = useState<Delivery>("");
  const [address, setAddress] = useState("");
  const [pay, setPay] = useState(PAYMENTS[0]);
  const [wholesale, setWholesale] = useState(false);
  const [discount, setDiscount] = useState("");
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
  const [customerId, setCustomerId] = useState<number | null>(null);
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

  const customer = customers.find((c) => c.id === customerId);
  // Pelanggan grosir dapat harga grosir otomatis; diskon pelanggan dan potongan manual: yang lebih besar dipakai (server menghitung sama).
  const ws = wholesale || customer?.type === "grosir";
  const items: SaleItem[] = priced
    .filter((p) => qty[p.slug] > 0)
    .map((p) => ({ slug: p.slug, name: p.name, pack: p.pack, qty: qty[p.slug], price: unitPrice(p, qty[p.slug], ws) }));
  const subtotal = saleTotal(items);
  const totalItemsCount = items.reduce((a, i) => a + i.qty, 0);
  const [confirming, setConfirming] = useState(false);
  const over = items.filter((i) => i.qty > (stockOf(i.slug) ?? Infinity));

  // Tagihan: subtotal - potongan; DP pesanan dihitung sudah dibayar; sisanya dibayar sekarang atau jadi piutang.
  const manual = canDiscount ? Math.min(num(discount), subtotal) : 0;
  const disc = Math.min(Math.max(manual, customerDiscount(subtotal, customer)), subtotal);
  const net = subtotal - disc;
  const dp = Math.min(orderDeposit, net);
  const dueNow = net - dp;
  const paidNow = canCredit && paidText !== "" ? Math.min(num(paidText), dueNow) : dueNow;
  const owedLater = dueNow - paidNow;
  const cash = pay === "Tunai" && paidNow > 0;
  const recv = num(received);
  const short = cash && recv > 0 && recv < paidNow;
  const change = cash && recv >= paidNow && recv > 0 ? recv - paidNow : 0;
  // Pecahan uang yang biasa diberikan pembeli: pembulatan ke atas yang berbeda dari jumlah pas, maksimal tiga.
  const cashChoices = cash
    ? [...new Set([5000, 10000, 20000, 50000, 100000].map((u) => Math.ceil(paidNow / u) * u))].filter((v) => v > paidNow).sort((a, b) => a - b).slice(0, 3)
    : [];

  const bump = (p: Product, d: number) =>
    setQty((m) => ({ ...m, [p.slug]: Math.min(stockOf(p.slug) ?? Infinity, Math.max(0, (m[p.slug] ?? 0) + d)) }));

  const reset = () => {
    setQty({});
    setBuyer("");
    setPhone("");
    setDelivery("");
    setAddress("");
    setDiscount("");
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
        ...(canCredit && paidText !== "" ? { paid: paidNow } : {}),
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
    const match = matchCustomer(o.phone);
    setCustomerId(match.id);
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
                  <button type="button" aria-label={`Kurangi ${p.name}`} onClick={() => bump(p, -1)}>
                    −
                  </button>
                  <span>{qty[p.slug] ?? 0}</span>
                  <button
                    type="button"
                    aria-label={`Tambah ${p.name}`}
                    disabled={left !== undefined && (qty[p.slug] ?? 0) >= left}
                    onClick={() => bump(p, 1)}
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
              onClick={() => {
                if (confirm("Kosongkan semua isian transaksi ini?")) reset();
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

        {canWholesale ? (
          <label className="adm-check">
            <input type="checkbox" checked={wholesale} onChange={(e) => setWholesale(e.target.checked)} />
            <span>Harga grosir</span>
          </label>
        ) : null}

        {canDiscount || canCredit ? (
          <div className="adm-pay-row">
            {canDiscount ? (
              <label className="field">
                Potongan (Rp)
                <input value={discount} onChange={(e) => setDiscount(e.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="0" autoComplete="off" />
              </label>
            ) : null}
            {canCredit ? (
              <label className="field">
                Dibayar (Rp)
                <input
                  value={paidText}
                  onChange={(e) => setPaidText(e.target.value.replace(/\D/g, ""))}
                  inputMode="numeric"
                  placeholder={String(dueNow)}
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
      </aside>
      {confirming ? (
        <ConfirmSale
          items={items}
          buyer={buyer.trim()}
          pay={pay}
          onPay={setPay}
          subtotal={subtotal}
          discount={disc}
          total={net}
          dp={dp}
          paidNow={paidNow}
          owedLater={owedLater}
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
  );
}
