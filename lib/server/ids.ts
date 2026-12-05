import "server-only";
import type { Client } from "@libsql/client";

/** Tanggal WIB "YYMMDD" untuk nomor dokumen, apa pun zona waktu server. */
export const wibDay = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(d).slice(2).replaceAll("-", "");

/**
 * Nomor urut harian berikutnya, mis. `PSN-261118-` -> `PSN-261118-003`. Panggil di dalam transaksi tulis.
 * Urutan diambil secara numerik: urut teks menaruh "…-1000" sebelum "…-999", sehingga nomor ke-1000 bentrok.
 */
export async function nextDailyId(db: Pick<Client, "execute">, table: "orders" | "sales", prefix: string): Promise<string> {
  const last = (
    await db.execute({
      sql: `SELECT MAX(CAST(SUBSTR(id, ?) AS INTEGER)) AS n FROM ${table} WHERE id LIKE ?`,
      args: [prefix.length + 1, `${prefix}%`],
    })
  ).rows[0];
  return prefix + String(Number(last?.n ?? 0) + 1).padStart(3, "0");
}
