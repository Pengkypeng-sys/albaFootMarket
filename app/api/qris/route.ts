import { logActivity } from "@/lib/server/activity";
import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

const KEY = "qris_photo";
const SRC = /^\/api\/photos\/([0-9a-f]{24})$/;

/** Alamat gambar QRIS toko, atau `{ src: null }` bila belum diunggah. Untuk akun yang bisa memakai Kasir. */
export async function GET(req: Request) {
  const user = await guard(req, "kasir");
  if (user instanceof Response) return user;
  const db = await getDb();
  const row = (await db.execute({ sql: "SELECT value FROM meta WHERE key = ?", args: [KEY] })).rows[0];
  return ok({ src: row ? String(row.value) : null });
}

/** Atur gambar QRIS toko (hanya pemilik). Body `{ src }` dari /api/photos, atau `{ src: null }` untuk menghapus. */
export async function PUT(req: Request) {
  const user = await guard(req, "users");
  if (user instanceof Response) return user;
  const body = await readJson(req);
  const src = body?.src;
  const db = await getDb();

  if (src === null) {
    await db.execute({ sql: "DELETE FROM meta WHERE key = ?", args: [KEY] });
    await logActivity(user, "qris", "QR dihapus");
    return ok({ src: null });
  }
  const id = typeof src === "string" ? SRC.exec(src)?.[1] : undefined;
  if (!id) return fail(400, "Gambar QRIS tidak valid.");
  if (!(await db.execute({ sql: "SELECT 1 FROM photos WHERE id = ?", args: [id] })).rows.length) return fail(404, "Gambar belum terunggah.");
  await db.execute({
    sql: "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    args: [KEY, src as string],
  });
  await logActivity(user, "qris", "QR diganti");
  return ok({ src });
}
