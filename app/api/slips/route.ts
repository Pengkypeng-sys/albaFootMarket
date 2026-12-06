import { randomBytes } from "node:crypto";
import { formatRp } from "@/data/products";
import { contact } from "@/lib/brand";
import { fileSlug } from "@/lib/logoImage";
import { can } from "@/lib/roles";
import { clientIp, currentUser, fail, ok, sameOrigin } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { ipHash, isBanned } from "@/lib/server/security";

export const dynamic = "force-dynamic";

const MAX_BYTES = 400 * 1024;
const ORDER_WINDOW_MS = 15 * 60 * 1000;
const ORDER_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SALE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const ORDER_STORAGE_CAP = 300 * 1024 * 1024; // total gambar struk pesanan publik yang belum kedaluwarsa

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const IHDR = [0x49, 0x48, 0x44, 0x52];

/** Cek tanda tangan PNG + baca ukuran dari header IHDR. Null bila bukan PNG valid atau ukurannya tidak wajar. */
function pngSize(b: Uint8Array): { width: number; height: number } | null {
  if (b.length < 24) return null;
  if (!PNG_SIG.every((v, i) => b[i] === v)) return null;
  if (!IHDR.every((v, i) => b[12 + i] === v)) return null;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const width = view.getUint32(16, false);
  const height = view.getUint32(20, false);
  if (width < 100 || width > 2000 || height < 100 || height > 8000) return null;
  return { width, height };
}

