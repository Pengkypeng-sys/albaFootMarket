import "server-only";
import type { Client } from "@libsql/client";
import type { Product } from "@/data/products";

/** `Client` dan `Transaction` sama-sama punya `execute`. */
type Exec = Pick<Client, "execute">;

/** Stok efektif: angka yang diatur pemilik, atau stok awal produk; undefined = belum diatur (tidak dilacak). */
export async function stockNow(db: Exec, slug: string, product?: Product): Promise<number | undefined> {
  const override = (await db.execute({ sql: "SELECT qty FROM stock WHERE slug = ?", args: [slug] })).rows[0];
  if (override) return Number(override.qty);
  if (product) return product.stock;
  const row = (await db.execute({ sql: "SELECT data FROM products WHERE slug = ?", args: [slug] })).rows[0];
  return row ? (JSON.parse(String(row.data)) as Product).stock : undefined;
}

export async function setStock(db: Exec, slug: string, qty: number) {
  await db.execute({
    sql: "INSERT INTO stock (slug, qty) VALUES (?, ?) ON CONFLICT(slug) DO UPDATE SET qty = excluded.qty",
    args: [slug, qty],
  });
}

/** Catat perubahan stok (siapa, kapan, dari berapa ke berapa, kenapa). Tidak mencatat bila nilainya sama. */
export async function logStock(
  db: Exec,
  slug: string,
  user: string,
  before: number | undefined,
  after: number | undefined,
  reason: string,
  ref = "",
) {
  if (before === after) return;
  await db.execute({
    sql: "INSERT INTO stock_log (slug, at, user_name, before_qty, after_qty, reason, ref) VALUES (?, ?, ?, ?, ?, ?, ?)",
    args: [slug, new Date().toISOString(), user, before ?? null, after ?? null, reason, ref],
  });
}
