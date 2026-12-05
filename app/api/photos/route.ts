import { randomBytes } from "node:crypto";
import { fail, guard, ok } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

const MAX_BYTES = 500 * 1024;
const MIMES = ["image/jpeg", "image/webp", "image/png"];

/** Unggah satu foto produk (body = byte gambar, sudah dikompres di browser). Mengembalikan `{ url }`. */
export async function POST(req: Request) {
  const user = await guard(req, "products");
  if (user instanceof Response) return user;

  const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!MIMES.includes(mime)) return fail(415, "Format harus JPG, PNG, atau WEBP.");

  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length === 0) return fail(400, "File kosong.");
  if (bytes.length > MAX_BYTES) return fail(413, "Foto terlalu besar (maksimal 500 KB setelah dikompres).");

  const id = randomBytes(12).toString("hex");
  const db = await getDb();
  await db.execute({
    sql: "INSERT INTO photos (id, mime, data, created_at) VALUES (?, ?, ?, ?)",
    args: [id, mime, bytes, new Date().toISOString()],
  });
  return ok({ url: `/api/photos/${id}` });
}
