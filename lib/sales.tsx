"use client";

import { wibDate } from "@/lib/customers";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "./api";
import { useCatalog } from "./catalog";

/** `cost` (modal per pack) hanya dikirim server ke akun yang boleh melihat laba. */
/** `manual`: hanya di kasir; harga satuan diketik akun berizin grosir (bukan dari katalog), dikirim ke server untuk dicek. */
export type SaleItem = { slug: string; name: string; pack?: string; qty: number; price: number; cost?: number; manual?: boolean };
export type Payment = { at: string; amount: number; method: string; by: string; note?: string };
export type Delivery = "" | "antar" | "ambil";
export type Sale = {
  id: string;
  at: string;
  buyer: string;
  /** Metode bayar utama; "Piutang" bila belum ada uang masuk saat transaksi. */
  pay: string;
  note: string;
  items: SaleItem[];
  /** Tagihan: barang dikurangi `discount`, ditambah `shipping`. */
  total: number;
  discount: number;
  /** Ongkir yang sudah termasuk di `total`; 0 bila tidak ada. */
  shipping: number;
  /** Jatuh tempo (YYYY-MM-DD WIB) untuk sisa tagihan pelanggan bertempo; kosong = tanpa tempo. */
  dueDate: string;
  /** Total uang masuk dari semua pembayaran. */
  paid: number;
  /** Uang tunai yang diterima saat transaksi (untuk kembalian); 0 bila bukan tunai. */
  received: number;
  phone: string;
  address: string;
  delivery: Delivery;
  status: "ok" | "batal";
  cancelReason?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  orderId?: string;
  payments: Payment[];
  /** Nama akun yang mencatat transaksi. */
  by?: string;
};
/** Stok yang diatur pemilik per slug. Slug yang tidak ada memakai stok awal produk di katalog. */
export type Stock = Record<string, number>;
export type SaleInput = Pick<Sale, "buyer" | "pay" | "note" | "items"> & {
  wholesale?: boolean;
  discount?: number;
  /** Uang masuk sekarang; kosong = lunas. Kurang dari tagihan = piutang. */
  paid?: number;
  received?: number;
  phone?: string;
  address?: string;
  delivery?: Delivery;
  orderId?: string;
  /** Ongkir (Rp) untuk pesanan antar; ditambahkan ke tagihan. */
  shipping?: number;
  /** Pelanggan terdaftar; server menerapkan harga grosir dan diskon miliknya. */
  customerId?: number;
};

export type StockLogEntry = {
  id: number;
  slug: string;
  at: string;
  by: string;
  /** null = stok belum diatur pada saat itu. */
  before: number | null;
  after: number | null;
  /** manual | jual | batal | produk */
  reason: string;
  ref: string;
};

/** Sisa tagihan yang belum dibayar; transaksi batal tidak punya tagihan. */
export const owed = (s: Sale) => (s.status === "ok" ? Math.max(0, s.total - s.paid) : 0);
/** Tagihan yang sudah lewat jatuh tempo (WIB) dan masih ada sisanya. */
export const overdue = (s: Sale) => owed(s) > 0 && s.dueDate !== "" && s.dueDate < wibDate();
/** "21 Des 2026" dari tanggal YYYY-MM-DD. */
export const formatDue = (d: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(new Date(`${d}T12:00:00+07:00`));
/** Nilai barang setelah potongan, tanpa ongkir: dasar omzet dan laba. Ongkir diteruskan ke kurir, jadi dilaporkan terpisah. */
export const goodsOf = (s: Sale) => s.total - s.shipping;
/** Kembalian dari pembayaran tunai saat transaksi (DP sebelumnya tidak ikut dihitung). */
export const changeOf = (s: Sale) => {
  const first = s.payments.find((p) => p.method !== "DP");
  return s.received > 0 && first ? Math.max(0, s.received - first.amount) : 0;
};
/** Modal barang yang modalnya sudah diisi, dan apakah semua barang punya modal. */
export function costOf(s: Sale): { cost: number; complete: boolean } {
  let cost = 0;
  let complete = true;
  for (const i of s.items) {
    if (i.cost === undefined) complete = false;
    else cost += i.cost * i.qty;
  }
  return { cost, complete };
}

export const LOW_STOCK = 5;

/** Tanggal WIB "YYYY-MM-DD", apa pun zona waktu perangkat. */
export function dayKey(d: Date | string | number): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(new Date(d));
}

export const saleTotal = (items: SaleItem[]) => items.reduce((sum, i) => sum + i.qty * i.price, 0);

export type ProductMeta = {
  /** undefined = stok belum diatur pemilik (tidak dilacak, tidak ditampilkan ke pembeli). */
  stock: number | undefined;
  sold: number;
  /** Batas jumlah yang boleh dibeli; undefined untuk pre-order atau stok yang belum dilacak. */
  max: number | undefined;
  isLowStock: boolean;
  isOutOfStock: boolean;
};

