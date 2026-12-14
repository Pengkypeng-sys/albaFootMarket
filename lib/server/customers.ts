import "server-only";
import type { Client, Transaction } from "@libsql/client";
import { phoneKey, type CustomerType } from "@/lib/customers";

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Kunci pencocokan nomor HP ("0812…" dan "+62 812…" sama). Kosong bila nomor terlalu pendek untuk dipercaya. */
export function customerPhoneKey(phone: string) {
  const key = phoneKey(phone);
  return key.length >= 8 ? key : "";
}

/**
 * Baca body pelanggan. `type`, `discountPct`, dan `termDays` kosong bila tidak dikirim; pemanggil yang memeriksa izinnya
 * (grosir butuh izin grosir, diskon butuh izin diskon, tempo bayar butuh izin piutang). Mengembalikan `{ error }` bila tidak valid.
 */
export function readCustomer(body: Record<string, unknown> | null) {
  const name = text(body?.name, 120);
  const phone = text(body?.phone, 30);
  if (name.length < 2) return { error: "Nama minimal 2 huruf." };
  if (phone && !/^[0-9+\-\s()]{5,30}$/.test(phone)) return { error: "Nomor HP tidak valid." };
  const t = body?.type;
  if (t !== undefined && t !== "umum" && t !== "grosir") return { error: "Jenis pelanggan tidak valid." };
  const p = body?.discountPct;
  if (p !== undefined && !(typeof p === "number" && Number.isInteger(p) && p >= 0 && p <= 100)) return { error: "Diskon harus bilangan bulat 0–100." };
  const d = body?.termDays;
  if (d !== undefined && !(typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 90)) return { error: "Tempo bayar harus bilangan bulat 0–90 hari." };
  return {
    name,
    phone,
    address: text(body?.address, 300),
    note: text(body?.note, 300),
    type: t as CustomerType | undefined,
    discountPct: p as number | undefined,
    termDays: d as number | undefined,
  };
}

/** Nama pelanggan lain yang sudah memakai nomor ini, atau null bila nomor bebas (atau kosong). */
export async function phoneOwner(db: Client | Transaction, phone: string, exceptId = 0): Promise<string | null> {
  const key = customerPhoneKey(phone);
  if (!key) return null;
  const row = (await db.execute({ sql: "SELECT name FROM customers WHERE phone_key = ? AND id <> ?", args: [key, exceptId] })).rows[0];
  return row ? String(row.name) : null;
}

/**
 * Catat pembeli sebagai pelanggan (jenis umum, tanpa diskon) bila nomor HP-nya belum terdaftar. Nama dipakai bisa sama
 * dengan orang lain, jadi pelanggan dikenali dari nomor HP. Pelanggan yang sudah ada tidak diubah selain alamat yang
 * masih kosong. Tanpa nomor HP yang layak, tidak ada yang dicatat.
 */
export async function ensureCustomer(db: Client | Transaction, c: { name: string; phone: string; address: string }) {
  const key = customerPhoneKey(c.phone);
  if (!key) return;
  await db.execute({
    sql: `INSERT INTO customers (name, phone, address, phone_key, created_at) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT (phone_key) WHERE phone_key <> '' DO UPDATE SET address = CASE WHEN customers.address = '' THEN excluded.address ELSE customers.address END`,
    args: [c.name, c.phone, c.address, key, new Date().toISOString()],
  });
}
