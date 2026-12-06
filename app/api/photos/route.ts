import { randomBytes } from "node:crypto";
import { fail, guard, ok } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";

export const dynamic = "force-dynamic";

const MAX_BYTES = 500 * 1024;
const MIMES = ["image/jpeg", "image/webp", "image/png"];

const startsWith = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);

/** Tanda tangan (magic bytes) JPEG, PNG, dan WEBP (RIFF….WEBP). */
function matchesMime(b: Uint8Array, mime: string): boolean {
  if (mime === "image/jpeg") return startsWith(b, [0xff, 0xd8, 0xff]);
  if (mime === "image/png") return startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (mime === "image/webp") return startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8);
  return false;
}

/** Unggah satu foto produk (body = byte gambar, sudah dikompres di browser). Mengembalikan `{ url }`. */
export async function POST(req: Request) {
  const user = await guard(req, "products");
  if (user instanceof Response) return user;

  const mime = (req.headers.get("content-type") ?? "").split(";")[0].trim();
  if (!MIMES.includes(mime)) return fail(415, "Format harus JPG, PNG, atau WEBP.");

  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length === 0) return fail(400, "File kosong.");
  if (bytes.length > MAX_BYTES) return fail(413, "Foto terlalu besar (maksimal 500 KB setelah dikompres).");
  // Isi berkas harus benar-benar gambar yang sesuai jenisnya; header Content-Type saja bisa dipalsukan.
  if (!matchesMime(bytes, mime)) return fail(415, "Isi berkas bukan gambar JPG, PNG, atau WEBP yang valid.");

  const id = randomBytes(12).toString("hex");
  const db = await getDb();
  await db.execute({
    sql: "INSERT INTO photos (id, mime, data, created_at) VALUES (?, ?, ?, ?)",
    args: [id, mime, bytes, new Date().toISOString()],
  });
  return ok({ url: `/api/photos/${id}` });
}