type SalesApi = {
  /** Transaksi yang boleh dilihat akun ini (pemilik: semua; lainnya: miliknya). Kosong sampai `loadSales()`. */
  sales: Sale[];
  /** Stok yang diatur pemilik (tanpa fallback katalog). */
  stock: Stock;
  ready: boolean;
  /** undefined = stok belum diatur (dianggap tidak terbatas). */
  stockOf: (slug: string) => number | undefined;
  metaOf: (slug: string) => ProductMeta;
  loadSales: () => Promise<void>;
  clearSales: () => void;
  /** Catat transaksi di server (cek stok dan harga dilakukan di sana). Melempar Error bila ditolak. */
  record: (input: SaleInput) => Promise<Sale>;
  /** Batalkan transaksi (pemilik): tetap tercatat dengan alasan, stok kembali. */
  cancel: (id: string, reason: string) => Promise<void>;
  /** Catat pelunasan/cicilan untuk transaksi yang masih punya sisa tagihan. */
  addPayment: (id: string, amount: number, method: string, note?: string) => Promise<void>;
  /** Atur stok; `null` kembali ke stok awal katalog. */
  setStockOf: (slug: string, qty: number | null) => Promise<void>;
};

const SalesContext = createContext<SalesApi | null>(null);

/**
 * Stok dan jumlah terjual datang dari katalog server (publik); daftar transaksi hanya dimuat setelah login.
 * Kasir, tab Stok, kelola produk, kartu toko, dan keranjang membaca state yang sama.
 */
export function SalesProvider({ children }: { children: ReactNode }) {
  const { getProduct, stockMap, soldMap, ready, refresh, patchStock } = useCatalog();
  const [sales, setSales] = useState<Sale[]>([]);
  // Perubahan stok dikirim berurutan agar nilai terakhir yang diketik yang tersimpan.
  const stockQueue = useRef<Promise<unknown>>(Promise.resolve());

  const loadSales = useCallback(async () => {
    setSales((await api<{ sales: Sale[] }>("/api/sales")).sales);
  }, []);

  const value = useMemo<SalesApi>(() => {
    const stockOf = (slug: string) => stockMap[slug] ?? getProduct(slug)?.stock;

    return {
      sales,
      stock: stockMap,
      ready,
      stockOf,
      metaOf(slug) {
        const left = stockOf(slug);
        const preorder = getProduct(slug)?.preorder ?? false;
        const tracked = left !== undefined && !preorder;
        return {
          stock: left,
          sold: soldMap[slug] ?? 0,
          max: tracked ? left : undefined,
          isLowStock: tracked && left > 0 && left <= LOW_STOCK,
          isOutOfStock: tracked && left <= 0,
        };
      },
      loadSales,
      clearSales: () => setSales([]),
      async record(input) {
        const { sale } = await api<{ sale: Sale }>("/api/sales", {
          method: "POST",
          json: {
            buyer: input.buyer,
            pay: input.pay,
            note: input.note,
            wholesale: input.wholesale === true,
            discount: input.discount,
            shipping: input.shipping,
            customerId: input.customerId,
            paid: input.paid,
            received: input.received,
            phone: input.phone,
            address: input.address,
            delivery: input.delivery,
            orderId: input.orderId,
            items: input.items.map((i) => ({ slug: i.slug, qty: i.qty, ...(i.manual ? { price: i.price } : {}) })),
          },
        });
        setSales((s) => [sale, ...s]);
        await refresh();
        return sale;
      },
      async cancel(id, reason) {
        await api(`/api/sales/${encodeURIComponent(id)}/cancel`, { method: "POST", json: { reason } });
        await Promise.all([loadSales(), refresh()]);
      },
      async addPayment(id, amount, method, note) {
        await api(`/api/sales/${encodeURIComponent(id)}/payments`, { method: "POST", json: { amount, method, note } });
        await loadSales();
      },
      async setStockOf(slug, qty) {
        const next = qty === null ? null : Math.max(0, Math.floor(qty));
        patchStock(slug, next);
        const save = stockQueue.current.then(() => api(`/api/stock/${slug}`, { method: "PUT", json: { qty: next } }));
        stockQueue.current = save.catch(() => undefined);
        try {
          await save;
        } catch (err) {
          await refresh();
          throw err;
        }
      },
    };
  }, [sales, stockMap, soldMap, ready, getProduct, refresh, patchStock, loadSales]);

  return <SalesContext.Provider value={value}>{children}</SalesContext.Provider>;
}

export function useSales() {
  const ctx = useContext(SalesContext);
  if (!ctx) throw new Error("useSales di luar SalesProvider");
  return ctx;
}
