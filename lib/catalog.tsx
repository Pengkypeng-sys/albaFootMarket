"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { products as defaultProducts, groupKey, type Product } from "@/data/products";
import { api } from "./api";

type Snapshot = { products: Product[]; stock: Record<string, number>; sold: Record<string, number> };

type CatalogApi = {
  products: Product[];
  ready: boolean;
  featured: Product[];
  /** Stok yang diatur pemilik per slug (tanpa fallback ke stok awal katalog). */
  stockMap: Record<string, number>;
  /** Jumlah terjual dari transaksi yang tercatat, per slug. */
  soldMap: Record<string, number>;
  getProduct: (slug: string) => Product | undefined;
  /** Pilihan rasa/ukuran sekeluarga (termasuk produk itu sendiri); kosong bila produk tidak punya saudara (lihat `groupKey`). */
  variantsOf: (product: Product) => Product[];
  refresh: () => Promise<void>;
  /** Ubah stok di layar seketika; simpan ke server dilakukan pemanggil. */
  patchStock: (slug: string, qty: number | null) => void;
  saveProduct: (product: Product, opts: { isNew: boolean; stock: number | null }) => Promise<void>;
  deleteProduct: (slug: string) => Promise<void>;
};

const CatalogContext = createContext<CatalogApi | null>(null);

const REFRESH_MS = 60_000;

/**
 * Satu-satunya sumber katalog, stok, dan jumlah terjual di toko dan dashboard. Data ada di server (database),
 * jadi perubahan pemilik terlihat oleh semua pengunjung. Sebelum data server tiba (atau bila gagal dimuat),
 * katalog bawaan dari kode dipakai agar halaman tetap tampil.
 */
export function CatalogProvider({ children }: { children: ReactNode }) {
  const [snap, setSnap] = useState<Snapshot>({ products: defaultProducts, stock: {}, sold: {} });
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setSnap(await api<Snapshot>("/api/catalog"));
    } catch {
      // Gagal sementara (offline/server): pertahankan data terakhir.
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    const timer = setInterval(onVisible, REFRESH_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      clearInterval(timer);
    };
  }, [refresh]);

  const value = useMemo<CatalogApi>(() => {
    const { products } = snap;
    return {
      products,
      ready,
      featured: products.filter((p) => p.featured),
      stockMap: snap.stock,
      soldMap: snap.sold,
      getProduct: (slug) => products.find((p) => p.slug === slug),
      variantsOf: (product) => {
        const key = groupKey(product);
        return key === null ? [] : products.filter((p) => groupKey(p) === key);
      },
      refresh,
      patchStock(slug, qty) {
        setSnap((s) => {
          const stock = { ...s.stock };
          if (qty === null) delete stock[slug];
          else stock[slug] = qty;
          return { ...s, stock };
        });
      },
      async saveProduct(product, opts) {
        await api(`/api/products/${product.slug}`, { method: "PUT", json: { product, isNew: opts.isNew, stock: opts.stock } });
        await refresh();
      },
      async deleteProduct(slug) {
        await api(`/api/products/${slug}`, { method: "DELETE" });
        await refresh();
      },
    };
  }, [snap, ready, refresh]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error("useCatalog di luar CatalogProvider");
  return ctx;
}
