import "server-only";
import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { createClient, type Client } from "@libsql/client";
import { products as defaultProducts } from "@/data/products";
import { customerPhoneKey } from "./customers";
import { checkPassword, hashPassword } from "./password";

/**
 * Database Turso (libSQL). Tanpa TURSO_DATABASE_URL, dev lokal memakai file `.data/alba.db`.
 * Skema dibuat otomatis saat pertama dipakai; katalog bawaan dan akun pemilik pertama di-seed sekali.
 */
const LOCAL_URL = "file:.data/alba.db";

const schema = [
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS products (slug TEXT PRIMARY KEY, position INTEGER NOT NULL, data TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS stock (slug TEXT PRIMARY KEY, qty INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS users (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     username TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     role TEXT NOT NULL,
     pass_hash TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS sessions (
     token_hash TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL,
     expires_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS sales (
     id TEXT PRIMARY KEY,
     at TEXT NOT NULL,
     buyer TEXT NOT NULL,
     pay TEXT NOT NULL,
     note TEXT NOT NULL,
     total INTEGER NOT NULL,
     user_id INTEGER NOT NULL,
     user_name TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS sale_items (
     sale_id TEXT NOT NULL,
     idx INTEGER NOT NULL,
     slug TEXT NOT NULL,
     name TEXT NOT NULL,
     pack TEXT,
     qty INTEGER NOT NULL,
     price INTEGER NOT NULL,
     PRIMARY KEY (sale_id, idx)
   )`,
  `CREATE INDEX IF NOT EXISTS sale_items_slug ON sale_items (slug)`,
  `CREATE TABLE IF NOT EXISTS photos (
     id TEXT PRIMARY KEY,
     mime TEXT NOT NULL,
     data BLOB NOT NULL,
     created_at TEXT NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS sale_payments (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     sale_id TEXT NOT NULL,
     at TEXT NOT NULL,
     amount INTEGER NOT NULL,
     method TEXT NOT NULL,
     user_name TEXT NOT NULL,
     note TEXT NOT NULL DEFAULT ''
   )`,
  `CREATE INDEX IF NOT EXISTS sale_payments_sale ON sale_payments (sale_id)`,
  `CREATE TABLE IF NOT EXISTS stock_log (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     slug TEXT NOT NULL,
     at TEXT NOT NULL,
     user_name TEXT NOT NULL,
     before_qty INTEGER,
     after_qty INTEGER,
     reason TEXT NOT NULL,
     ref TEXT NOT NULL DEFAULT ''
   )`,
  `CREATE INDEX IF NOT EXISTS stock_log_slug ON stock_log (slug, id)`,
  // Modal per produk dipisah dari katalog karena /api/catalog bersifat publik.
  `CREATE TABLE IF NOT EXISTS product_costs (slug TEXT PRIMARY KEY, cost INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS orders (
     id TEXT PRIMARY KEY,
     ref TEXT UNIQUE,
     at TEXT NOT NULL,
     name TEXT NOT NULL,
     phone TEXT NOT NULL DEFAULT '',
     delivery TEXT NOT NULL,
     address TEXT NOT NULL DEFAULT '',
     note TEXT NOT NULL DEFAULT '',
     status TEXT NOT NULL DEFAULT 'baru',
     preorder INTEGER NOT NULL DEFAULT 0,
     pickup_date TEXT NOT NULL DEFAULT '',
     deposit INTEGER NOT NULL DEFAULT 0,
     total_est INTEGER NOT NULL DEFAULT 0,
     sale_id TEXT,
     source TEXT NOT NULL DEFAULT 'web',
     ip_hash TEXT NOT NULL DEFAULT '',
     updated_at TEXT NOT NULL,
     updated_by TEXT NOT NULL DEFAULT ''
   )`,
  `CREATE INDEX IF NOT EXISTS orders_status_at ON orders (status, at)`,
  `CREATE INDEX IF NOT EXISTS orders_ip_at ON orders (ip_hash, at)`,
  `CREATE TABLE IF NOT EXISTS order_items (
     order_id TEXT NOT NULL,
     idx INTEGER NOT NULL,
     slug TEXT NOT NULL,
     name TEXT NOT NULL,
     pack TEXT,
     qty INTEGER NOT NULL,
     price INTEGER,
     PRIMARY KEY (order_id, idx)
   )`,
  // Penghitung gagal login (per username dan per IP); baris kedaluwarsa dibersihkan saat ada kegagalan baru.
  `CREATE TABLE IF NOT EXISTS login_fails (key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL)`,
  // Log tindakan akun untuk dipantau pemilik (lihat lib/server/activity.ts).
  `CREATE TABLE IF NOT EXISTS activity_log (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     at TEXT NOT NULL,
     user_id INTEGER NOT NULL,
     user_name TEXT NOT NULL,
     role TEXT NOT NULL,
     action TEXT NOT NULL,
     detail TEXT NOT NULL DEFAULT ''
   )`,
  `CREATE INDEX IF NOT EXISTS activity_user ON activity_log (user_id, id)`,
  // Skor kecurigaan per IP (di-hash) dari perangkap keamanan; IP dengan banned_until di masa depan ditolak di login dan pesanan.
  `CREATE TABLE IF NOT EXISTS security_bans (
     ip_hash TEXT PRIMARY KEY,
     score INTEGER NOT NULL,
     first_at INTEGER NOT NULL,
     banned_until INTEGER NOT NULL DEFAULT 0
   )`,
  `CREATE TABLE IF NOT EXISTS customers (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     name TEXT NOT NULL,
     phone TEXT NOT NULL DEFAULT '',
     address TEXT NOT NULL DEFAULT '',
     type TEXT NOT NULL DEFAULT 'umum',
     discount_pct INTEGER NOT NULL DEFAULT 0,
     note TEXT NOT NULL DEFAULT '',
     created_at TEXT NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS security_bans_until ON security_bans (banned_until, first_at)`,
  `CREATE INDEX IF NOT EXISTS activity_action_at ON activity_log (action, at)`,
  // Gambar PNG struk pesanan & kuitansi untuk tautan pratinjau WhatsApp (/struk/[id]); dibersihkan otomatis setelah kedaluwarsa.
  `CREATE TABLE IF NOT EXISTS slips (
     id TEXT PRIMARY KEY,
     kind TEXT NOT NULL,
     ref_id TEXT NOT NULL,
     title TEXT NOT NULL,
     description TEXT NOT NULL,
     filename TEXT NOT NULL,
     width INTEGER NOT NULL,
     height INTEGER NOT NULL,
     data BLOB NOT NULL,
     created_at TEXT NOT NULL,
     expires_at INTEGER NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS slips_expires ON slips (expires_at)`,
  `CREATE INDEX IF NOT EXISTS slips_ref ON slips (kind, ref_id)`,
];

/** Kolom yang ditambahkan setelah rilis awal; ditambahkan sekali ke database lama. */
const columns: [table: string, column: string, ddl: string][] = [
  ["sales", "discount", "INTEGER NOT NULL DEFAULT 0"], // potongan harga (Rp); `total` sudah setelah potongan
  ["sales", "received", "INTEGER NOT NULL DEFAULT 0"], // uang tunai yang diterima, untuk kembalian
  ["sales", "phone", "TEXT NOT NULL DEFAULT ''"],
  ["sales", "address", "TEXT NOT NULL DEFAULT ''"],
  ["sales", "delivery", "TEXT NOT NULL DEFAULT ''"],
  ["sales", "status", "TEXT NOT NULL DEFAULT 'ok'"], // 'ok' | 'batal'
  ["sales", "cancel_reason", "TEXT NOT NULL DEFAULT ''"],
  ["sales", "cancelled_at", "TEXT"],
  ["sales", "cancelled_by", "TEXT"],
  ["sales", "order_id", "TEXT"],
  ["sale_items", "cost", "INTEGER"], // modal per pack saat transaksi; null = belum diisi
  ["sales", "customer_id", "INTEGER"], // pelanggan terdaftar yang dipilih di kasir; null = pembeli umum
  ["orders", "customer_id", "INTEGER"], // pelanggan terdaftar yang dipilih staf saat membuat slip pesanan (harga grosir/diskon miliknya)
  ["orders", "discount", "INTEGER NOT NULL DEFAULT 0"], // diskon pelanggan (Rp) yang sudah dikurangkan dari `total_est`
  ["customers", "terms_days", "INTEGER NOT NULL DEFAULT 0"], // tempo bayar (TOP) dalam hari; 0 = bayar langsung
  ["sales", "due_date", "TEXT NOT NULL DEFAULT ''"], // jatuh tempo (YYYY-MM-DD WIB) bila ada sisa tagihan pelanggan bertempo; kosong = tanpa tempo
  ["sales", "shipping", "INTEGER NOT NULL DEFAULT 0"], // ongkir (Rp) yang ditagihkan; sudah termasuk di `total`
  ["customers", "phone_key", "TEXT NOT NULL DEFAULT ''"], // nomor HP dinormalkan (62…); kosong bila nomor tidak ada/terlalu pendek
];

async function migrate(db: Client) {
  const have: Record<string, Set<string>> = {};
  for (const [table, column, ddl] of columns) {
    have[table] ??= new Set((await db.execute(`PRAGMA table_info(${table})`)).rows.map((r) => String(r.name)));
    if (have[table].has(column)) continue;
    try {
      await db.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
    } catch (err) {
      // proses lain (mis. dev server kedua) boleh menambahkan kolom yang sama lebih dulu
      if (!/duplicate column/i.test(String(err))) throw err;
    }
  }
  // Satu nomor HP = satu pelanggan. Kunci nomor (lihat `customerPhoneKey`) diisi untuk pelanggan lama, lalu dijaga unik.
  for (const r of (await db.execute("SELECT id, phone FROM customers WHERE phone <> '' AND phone_key = ''")).rows) {
    const key = customerPhoneKey(String(r.phone));
    if (key) await db.execute({ sql: "UPDATE customers SET phone_key = ? WHERE id = ?", args: [key, Number(r.id)] });
  }
  // Nomor kembar dari data lama (mis. "0812…" dan "+62 812…"): hanya yang tertua memegang kunci, sisanya dikosongkan agar
  // indeks unik di bawah tidak gagal dan menjatuhkan seluruh situs.
  const dedupe =
    "UPDATE customers SET phone_key = '' WHERE phone_key <> '' AND id NOT IN (SELECT MIN(id) FROM customers WHERE phone_key <> '' GROUP BY phone_key)";
  await db.execute(dedupe);
  try {
    await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS customers_phone_key ON customers (phone_key) WHERE phone_key <> ''");
  } catch {
    // Instance lama menyisipkan nomor kembar di sela dedupe dan pembuatan indeks: ulangi sekali.
    await db.execute(dedupe);
    await db.execute("CREATE UNIQUE INDEX IF NOT EXISTS customers_phone_key ON customers (phone_key) WHERE phone_key <> ''");
  }
  // Transaksi sebelum fitur pembayaran dianggap lunas pada saat transaksi; sekali saja agar piutang tidak ikut terisi.
  const done = await db.execute({ sql: "SELECT 1 FROM meta WHERE key = 'payments_backfilled'" });
  if (done.rows.length === 0) {
    await db.batch(
      [
        `INSERT INTO sale_payments (sale_id, at, amount, method, user_name, note)
         SELECT id, at, total, pay, user_name, 'migrasi' FROM sales WHERE id NOT IN (SELECT sale_id FROM sale_payments)`,
        `INSERT OR IGNORE INTO meta (key, value) VALUES ('payments_backfilled', '1')`,
      ],
      "write",
    );
  }
  // Foto generik (Wikimedia) diganti foto kemasan asli di produk yang belum diubah pemilik; sekali saja agar unggahan pemilik tidak tertimpa.
  const photos = await db.execute({ sql: "SELECT 1 FROM meta WHERE key = 'real_photos_20261130'" });
  if (photos.rows.length === 0) {
    const generic = ["kulit-sambosa", "sambosa-frozen", "onde-onde", "kebab", "roti-canai"].map((n) => `/products/${n}.jpg`);
    const stmts = defaultProducts
      .filter((p) => !generic.includes(p.image))
      .map((p) => ({
        sql: `UPDATE products SET data = json_set(data, '$.image', ?)
              WHERE slug = ? AND json_extract(data, '$.image') IN (${generic.map(() => "?").join(",")})`,
        args: [p.image, p.slug, ...generic],
      }));
    await db.batch([...stmts, { sql: "INSERT OR IGNORE INTO meta (key, value) VALUES ('real_photos_20261130', '1')", args: [] }], "write");
  }
  // Produk baru dari kode (Kunafa Kataifi, Tortilla) masuk ke katalog yang sudah berjalan, di urutan terakhir; sekali per
  // kelompok agar produk yang nanti diubah atau dihapus pemilik tidak dikembalikan. Database baru dilewati: seed() mengisinya
  // dengan urutan benar.
  if ((await db.execute({ sql: "SELECT 1 FROM meta WHERE key = 'seeded'" })).rows.length > 0) {
    for (const [flag, prefix] of [["catalog_20261206", "kunafa-kataifi-"], ["catalog_20261206_tortilla", "tortilla-"]] as const) {
      if ((await db.execute({ sql: "SELECT 1 FROM meta WHERE key = ?", args: [flag] })).rows.length > 0) continue;
      const last = Number((await db.execute("SELECT COALESCE(MAX(position), -1) AS n FROM products")).rows[0].n);
      await db.batch(
        [
          ...defaultProducts
            .filter((p) => p.slug.startsWith(prefix))
            .map((p, i) => ({
              sql: "INSERT OR IGNORE INTO products (slug, position, data) VALUES (?, ?, ?)",
              args: [p.slug, last + 1 + i, JSON.stringify(p)],
            })),
          // Kata "chane" (ejaan di kemasan) agar pencarian "chane" menemukan roti canai.
          ...(prefix === "kunafa-kataifi-"
            ? [
                {
                  sql: `UPDATE products SET data = json_set(data, '$.keywords', json_extract(data, '$.keywords') || ' chane')
                        WHERE slug IN ('roti-canai-original', 'roti-canai-susu') AND json_extract(data, '$.keywords') NOT LIKE '%chane%'`,
                  args: [],
                },
              ]
            : []),
          { sql: "INSERT OR IGNORE INTO meta (key, value) VALUES (?, '1')", args: [flag] },
        ],
        "write",
      );
    }
  }
  // Kategori Kulit sambosa, Kunafa, dan Tortilla digabung jadi Pastry; tiap kelompok jadi satu keluarga kartu. Sekali saja.
  if ((await db.execute({ sql: "SELECT 1 FROM meta WHERE key = 'pastry_20261207'" })).rows.length === 0) {
    await db.batch(
      [
        ...([["kulit-sambosa-%", "Kulit Sambosa", "kulit"], ["kunafa-kataifi-%", "Kunafa Kataifi", "kunafa"], ["tortilla-%", "Tortilla", "tortilla"]] as const).map(
          ([like, family, old]) => ({
            sql: `UPDATE products SET data = json_set(data, '$.category', 'pastry', '$.family', ?)
                  WHERE slug LIKE ? AND json_extract(data, '$.category') = ?`,
            args: [family, like, old],
          }),
        ),
        // Produk lain yang pemilik taruh di kategori lama ikut pindah ke Pastry (tanpa keluarga) agar tetap valid.
        {
          sql: "UPDATE products SET data = json_set(data, '$.category', 'pastry') WHERE json_extract(data, '$.category') IN ('kulit', 'kunafa', 'tortilla')",
          args: [],
        },
        { sql: "INSERT OR IGNORE INTO meta (key, value) VALUES ('pastry_20261207', '1')", args: [] },
      ],
      "write",
    );
  }
  // Sebutan varian roti canai dari pemilik: "Ori" dan "Milky" (sebelumnya Original/Susu). Sekali saja.
  if ((await db.execute({ sql: "SELECT 1 FROM meta WHERE key = 'canai_flavors_20261206'" })).rows.length === 0) {
    await db.batch(
      [
        { sql: "UPDATE products SET data = json_set(data, '$.name', 'Roti Canai Ori', '$.flavor', 'Ori') WHERE slug = 'roti-canai-original'", args: [] },
        { sql: "UPDATE products SET data = json_set(data, '$.name', 'Roti Canai Milky', '$.flavor', 'Milky') WHERE slug = 'roti-canai-susu'", args: [] },
        { sql: "INSERT OR IGNORE INTO meta (key, value) VALUES ('canai_flavors_20261206', '1')", args: [] },
      ],
      "write",
    );
  }
  // Varian Milky (roti canai rasa susu) diminta pemilik, tetapi katalog yang sudah berjalan bisa tidak punya produknya (migrasi di atas
  // hanya mengganti nama bila ada). Disisipkan sekali dari katalog bawaan di urutan terakhir; slug yang sudah ada tidak ditimpa, dan
  // bila pemilik menghapusnya lagi tidak dikembalikan. Database baru dilewati: seed() sudah memuatnya.
  const milky = defaultProducts.find((p) => p.slug === "roti-canai-susu");
  if (
    milky &&
    (await db.execute({ sql: "SELECT 1 FROM meta WHERE key = 'seeded'" })).rows.length > 0 &&
    (await db.execute({ sql: "SELECT 1 FROM meta WHERE key = 'canai_milky_20261206'" })).rows.length === 0
  ) {
    await db.batch(
      [
        {
          sql: "INSERT OR IGNORE INTO products (slug, position, data) SELECT ?, COALESCE(MAX(position), -1) + 1, ? FROM products",
          args: [milky.slug, JSON.stringify(milky)],
        },
        { sql: "INSERT OR IGNORE INTO meta (key, value) VALUES ('canai_milky_20261206', '1')", args: [] },
      ],
      "write",
    );
  }
}

async function seed(db: Client) {
  const flag = await db.execute({ sql: "SELECT value FROM meta WHERE key = 'seeded'" });
  if (flag.rows.length === 0) {
    await db.batch(
      [
        ...defaultProducts.map((p, i) => ({
          sql: "INSERT OR IGNORE INTO products (slug, position, data) VALUES (?, ?, ?)",
          args: [p.slug, i, JSON.stringify(p)],
        })),
        { sql: "INSERT OR IGNORE INTO meta (key, value) VALUES ('seeded', '1')", args: [] },
        // Katalog bawaan sudah memuat produk dari migrasi di bawah; tandai selesai agar tidak disisipkan ulang (mis. setelah pemilik menghapusnya).
        { sql: "INSERT OR IGNORE INTO meta (key, value) VALUES ('catalog_20261206', '1'), ('catalog_20261206_tortilla', '1'), ('canai_milky_20261206', '1')", args: [] },
      ],
      "write",
    );
  }

  const users = await db.execute("SELECT COUNT(*) AS n FROM users");
  if (Number(users.rows[0].n) === 0) {
    const password = process.env.ADMIN_PASSWORD;
    const weak = password ? checkPassword(password, process.env.ADMIN_USERNAME || "pemilik", "Pemilik") : "kosong";
    if (!password || weak) {
      console.warn(`[db] Belum ada akun dan ADMIN_PASSWORD ${weak === "kosong" ? "kosong" : `tidak memenuhi aturan: ${weak}`}: tidak ada yang bisa login ke dashboard.`);
      return;
    }
    await db.execute({
      sql: "INSERT OR IGNORE INTO users (username, name, role, pass_hash, created_at) VALUES (?, ?, 'owner', ?, ?)",
      args: [
        (process.env.ADMIN_USERNAME || "pemilik").trim().toLowerCase(),
        "Pemilik",
        await hashPassword(password),
        new Date().toISOString(),
      ],
    });
  }
}

async function open(): Promise<Client> {
  // Di Vercel disk hanya-baca dan sementara: tanpa Turso, gagal dengan pesan jelas, bukan jatuh ke file lokal.
  if (process.env.VERCEL && !process.env.TURSO_DATABASE_URL) throw new Error("TURSO_DATABASE_URL belum diisi di pengaturan Environment Variables Vercel.");
  const url = process.env.TURSO_DATABASE_URL || LOCAL_URL;
  if (url.startsWith("file:")) await mkdir(dirname(url.slice("file:".length)), { recursive: true });
  const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  await db.batch(schema, "write");
  await migrate(db);
  await seed(db);
  return db;
}

const g = globalThis as { __albaDb?: Promise<Client> };

/** Satu koneksi per proses (aman terhadap hot reload dev). */
export function getDb(): Promise<Client> {
  g.__albaDb ??= open().catch((err) => {
    g.__albaDb = undefined;
    throw err;
  });
  return g.__albaDb;
}
