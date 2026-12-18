import { formatRp, unitPrice, type Product } from "@/data/products";
import { PAYMENTS } from "@/lib/payments";
import type { Delivery, Payment, Sale, SaleItem } from "@/lib/sales";
import { customerDiscount, wibDate, type Customer } from "@/lib/customers";
import { can } from "@/lib/roles";
import { fail, guard, ok, readJson } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { readManualPrice } from "@/lib/server/pricing";
import { logStock, setStock, stockNow } from "@/lib/server/stock";
import { nextDailyId, wibDay } from "@/lib/server/ids";
import { logActivity } from "@/lib/server/activity";

export const dynamic = "force-dynamic";

const DELIVERIES: Delivery[] = ["", "antar", "ambil"];

const money = (v: unknown): number | undefined => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 1_000_000_000 ? v : undefined);
/** Batas ongkir wajar; potongan dibatasi subtotal, ongkir tidak punya batas lain dan salah ketik akan menggelembungkan piutang. */
const MAX_SHIPPING = 5_000_000;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Pemilik melihat semua transaksi; akun lain hanya transaksinya sendiri. Modal hanya untuk yang boleh melihat laba. */
export async function GET(req: Request) {
  const user = await guard(req, "any");
  if (user instanceof Response) return user;
  const all = can(user.role, "sales_all");
  if (!all && !can(user.role, "kasir")) return fail(403, "Akun ini tidak punya akses ke penjualan.");
  const withCost = can(user.role, "costs");

  const db = await getDb();
  const where = all ? "" : "WHERE s.user_id = ?";
  const args = all ? [] : [user.id];
  const [heads, items, pays] = await Promise.all([
    db.execute({ sql: `SELECT s.* FROM sales s ${where} ORDER BY s.at DESC, s.id DESC`, args }),
    db.execute({
      sql: `SELECT i.sale_id, i.slug, i.name, i.pack, i.qty, i.price, i.cost
            FROM sale_items i JOIN sales s ON s.id = i.sale_id ${where} ORDER BY i.sale_id, i.idx`,
      args,
    }),
    db.execute({
      sql: `SELECT p.sale_id, p.at, p.amount, p.method, p.user_name, p.note
            FROM sale_payments p JOIN sales s ON s.id = p.sale_id ${where} ORDER BY p.sale_id, p.id`,
      args,
    }),
  ]);

  const byId: Record<string, Sale> = {};
  const sales: Sale[] = heads.rows.map((r) => {
    const sale: Sale = {
      id: String(r.id),
      at: String(r.at),
      buyer: String(r.buyer),
      pay: String(r.pay),
      note: String(r.note),
      total: Number(r.total),
      discount: Number(r.discount),
      shipping: Number(r.shipping ?? 0),
      dueDate: String(r.due_date ?? ""),
      paid: 0,
      received: Number(r.received),
      phone: String(r.phone),
      address: String(r.address),
      delivery: String(r.delivery) as Delivery,
      status: String(r.status) === "batal" ? "batal" : "ok",
      ...(r.cancel_reason ? { cancelReason: String(r.cancel_reason) } : {}),
      ...(r.cancelled_at ? { cancelledAt: String(r.cancelled_at) } : {}),
      ...(r.cancelled_by ? { cancelledBy: String(r.cancelled_by) } : {}),
      ...(r.order_id ? { orderId: String(r.order_id) } : {}),
      items: [],
      payments: [],
      by: String(r.user_name),
    };
    byId[sale.id] = sale;
    return sale;
  });
  for (const r of items.rows) {
    byId[String(r.sale_id)]?.items.push({
      slug: String(r.slug),
      name: String(r.name),
      ...(r.pack ? { pack: String(r.pack) } : {}),
      qty: Number(r.qty),
      price: Number(r.price),
      ...(withCost && r.cost !== null ? { cost: Number(r.cost) } : {}),
    });
  }
  for (const r of pays.rows) {
    const sale = byId[String(r.sale_id)];
    if (!sale) continue;
    const p: Payment = { at: String(r.at), amount: Number(r.amount), method: String(r.method), by: String(r.user_name), ...(r.note ? { note: String(r.note) } : {}) };
    sale.payments.push(p);
    sale.paid += p.amount;
  }
  return ok({ sales });
}

