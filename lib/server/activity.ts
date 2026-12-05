import "server-only";
import type { ActionKey } from "@/lib/activity";
import { getDb } from "./db";

const KEEP_DAYS = 180;

/**
 * Catat tindakan akun untuk dipantau pemilik. Dipanggil setelah tindakannya berhasil; kegagalan mencatat tidak boleh
 * menggagalkan penjualan atau perubahan lain, jadi hanya dilaporkan ke log server.
 * Jangan pernah mengisi `detail` dengan password atau token.
 */
export async function logActivity(user: { id: number; name: string; role: string }, action: ActionKey, detail = "") {
  try {
    const db = await getDb();
    const now = new Date();
    const stmts = [
      {
        sql: "INSERT INTO activity_log (at, user_id, user_name, role, action, detail) VALUES (?, ?, ?, ?, ?, ?)",
        args: [now.toISOString(), user.id, user.name, user.role, action, detail.slice(0, 300)],
      },
    ];
    // Log lama dibersihkan sekalian saat ada yang masuk, tanpa pekerjaan terjadwal.
    if (action === "login") {
      stmts.push({ sql: "DELETE FROM activity_log WHERE at < ?", args: [new Date(now.getTime() - KEEP_DAYS * 86_400_000).toISOString()] });
    }
    await db.batch(stmts, "write");
  } catch (err) {
    console.error("[activity] gagal mencatat", action, err);
  }
}
