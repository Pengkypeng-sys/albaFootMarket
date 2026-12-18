import { unitPrice, type Product } from "@/data/products";
import { customerDiscount } from "@/lib/customers";
import { can } from "@/lib/roles";
import { clientIp, currentUser, fail, guard, ok, readJson, sameOrigin } from "@/lib/server/auth";
import { logActivity } from "@/lib/server/activity";
import { ensureCustomer } from "@/lib/server/customers";
import { ipHash, isBanned, reportThreat } from "@/lib/server/security";
import { HONEYPOT_FIELD } from "@/lib/orders";
import { getDb } from "@/lib/server/db";
import { readManualPrice } from "@/lib/server/pricing";
import { nextDailyId, wibDay } from "@/lib/server/ids";
import { loadOrders } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_IP = 5; // pesanan per alamat IP per 10 menit
const MAX_WEB_TOTAL = 60; // pesanan dari website per 10 menit, semua pengunjung

/** Daftar pesanan masuk (pemilik, Sales toko, Sales kanvasing). Query `status` opsional. */
export async function GET(req: Request) {
  const user = await guard(req, "orders");
  if (user instanceof Response) return user;
  const status = new URL(req.url).searchParams.get("status");
  const db = await getDb();
  return ok({ orders: await loadOrders(db, status ? "status = ?" : "", status ? [status] : []) });
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** Satu baris: baris baru dan tab diratakan jadi spasi agar pembeli tidak bisa menyisipkan baris palsu ke struk atau teks WhatsApp staf. */
const line = (v: unknown, max: number) => text(v, max).replace(/\s+/g, " ");

/**
 * Catat pesanan. Publik: dipanggil keranjang saat pembeli menekan kirim ke WhatsApp (harga dari katalog server, bukan
 * dari browser; dibatasi per IP lewat database). Akun staf dengan izin pesanan melewati pembatasan dan ditandai `staff`.
 * Body: `{ ref?, name, phone?, mode: "antar"|"ambil", address?, note?, items: [{ slug, qty }], pickupDate?, deposit?, customerId?, wholesale? }`.
 * `customerId` dan `wholesale` hanya dipakai akun staf: harga grosir dan diskon pelanggan dihitung server seperti di `POST /api/sales`.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, "Asal permintaan tidak valid.");

  const staff = await currentUser();
  const isStaff = Boolean(staff && can(staff.role, "orders"));

  if (!isStaff && (await isBanned(req))) return fail(429, "Terlalu banyak pesanan. Coba lagi beberapa menit lagi atau pesan langsung lewat WhatsApp.");

  const body = await readJson(req);
  if (!body) return fail(400, "Data pesanan tidak valid.");
  // Kolom umpan: tersembunyi dari pengunjung (tidak terlihat, tidak bisa difokus). Yang mengisinya adalah bot pengisi form.
  // Dijawab seolah berhasil supaya bot tidak tahu ketahuan; tidak ada yang disimpan.
  if (!isStaff && typeof body[HONEYPOT_FIELD] === "string" && body[HONEYPOT_FIELD].trim() !== "") {
    await reportThreat(req, "form_umpan", "kolom tersembunyi pesanan terisi", 1);
    return ok({ order: { id: "PSN-000000-000", status: "baru", items: [] } });
  }
  const name = line(body.name, 80);
  const phone = line(body.phone, 30);
  const address = line(body.address, 300);
  const note = text(body.note, 300);
  const mode = body.mode === "ambil" ? "ambil" : body.mode === "antar" ? "antar" : "";
  const ref = text(body.ref, 12).toUpperCase();
  // Browser selalu mengirim kode pesanan; permintaan publik tanpa kode = skrip yang menembak API langsung.
  if (!isStaff && !ref) {
    await reportThreat(req, "pesanan_tanpa_kode", "POST /api/orders tanpa kode", 1);
    return fail(400, "Kode pesanan tidak ada.");
  }
  if (name.length < 2) return fail(400, "Nama minimal 2 huruf.");
  if (!mode) return fail(400, "Pilih antar atau ambil di toko.");
  if (mode === "antar" && address.length < 5) return fail(400, "Alamat antar belum diisi.");
  if (phone && !/^[0-9+\-\s()]{5,30}$/.test(phone)) return fail(400, "Nomor HP tidak valid.");
  if (ref && !/^[A-Z0-9]{6,12}$/.test(ref)) return fail(400, "Kode pesanan tidak valid.");
  const pickupDate = isStaff ? text(body.pickupDate, 10) : "";
  if (pickupDate && !/^\d{4}-\d{2}-\d{2}$/.test(pickupDate)) return fail(400, "Tanggal tidak valid.");
  const customerId = isStaff && typeof body.customerId === "number" && Number.isInteger(body.customerId) ? body.customerId : undefined;
  const wholesale = isStaff && body.wholesale === true;
  if (wholesale && !can(staff!.role, "wholesale")) return fail(403, "Akun ini tidak boleh memakai harga grosir.");
  const deposit = isStaff && typeof body.deposit === "number" && Number.isInteger(body.deposit) && body.deposit >= 0 ? body.deposit : 0;

  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 50) return fail(400, "Daftar barang kosong atau terlalu panjang.");
  // Tanpa prototipe: slug "__proto__" atau "constructor" dari klien tidak boleh mengubah/meniru properti bawaan objek.
  const qtyBySlug: Record<string, number> = Object.create(null);
  const manualBySlug: Record<string, number> = Object.create(null);
  for (const it of body.items) {
    const line: Record<string, unknown> = it && typeof it === "object" ? it : {};
    if (typeof line.slug !== "string" || typeof line.qty !== "number" || !Number.isInteger(line.qty) || line.qty < 1 || line.qty > 999) {
      return fail(400, "Jumlah barang tidak valid.");
    }
    qtyBySlug[line.slug] = (qtyBySlug[line.slug] ?? 0) + line.qty;
    // Harga manual hanya dari staf berizin grosir (slip B2B); pembeli publik tidak bisa menyetelnya.
    const manual = isStaff ? readManualPrice(line.price) : undefined;
    if (manual === null) return fail(400, "Harga satuan tidak valid.");
    if (manual !== undefined) manualBySlug[line.slug] = manual;
  }

  const ip = clientIp(req);
  const hashed = ipHash(ip);

  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    if (ref) {
      const dup = (await tx.execute({ sql: "SELECT id FROM orders WHERE ref = ?", args: [ref] })).rows[0];
      if (dup) {
        await tx.rollback();
        if (isStaff) return ok({ order: (await loadOrders(db, "id = ?", [String(dup.id)]))[0] });
        return fail(409, "Kode pesanan ini sudah dipakai.");
      }
    }
    if (!isStaff) {
      const since = new Date(Date.now() - WINDOW_MS).toISOString();
      const mine = Number((await tx.execute({ sql: "SELECT COUNT(*) AS n FROM orders WHERE ip_hash = ? AND at > ?", args: [hashed, since] })).rows[0].n);
      const all = Number((await tx.execute({ sql: "SELECT COUNT(*) AS n FROM orders WHERE source = 'web' AND at > ?", args: [since] })).rows[0].n);
      if (mine >= MAX_PER_IP || all >= MAX_WEB_TOTAL) {
        await tx.rollback();
        return fail(429, "Terlalu banyak pesanan. Coba lagi beberapa menit lagi atau pesan langsung lewat WhatsApp.");
      }
    }

    let customer: { type: string; discountPct: number } | undefined;
    if (customerId !== undefined) {
      const c = (await tx.execute({ sql: "SELECT type, discount_pct FROM customers WHERE id = ?", args: [customerId] })).rows[0];
      if (!c) {
        await tx.rollback();
        return fail(400, "Pelanggan tidak ditemukan.");
      }
      customer = { type: String(c.type), discountPct: Number(c.discount_pct) };
    }
    // Sama dengan penjualan: pelanggan grosir selalu dapat harga grosir, walau akun stafnya tidak punya izin grosir.
    const useWholesale = wholesale || customer?.type === "grosir";
    const lines: { slug: string; name: string; pack: string | null; qty: number; price: number | null }[] = [];
    let preorder = false;
    let subtotal = 0;
    for (const [slug, qty] of Object.entries(qtyBySlug)) {
      const p = (await tx.execute({ sql: "SELECT data FROM products WHERE slug = ?", args: [slug] })).rows[0];
      if (!p) {
        await tx.rollback();
        return fail(400, `Produk "${slug}" tidak ada.`);
      }
      const product: Product = JSON.parse(String(p.data));
      if (product.preorder) preorder = true;
      const catalogPrice = product.price ? unitPrice(product, qty, useWholesale) : null;
      const manual = manualBySlug[slug];
      if (manual !== undefined && manual !== catalogPrice && !can(staff!.role, "wholesale")) {
        await tx.rollback();
        return fail(403, "Akun ini tidak boleh mengubah harga satuan.");
      }
      const price = manual ?? catalogPrice;
      if (price) subtotal += price * qty;
      lines.push({ slug, name: product.name, pack: product.pack ?? null, qty, price });
    }
    const discount = customerDiscount(subtotal, customer ? { discountPct: customer.discountPct } : undefined);
    const totalEst = subtotal - discount;

    const now = new Date();
    const at = now.toISOString();
    const id = await nextDailyId(tx, "orders", `PSN-${wibDay(now)}-`);
    await tx.execute({
      sql: `INSERT INTO orders (id, ref, at, name, phone, delivery, address, note, status, preorder, pickup_date, deposit, total_est, source, ip_hash, updated_at, updated_by, customer_id, discount)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'baru', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [id, ref || null, at, name, phone, mode, mode === "antar" ? address : "", note, preorder ? 1 : 0, pickupDate, deposit, totalEst, isStaff ? "staff" : "web", hashed, at, isStaff ? staff!.name : "", customerId ?? null, discount],
    });
    for (const [idx, l] of lines.entries()) {
      await tx.execute({
        sql: "INSERT INTO order_items (order_id, idx, slug, name, pack, qty, price) VALUES (?, ?, ?, ?, ?, ?, ?)",
        args: [id, idx, l.slug, l.name, l.pack, l.qty, l.price],
      });
    }
    // Pembeli otomatis tercatat sebagai pelanggan (dikenali dari nomor HP, bukan nama yang bisa sama).
    await ensureCustomer(tx, { name, phone, address: mode === "antar" ? address : "" });
    await tx.commit();
    if (isStaff && staff) await logActivity(staff, "order_new", `${id} · ${name}`);
    return ok({ order: (await loadOrders(db, "id = ?", [id]))[0] });
  } catch (err) {
    await tx.rollback();
    throw err;
  } finally {
    tx.close();
  }
}