/**
 * Simpan PNG struk pesanan atau kuitansi kasir agar bisa dibagikan sebagai tautan pratinjau WhatsApp (`/struk/[id]`).
 * - `kind=sale`: khusus staf yang punya izin `kasir` atau `sales_all`, dan `ref` harus cocok dengan transaksi di database.
 * - `kind=order`: publik boleh mengunggah 1 kali untuk kode pesanan (`ref`) yang baru saja dibuat dari IP yang sama.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "Asal permintaan tidak valid.");

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail(400, "Data gambar tidak valid.");
  }

  const kind = form.get("kind") === "sale" ? "sale" : form.get("kind") === "order" ? "order" : "";
  if (!kind) return fail(400, "Jenis struk tidak valid.");

  const rawRef = typeof form.get("ref") === "string" ? String(form.get("ref")).trim() : "";
  if (!rawRef || rawRef.length > 40) return fail(400, "Nomor referensi tidak valid.");

  const file = form.get("file");
  if (!(file instanceof Blob)) return fail(400, "Gambar PNG tidak ada.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length === 0) return fail(400, "File kosong.");
  if (bytes.length > MAX_BYTES) return fail(413, "Gambar terlalu besar (maksimal 400 KB).");
  const size = pngSize(bytes);
  if (!size) return fail(415, "Isi berkas bukan gambar PNG yang valid.");

  const staff = await currentUser();
  const db = await getDb();
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  let refId = rawRef;
  let title = "";
  let description = "";
  let filename = "";
  let expiresAt = now + ORDER_TTL_MS;

  if (kind === "sale") {
    if (!staff) return fail(401, "Silakan login.");
    if (!can(staff.role, "kasir") && !can(staff.role, "sales_all")) {
      return fail(403, "Akun ini tidak punya akses untuk aksi tersebut.");
    }
    const sale = (await db.execute({ sql: "SELECT id, buyer, total, status, user_id FROM sales WHERE id = ?", args: [rawRef] })).rows[0];
    // Akun biasa hanya boleh membuat struk untuk transaksinya sendiri (sama dengan daftar Penjualan). Transaksi orang lain dijawab
    // sama seperti "tidak ada", supaya nama pembeli, total, dan keberadaan nomor transaksi orang lain tidak bisa dibaca atau ditebak.
    if (!sale || (!can(staff.role, "sales_all") && Number(sale.user_id) !== staff.id)) return fail(404, "Transaksi tidak ditemukan.");
    const paidRow = (await db.execute({ sql: "SELECT COALESCE(SUM(amount), 0) AS paid FROM sale_payments WHERE sale_id = ?", args: [rawRef] })).rows[0];
    const total = Number(sale.total);
    const paid = Number(paidRow?.paid ?? 0);
    const buyer = String(sale.buyer ?? "").trim();
    const cancelled = String(sale.status) === "batal";
    const statusLabel = cancelled ? "Dibatalkan" : Math.max(0, total - paid) > 0 ? "Belum lunas" : "Lunas";
    refId = String(sale.id);
    title = `Kuitansi ${refId} · ${statusLabel} · ${formatRp(total)}`;
    description = `${contact.name}${buyer ? ` · ${buyer}` : ""} · ${contact.addressShort}`;
    filename = `kuitansi-${[fileSlug(buyer), refId.replace(/[^\w-]+/g, "-")].filter(Boolean).join("-")}.png`;
    expiresAt = now + SALE_TTL_MS;
  } else {
    const isStaff = Boolean(staff && can(staff.role, "orders"));
    if (!isStaff && (await isBanned(req))) return fail(429, "Terlalu banyak permintaan.");
    refId = rawRef.toUpperCase();
    if (!/^[A-Z0-9]{6,12}$/.test(refId)) return fail(400, "Kode pesanan tidak valid.");

    const order = (await db.execute({ sql: "SELECT ref, name, total_est, at, ip_hash FROM orders WHERE ref = ?", args: [refId] })).rows[0];
    if (!order) return fail(404, "Pesanan tidak ditemukan.");
    if (!isStaff) {
      const hashed = ipHash(clientIp(req));
      if (String(order.ip_hash) !== hashed) return fail(403, "Pesanan tidak cocok dengan perangkat ini.");
      const createdMs = Date.parse(String(order.at));
      if (!Number.isFinite(createdMs) || now - createdMs > ORDER_WINDOW_MS) {
        return fail(403, "Waktu unggah struk untuk pesanan ini sudah lewat.");
      }
      // Idempoten: satu pesanan publik cukup 1 gambar di server.
      const existing = (
        await db.execute({ sql: "SELECT id FROM slips WHERE kind = 'order' AND ref_id = ? AND expires_at > ? LIMIT 1", args: [refId, now] })
      ).rows[0];
      if (existing) {
        const id = String(existing.id);
        return ok({ id, url: `/struk/${id}`, imageUrl: `/api/slips/${id}` });
      }
      // Batas total penyimpanan struk pesanan publik: tanpa ini pengirim massal (60 pesanan per 10 menit x 400 KB) bisa memenuhi
      // database. Bila penuh, pembeli tetap bisa memesan; hanya tautan pratinjau yang tidak dibuat (pemanggil jatuh ke salin/unduh).
      const used = Number(
        (await db.execute({ sql: "SELECT COALESCE(SUM(LENGTH(data)), 0) AS n FROM slips WHERE kind = 'order' AND expires_at > ?", args: [now] })).rows[0].n,
      );
      if (used + bytes.length > ORDER_STORAGE_CAP) return fail(503, "Penyimpanan struk sedang penuh.");
    }
    const name = String(order.name ?? "").trim();
    const totalEst = Number(order.total_est ?? 0);
    title = `Pesanan ${refId}${name ? ` · ${name}` : ""}${totalEst > 0 ? ` · ${formatRp(totalEst)}` : ""}`;
    description = `${contact.name} · Struk pesanan dari website`;
    filename = `pesanan-${[fileSlug(name), refId].filter(Boolean).join("-")}.png`;
    expiresAt = now + ORDER_TTL_MS;
  }

  const id = randomBytes(12).toString("hex");
  await db.batch(
    [
      { sql: "DELETE FROM slips WHERE expires_at < ?", args: [now] },
      {
        sql: `INSERT INTO slips (id, kind, ref_id, title, description, filename, width, height, data, created_at, expires_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [id, kind, refId, title, description, filename, size.width, size.height, bytes, nowIso, expiresAt],
      },
    ],
    "write",
  );
  return ok({ id, url: `/struk/${id}`, imageUrl: `/api/slips/${id}` });
}