/**
 * Catat transaksi. Harga, nama, dan modal selalu dari server (bukan dari klien); stok dicek dan dikurangi dalam satu
 * transaksi database. Body: `{ buyer, pay, note, items: [{ slug, qty }], wholesale?, discount?, paid?, received?,
 * phone?, address?, delivery?, orderId? }`.
 */
export async function POST(req: Request) {
  const user = await guard(req, "kasir");
  if (user instanceof Response) return user;

  const body = await readJson(req);
  const chosenPay = typeof body?.pay === "string" ? body.pay : "";
  if (!PAYMENTS.includes(chosenPay)) return fail(400, "Metode bayar tidak valid.");
  if (!Array.isArray(body?.items) || body.items.length === 0 || body.items.length > 100) {
    return fail(400, "Daftar barang kosong atau terlalu panjang.");
  }

  // Tanpa prototipe: slug "__proto__" atau "constructor" dari klien tidak boleh mengubah/meniru properti bawaan objek.
  const qtyBySlug: Record<string, number> = Object.create(null);
  const manualBySlug: Record<string, number> = Object.create(null);
  for (const it of body.items) {
    const line: Record<string, unknown> = it && typeof it === "object" ? it : {};
    const { slug, qty } = line;
    if (typeof slug !== "string" || typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > 9999) {
      return fail(400, "Jumlah barang tidak valid.");
    }
    qtyBySlug[slug] = (qtyBySlug[slug] ?? 0) + qty;
    const manual = readManualPrice(line.price);
    if (manual === null) return fail(400, "Harga satuan tidak valid.");
    if (manual !== undefined) manualBySlug[slug] = manual;
  }

  const buyer = text(body.buyer, 120);
  const note = text(body.note, 500);
  const phone = text(body.phone, 30);
  const address = text(body.address, 300);
  const delivery = (typeof body.delivery === "string" ? body.delivery : "") as Delivery;
  if (!DELIVERIES.includes(delivery)) return fail(400, "Pilihan antar/ambil tidak valid.");
  if (phone && !/^[0-9+\-\s()]{5,30}$/.test(phone)) return fail(400, "Nomor HP tidak valid.");
  const orderId = text(body.orderId, 40);

  const wholesale = body.wholesale === true;
  if (wholesale && !can(user.role, "wholesale")) return fail(403, "Akun ini tidak boleh memakai harga grosir.");

  const manualDiscount = body.discount === undefined ? 0 : money(body.discount);
  if (manualDiscount === undefined) return fail(400, "Potongan harga tidak valid.");
  if (manualDiscount > 0 && !can(user.role, "discount")) return fail(403, "Akun ini tidak boleh memberi potongan harga.");
  const customerId = typeof body.customerId === "number" && Number.isInteger(body.customerId) ? body.customerId : undefined;
  // Ongkir: biaya antar yang ditagihkan ke pembeli. Tidak butuh izin khusus (menambah tagihan, bukan memotong), hanya untuk pesanan antar.
  const shipping = body.shipping === undefined ? 0 : money(body.shipping);
  if (shipping === undefined || shipping > MAX_SHIPPING) return fail(400, "Ongkir tidak valid (maksimal Rp 5.000.000).");
  if (shipping > 0 && delivery !== "antar") return fail(400, "Ongkir hanya untuk pesanan antar.");

  const paidIn = body.paid === undefined ? undefined : money(body.paid);
  if (body.paid !== undefined && paidIn === undefined) return fail(400, "Jumlah dibayar tidak valid.");
  const receivedIn = body.received === undefined ? 0 : money(body.received);
  if (receivedIn === undefined) return fail(400, "Uang diterima tidak valid.");

  const db = await getDb();
  const tx = await db.transaction("write");
  try {
    let customer: Pick<Customer, "type" | "discountPct" | "termDays"> | undefined;
    if (customerId !== undefined) {
      const c = (await tx.execute({ sql: "SELECT type, discount_pct, terms_days FROM customers WHERE id = ?", args: [customerId] })).rows[0];
      if (!c) throw new SaleError(400, "Pelanggan tidak ditemukan.");
      customer = { type: c.type === "grosir" ? "grosir" : "umum", discountPct: Number(c.discount_pct), termDays: Number(c.terms_days) };
    }
    // Pelanggan grosir selalu dapat harga grosir, walau akun kasirnya tidak punya izin grosir.
    const useWholesale = wholesale || customer?.type === "grosir";
    const items: SaleItem[] = [];
    const overrides: string[] = [];
    const nextStock: { slug: string; before: number; after: number }[] = [];
    for (const [slug, qty] of Object.entries(qtyBySlug)) {
      const p = (await tx.execute({ sql: "SELECT data FROM products WHERE slug = ?", args: [slug] })).rows[0];
      if (!p) throw new SaleError(400, `Produk "${slug}" tidak ada.`);
      const product: Product = JSON.parse(String(p.data)); // ditulis lewat PUT /api/products yang memvalidasi bentuknya
      if (!product.price) throw new SaleError(400, `"${product.name}" belum punya harga.`);
      const available = await stockNow(tx, slug, product);
      // Stok belum diatur pemilik = tidak dilacak: boleh dijual tanpa batas dan tanpa mencatat stok.
      if (!product.preorder && available !== undefined && qty > available) throw new SaleError(409, `Stok "${product.name}" tinggal ${available}.`);
      const cost = (await tx.execute({ sql: "SELECT cost FROM product_costs WHERE slug = ?", args: [slug] })).rows[0];
      // Harga manual (grosir/B2B negosiasi): hanya akun berizin grosir, dan dicatat di Aktivitas bila beda dari harga katalog.
      const catalogPrice = unitPrice(product, qty, useWholesale);
      const manual = manualBySlug[slug];
      if (manual !== undefined && manual !== catalogPrice && !can(user.role, "wholesale")) throw new SaleError(403, "Akun ini tidak boleh mengubah harga satuan.");
      const price = manual ?? catalogPrice;
      if (price !== catalogPrice) overrides.push(`${product.name} ${formatRp(catalogPrice)}→${formatRp(price)}`);
      items.push({
        slug,
        name: product.name,
        ...(product.pack ? { pack: product.pack } : {}),
        qty,
        price,
        ...(cost ? { cost: Number(cost.cost) } : {}),
      });
      if (available !== undefined) nextStock.push({ slug, before: available, after: Math.max(0, available - qty) });
    }

    const subtotal = items.reduce((sum, i) => sum + i.qty * i.price, 0);
    // Diskon pelanggan terdaftar selalu dihitung server; potongan manual hanya dari akun yang boleh (sudah diperiksa di atas).
    const discount = Math.max(manualDiscount, customerDiscount(subtotal, customer));
    if (discount > subtotal) throw new SaleError(400, "Potongan melebihi total belanja.");
    // Tagihan = barang - potongan + ongkir. Ongkir tidak ikut dipotong dan tidak dihitung sebagai omzet barang (lihat `goodsOf`).
    const total = subtotal - discount + shipping;

    // DP yang sudah diterima untuk pesanan ini dihitung sebagai pembayaran sebelumnya, bukan uang baru.
    let dp = 0;
    if (orderId) {
      const o = (await tx.execute({ sql: "SELECT status, sale_id, deposit FROM orders WHERE id = ?", args: [orderId] })).rows[0];
      if (!o) throw new SaleError(400, "Pesanan tidak ditemukan.");
      if (String(o.status) === "batal" || o.sale_id) throw new SaleError(409, "Pesanan ini sudah selesai atau dibatalkan.");
      dp = Math.min(Number(o.deposit), total);
    }
    const paidNow = paidIn ?? total - dp;
    if (dp + paidNow > total) throw new SaleError(400, "Jumlah dibayar melebihi tagihan.");
    const termDays = customer?.termDays ?? 0;
    // Pelanggan bertempo (TOP) sudah disetujui pemilik/akun piutang saat didaftarkan, jadi semua akun kasir boleh mencatat tagihannya sebagai piutang.
    if (dp + paidNow < total && !can(user.role, "credit") && termDays === 0) throw new SaleError(403, "Akun ini tidak boleh menjual dengan bayar belakangan.");
    const cash = chosenPay === "Tunai" && paidNow > 0;
    if (cash && receivedIn > 0 && receivedIn < paidNow) throw new SaleError(400, "Uang diterima kurang dari yang dibayar.");
    const paid = dp + paidNow;
    const dueDate = paid < total && termDays > 0 ? wibDate(termDays) : "";
    const pay = paid === 0 && total > 0 ? "Piutang" : chosenPay;

    const now = new Date();
    const id = await nextDailyId(tx, "sales", `AFM-${wibDay(now)}-`);
    const at = now.toISOString();
    const received = cash ? receivedIn : 0;

    await tx.execute({
      sql: `INSERT INTO sales (id, at, buyer, pay, note, total, user_id, user_name, discount, received, phone, address, delivery, status, order_id, customer_id, shipping, due_date)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ok', ?, ?, ?, ?)`,
      args: [id, at, buyer, pay, note, total, user.id, user.name, discount, received, phone, address, delivery, orderId || null, customerId ?? null, shipping, dueDate],
    });
    for (const [idx, i] of items.entries()) {
      await tx.execute({
        sql: "INSERT INTO sale_items (sale_id, idx, slug, name, pack, qty, price, cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        args: [id, idx, i.slug, i.name, i.pack ?? null, i.qty, i.price, i.cost ?? null],
      });
    }
    const payments: Payment[] = [];
    const addPayment = async (amount: number, method: string, payNote: string) => {
      payments.push({ at, amount, method, by: user.name, ...(payNote ? { note: payNote } : {}) });
      await tx.execute({
        sql: "INSERT INTO sale_payments (sale_id, at, amount, method, user_name, note) VALUES (?, ?, ?, ?, ?, ?)",
        args: [id, at, amount, method, user.name, payNote],
      });
    };
    if (dp > 0) await addPayment(dp, "DP", `DP pesanan ${orderId}`);
    if (paidNow > 0) await addPayment(paidNow, chosenPay, "");
    for (const s of nextStock) {
      await setStock(tx, s.slug, s.after);
      await logStock(tx, s.slug, user.name, s.before, s.after, "jual", id);
    }
    if (orderId) {
      await tx.execute({
        sql: "UPDATE orders SET status = 'selesai', sale_id = ?, updated_at = ?, updated_by = ? WHERE id = ?",
        args: [id, at, user.name, orderId],
      });
    }
    await tx.commit();
    await logActivity(
      user,
      "sale",
      `${id} · ${formatRp(total)} · ${pay}${buyer ? ` · ${buyer}` : ""}${discount > 0 ? ` · potongan ${formatRp(discount)}` : ""}${shipping > 0 ? ` · ongkir ${formatRp(shipping)}` : ""}${paid < total ? " · piutang" : ""}${overrides.length ? ` · harga manual: ${overrides.join(", ")}` : ""}`,
    );

    const withCost = can(user.role, "costs");
    const sale: Sale = {
      id,
      at,
      buyer,
      pay,
      note,
      items: withCost ? items : items.map(({ cost: _cost, ...rest }) => rest),
      total,
      discount,
      shipping,
      dueDate,
      paid,
      received,
      phone,
      address,
      delivery,
      status: "ok",
      ...(orderId ? { orderId } : {}),
      payments,
      by: user.name,
    };
    return ok({ sale });
  } catch (err) {
    await tx.rollback();
    if (err instanceof SaleError) return fail(err.status, err.message);
    throw err;
  } finally {
    tx.close();
  }
}

class SaleError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
