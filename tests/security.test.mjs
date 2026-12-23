// Tes keamanan: menyalakan aplikasi hasil build (`next start`) di atas database sementara, lalu menembaknya seperti
// penyerang. Jalankan: `npm run build && npm run test:security`. Dipakai juga oleh CI (.github/workflows/ci.yml).
// Tiap tes yang memicu perangkap memakai IP berbeda (header x-real-ip) supaya tidak saling memblokir.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";

const PORT = Number(process.env.SEC_TEST_PORT || 20000 + Math.floor(Math.random() * 20000));
const BASE = `http://127.0.0.1:${PORT}`;
const OWNER = "pemilik";
const OWNER_PASSWORD = "uji-keamanan-kuat-2026x";
const DB_FILE = join(tmpdir(), `alba-sec-${randomBytes(4).toString("hex")}.db`);

let server;
let ownerCookie = "";
let ipCounter = 10;
const nextIp = () => `203.0.113.${ipCounter++}`;

/** Permintaan ke aplikasi. `ip` menyamar sebagai alamat klien (dipercaya di luar Vercel hanya untuk tes ini). */
async function call(path, { method = "GET", json, body, headers = {}, cookie, ip, origin } = {}) {
  const h = { ...headers };
  if (json !== undefined && method !== "GET") h["Content-Type"] = "application/json";
  if (cookie) h.Cookie = cookie;
  if (ip) h["x-real-ip"] = ip;
  if (origin) h.Origin = origin;
  const noBody = method === "GET" || method === "HEAD";
  const res = await fetch(BASE + path, { method, headers: h, body: noBody ? undefined : json !== undefined ? JSON.stringify(json) : body, redirect: "manual" });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* bukan JSON */
  }
  return { status: res.status, headers: res.headers, text, data };
}

async function login(username, password, ip = nextIp()) {
  const r = await call("/api/auth/login", { method: "POST", json: { username, password }, ip });
  const cookie = (r.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).find((c) => c.startsWith("alba_session="));
  return { ...r, cookie };
}

const orderBody = (extra = {}) => ({
  ref: randomBytes(4).toString("hex").toUpperCase(),
  name: "Pembeli Uji",
  phone: "0812 0000 1111",
  mode: "ambil",
  items: [{ slug: "sambosa-ayam", qty: 1 }],
  ...extra,
});

before(async () => {
  assert.ok(existsSync(".next/BUILD_ID"), "Jalankan `npm run build` dulu.");
  // Jangan menembak proses lain yang kebetulan memakai port ini.
  const taken = await fetch(`${BASE}/api/catalog`).then(() => true, () => false);
  assert.ok(!taken, `Port ${PORT} sudah dipakai; set SEC_TEST_PORT ke port kosong.`);
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    env: { ...process.env, TURSO_DATABASE_URL: `file:${DB_FILE}`, ADMIN_USERNAME: OWNER, ADMIN_PASSWORD: OWNER_PASSWORD, NODE_ENV: "production" },
    stdio: "ignore",
  });
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(`${BASE}/api/catalog`)).status === 200) break;
    } catch {
      /* belum siap */
    }
    await new Promise((r) => setTimeout(r, 500));
    assert.ok(i < 119, "Server tidak siap dalam 60 detik.");
  }
  const r = await login(OWNER, OWNER_PASSWORD);
  assert.equal(r.status, 200, "Login pemilik awal gagal");
  ownerCookie = r.cookie;
});

after(() => {
  server?.kill("SIGTERM");
  for (const f of [DB_FILE, `${DB_FILE}-wal`, `${DB_FILE}-shm`]) rmSync(f, { force: true });
});

describe("header dan berkas publik", () => {
  test("header keamanan lengkap", async () => {
    const { headers } = await call("/", { ip: nextIp() });
    assert.match(headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
    assert.match(headers.get("content-security-policy") ?? "", /object-src 'none'/);
    assert.equal(headers.get("x-frame-options"), "DENY");
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.match(headers.get("strict-transport-security") ?? "", /max-age=\d{7,}/);
    assert.ok(headers.get("cross-origin-opener-policy"));
    assert.ok(headers.get("cross-origin-resource-policy"));
    assert.equal(headers.get("x-powered-by"), null);
  });

  test("CSP mengizinkan persis yang dibutuhkan dan tidak lebih", async () => {
    const csp = (await call("/", { ip: nextIp() })).headers.get("content-security-policy") ?? "";
    assert.match(csp, /img-src 'self' data: blob: https:\/\/images\.unsplash\.com(;|$)/);
    assert.match(csp, /frame-src https:\/\/www\.google\.com\/maps(;|$)/);
    assert.match(csp, /connect-src 'self'(;|$)/);
    assert.match(csp, /form-action 'self'/);
    assert.doesNotMatch(csp, /img-src[^;]*\shttps:(\s|;|$)/, "img-src tidak boleh membuka seluruh https:");
    assert.doesNotMatch(csp, /frame-src[^;]*\*/, "frame-src tidak boleh memakai wildcard");
  });

  test("robots menutup dashboard dan API; security.txt tersedia", async () => {
    const robots = (await call("/robots.txt", { ip: nextIp() })).text;
    for (const p of ["/admin", "/login", "/api/"]) assert.match(robots, new RegExp(`Disallow: ${p}`));
    const sec = await call("/.well-known/security.txt", { ip: nextIp() });
    assert.equal(sec.status, 200);
    assert.match(sec.text, /Contact:/);
  });
});

describe("akses tanpa login", () => {
  const protectedGets = ["activity", "costs", "customers", "orders", "qris", "sales", "stock-log", "users", "about", "security"];
  for (const p of protectedGets) {
    test(`GET /api/${p} ditolak`, async () => {
      assert.equal((await call(`/api/${p}`, { ip: nextIp() })).status, 401);
    });
  }
  test("penulisan tanpa login ditolak", async () => {
    for (const [method, path] of [["POST", "/api/sales"], ["POST", "/api/users"], ["POST", "/api/customers"], ["PUT", "/api/about"], ["PUT", "/api/products/sambosa-ayam"], ["DELETE", "/api/products/sambosa-ayam"], ["PUT", "/api/stock/sambosa-ayam"], ["POST", "/api/photos"]]) {
      const r = await call(path, { method, json: {}, ip: nextIp() });
      assert.equal(r.status, 401, `${method} ${path} -> ${r.status}`);
    }
  });
  test("katalog publik tidak membocorkan modal atau hash", async () => {
    const { text } = await call("/api/catalog", { ip: nextIp() });
    assert.doesNotMatch(text, /"cost"|pass_hash|token_hash/i);
  });
});

describe("CSRF dan asal permintaan", () => {
  test("Origin asing ditolak di endpoint tulis (publik dan staf)", async () => {
    for (const [path, json, cookie] of [["/api/orders", orderBody(), undefined], ["/api/auth/login", { username: "a", password: "b" }, undefined], ["/api/customers", { name: "Zed Zed" }, ownerCookie]]) {
      for (const origin of ["https://evil.example", "null"]) {
        const r = await call(path, { method: "POST", json, cookie, origin, ip: nextIp() });
        assert.equal(r.status, 403, `${path} dari ${origin} -> ${r.status}`);
      }
    }
  });
  test("tidak ada header CORS yang mengizinkan situs lain", async () => {
    const r = await call("/api/catalog", { origin: "https://evil.example", ip: nextIp() });
    assert.equal(r.headers.get("access-control-allow-origin"), null);
  });
});

describe("perangkap", () => {
  test("jalur pemindai dijawab 404 lalu IP-nya diblokir di login dan pesanan", async () => {
    const ip = nextIp();
    for (const path of ["/wp-login.php", "/.env", "/phpmyadmin/index.php"]) {
      const r = await call(path, { ip });
      assert.equal(r.status, 404, `${path} -> ${r.status}`);
      assert.doesNotMatch(r.text, /DB_|PASSWORD|root:/i);
    }
    assert.equal((await login(OWNER, OWNER_PASSWORD, ip)).status, 429, "IP pemindai masih bisa login");
    assert.equal((await call("/api/orders", { method: "POST", json: orderBody(), ip })).status, 429, "IP pemindai masih bisa memesan");
    // IP lain tidak terpengaruh
    assert.equal((await login(OWNER, OWNER_PASSWORD)).status, 200);
  });

  test("jebakan tidak bisa dipakai memblokir orang lain lewat browser (img/link lintas situs)", async () => {
    const ip = nextIp();
    for (const headers of [{ "sec-fetch-site": "cross-site", "sec-fetch-dest": "image" }, { "sec-fetch-site": "cross-site", "sec-fetch-dest": "document" }, { "sec-fetch-site": "same-site", "sec-fetch-dest": "script" }, { referer: "https://evil.example/halaman" }, { "upgrade-insecure-requests": "1" }]) {
      const r = await call("/wp-login.php", { ip, headers });
      assert.equal(r.status, 404);
    }
    assert.equal((await login(OWNER, OWNER_PASSWORD, ip)).status, 200, "IP korban terblokir lewat permintaan browser");
  });

  test("jalur sungguhan tidak pernah memicu perangkap", async () => {
    const ip = nextIp();
    for (const path of ["/", "/produk", "/produk/sambosa-ayam", "/tentang", "/lokasi", "/keranjang", "/admin", "/login", "/robots.txt", "/sitemap.xml", "/.well-known/security.txt", "/api/catalog", "/api/photos/000000000000000000000000", "/produk/tidak-ada"]) {
      assert.ok([200, 307, 308, 404].includes((await call(path, { ip })).status), path);
    }
    assert.equal((await login(OWNER, OWNER_PASSWORD, ip)).status, 200, "pengunjung biasa terblokir");
  });

  test("kolom tersembunyi di form pesanan: dijawab seolah berhasil, tidak disimpan, tiga kali = IP diblokir", async () => {
    const ip = nextIp();
    for (let i = 0; i < 3; i++) {
      const r = await call("/api/orders", { method: "POST", json: orderBody({ pesan_ekstra_1: "http://spam.example" }), ip });
      assert.equal(r.status, 200);
      assert.equal(r.data.order.id, "PSN-000000-000");
    }
    const list = await call("/api/orders", { cookie: ownerCookie, ip: nextIp() });
    assert.ok(!list.data.orders.some((o) => o.id === "PSN-000000-000"), "pesanan umpan tersimpan");
    assert.equal((await call("/api/orders", { method: "POST", json: orderBody(), ip })).status, 429);
  });

  test("satu sentuhan ringan (kolom umpan terisi sekali, mis. autofill) tidak memblokir pelanggan", async () => {
    const ip = nextIp();
    await call("/api/orders", { method: "POST", json: orderBody({ pesan_ekstra_1: "autofill" }), ip });
    assert.equal((await call("/api/orders", { method: "POST", json: orderBody(), ip })).status, 200);
  });

  test("username umpan: tiga kali dicoba, IP diblokir; pemilik asli dari IP lain tidak terganggu", async () => {
    const ip = nextIp();
    for (const u of ["admin", "root", "administrator"]) {
      assert.equal((await login(u, "tebakan-password-1", ip)).status, 401);
      await new Promise((r) => setTimeout(r, 400)); // pencatatan umpan berjalan sesudah respons (after())
    }
    assert.equal((await login(OWNER, OWNER_PASSWORD, ip)).status, 429);
    assert.equal((await login(OWNER, OWNER_PASSWORD)).status, 200);
  });

  test("pesanan publik tanpa kode dari browser ditolak", async () => {
    const ip = nextIp();
    const { ref, ...noRef } = orderBody();
    assert.equal((await call("/api/orders", { method: "POST", json: noRef, ip })).status, 400);
  });

  test("IPv6 dihitung per /64: memutar alamat dalam satu awalan tidak lolos dari blokir", async () => {
    const a = "2001:db8:1234:5678:aaaa:bbbb:cccc:0001";
    const b = "2001:db8:1234:5678:1111:2222:3333:9999";
    await call("/.env", { ip: a });
    assert.equal((await login(OWNER, OWNER_PASSWORD, b)).status, 429, "alamat lain di /64 yang sama tidak ikut terblokir");
    assert.equal((await login(OWNER, OWNER_PASSWORD, "2001:db8:1234:9999::1")).status, 200, "awalan /64 lain ikut terblokir");
  });

  test("pemilik bisa melihat dan mencabut semua blokir; staf tidak bisa", async () => {
    const before = await call("/api/security", { cookie: ownerCookie, ip: nextIp() });
    assert.ok(before.data.activeBans >= 1);
    const del = await call("/api/security", { method: "DELETE", cookie: ownerCookie, ip: nextIp() });
    assert.equal(del.status, 200);
    assert.ok(del.data.removed >= 1);
    assert.equal((await call("/api/security", { cookie: ownerCookie, ip: nextIp() })).data.activeBans, 0);
  });

  test("peringatan keamanan tercatat di Aktivitas pemilik", async () => {
    const r = await call("/api/activity?limit=100", { cookie: ownerCookie, ip: nextIp() });
    const sec = r.data.entries.filter((e) => e.action === "security");
    assert.ok(sec.length >= 3, `hanya ${sec.length} peringatan`);
    assert.ok(sec.some((e) => /jebakan_jalur/.test(e.detail)) && sec.some((e) => /form_umpan/.test(e.detail)));
    assert.ok(sec.every((e) => !/[\r\n]/.test(e.detail)), "catatan memuat baris baru dari penyerang");
  });
});

describe("login dan password", () => {
  test("kunci percobaan: 8 pertama diperiksa, sisanya 429, dan pemilik asli tidak ikut terkunci", async () => {
    const ip = nextIp();
    const codes = [];
    for (let i = 0; i < 11; i++) codes.push((await login(OWNER, `salah-${i}-salah-salah`, ip)).status);
    assert.deepEqual(codes, [401, 401, 401, 401, 401, 401, 401, 401, 429, 429, 429]);
    assert.equal((await login(OWNER, OWNER_PASSWORD)).status, 200, "pemilik asli terkunci oleh IP lain");
  });

  test("pesan error sama untuk username ada dan tidak ada", async () => {
    const a = await login(OWNER, "salah-salah-salah");
    const b = await login("tidak-ada-akun", "salah-salah-salah");
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.data.error, b.data.error);
  });

  test("cookie sesi HttpOnly, SameSite, Secure", async () => {
    const r = await login(OWNER, OWNER_PASSWORD);
    const raw = (r.headers.getSetCookie?.() ?? []).find((c) => c.startsWith("alba_session=")) ?? "";
    assert.match(raw, /HttpOnly/i);
    assert.match(raw, /SameSite=lax/i);
    assert.match(raw, /Secure/i);
  });

  test("password lemah ditolak saat buat akun, atur ulang, dan ganti sendiri", async () => {
    const weak = ["bismillah", "bismillah123", "Alhamdulillah2026", "1234567890", "aaaaaaaaaaaa", "AlbaFoodMarket!!", "ujiweak-7788", "P@ssw0rd!!!", "b1smillah123", "123bismillah", "bismillahbismillah"];
    for (const password of weak) {
      const r = await call("/api/users", { method: "POST", json: { name: "Uji Weak", username: "ujiweak", role: "kasir", password }, cookie: ownerCookie, ip: nextIp() });
      assert.equal(r.status, 400, `"${password}" diterima`);
    }
    const ok = await call("/api/users", { method: "POST", json: { name: "Kasir Uji", username: "kasiruji", role: "kasir", password: "kopi-susu-tebu-77" }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(ok.status, 200);
    const reset = await call(`/api/users/${ok.data.id}`, { method: "PATCH", json: { password: "bismillah!!" }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(reset.status, 400);
    const own = await call("/api/auth/password", { method: "POST", json: { current: OWNER_PASSWORD, next: "pemilik12345" }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(own.status, 400);
  });

  test("pindai password lemah menemukan akun berpassword umum (dibuat langsung di database)", async () => {
    const { createClient } = await import("@libsql/client");
    const { scryptSync, randomBytes: rb } = await import("node:crypto");
    const salt = rb(16);
    const hash = `${salt.toString("hex")}:${scryptSync("bismillah", salt, 32).toString("hex")}`;
    const db = createClient({ url: `file:${DB_FILE}` });
    await db.execute({ sql: "INSERT INTO users (username, name, role, pass_hash, created_at) VALUES ('putriuji', 'Putri Uji', 'produk', ?, ?)", args: [hash, new Date().toISOString()] });
    const r = await call("/api/security", { method: "POST", cookie: ownerCookie, ip: nextIp() });
    assert.equal(r.status, 200);
    assert.ok(r.data.weak.some((w) => w.username === "putriuji"), "akun berpassword 'bismillah' tidak terdeteksi");
    assert.ok(!r.data.weak.some((w) => w.username === OWNER), "pemilik dengan password kuat salah ditandai");
    assert.doesNotMatch(r.text, /bismillah|pass_hash/i, "hasil pindai membocorkan password atau hash");
  });
});

describe("hak akses per peran", () => {
  let kasir = "";
  before(async () => {
    const r = await login("kasiruji", "kopi-susu-tebu-77");
    assert.equal(r.status, 200);
    kasir = r.cookie;
  });

  test("kasir ditolak di semua yang bukan haknya", async () => {
    const forbid = [["GET", "/api/users"], ["GET", "/api/costs"], ["GET", "/api/activity"], ["GET", "/api/security"], ["POST", "/api/security"], ["DELETE", "/api/security"], ["PUT", "/api/about"], ["PUT", "/api/stock/sambosa-ayam"], ["PUT", "/api/products/sambosa-ayam"], ["DELETE", "/api/customers/1"]];
    for (const [method, path] of forbid) {
      const r = await call(path, { method, json: {}, cookie: kasir, ip: nextIp() });
      assert.equal(r.status, 403, `${method} ${path} -> ${r.status}`);
    }
  });

  test("kasir tidak bisa memakai harga grosir, potongan, atau piutang lewat API", async () => {
    const item = { slug: "kulit-sambosa-large", qty: 20 };
    const cases = [{ wholesale: true }, { discount: 5000 }, { paid: 1 }];
    for (const extra of cases) {
      const r = await call("/api/sales", { method: "POST", json: { pay: "Tunai", items: [item], ...extra }, cookie: kasir, ip: nextIp() });
      assert.equal(r.status, 403, `${JSON.stringify(extra)} -> ${r.status}`);
    }
  });
});

describe("masukan jahat", () => {
  test("slug berbahaya dan harga dari klien tidak dipercaya", async () => {
    for (const slug of ["__proto__", "constructor", "x' OR 1=1--"]) {
      const r = await call("/api/sales", { method: "POST", json: { pay: "Tunai", items: [{ slug, qty: 1 }] }, cookie: ownerCookie, ip: nextIp() });
      assert.equal(r.status, 400, `${slug} -> ${r.status}`);
    }
    // Akun tanpa izin harga tidak bisa menentukan harga sendiri (hanya pemilik boleh; lihat tes harga manual).
    const kasir = (await login("kasiruji", "kopi-susu-tebu-77")).cookie;
    const sale = await call("/api/sales", { method: "POST", json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", qty: 1, price: 1 }] }, cookie: kasir, ip: nextIp() });
    assert.equal(sale.status, 403, "harga dari klien dipakai");
  });

  test("jumlah dan potongan tidak masuk akal ditolak", async () => {
    for (const body of [{ qty: -1 }, { qty: 0.5 }, { qty: 99999 }]) {
      const r = await call("/api/sales", { method: "POST", json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", ...body }] }, cookie: ownerCookie, ip: nextIp() });
      assert.equal(r.status, 400);
    }
    for (const discount of [-5, 1.5, 999_999_999]) {
      const r = await call("/api/sales", { method: "POST", json: { pay: "Tunai", discount, items: [{ slug: "sambosa-ayam", qty: 1 }] }, cookie: ownerCookie, ip: nextIp() });
      assert.equal(r.status, 400, `potongan ${discount}`);
    }
  });

  test("ongkir: masuk tagihan dan piutang, ditolak bila tidak masuk akal atau bukan antar", async () => {
    const item = [{ slug: "sambosa-ayam", qty: 1 }];
    for (const shipping of [-1, 1.5, "10000", 999_999_999]) {
      const r = await call("/api/sales", { method: "POST", json: { pay: "Tunai", delivery: "antar", shipping, items: item }, cookie: ownerCookie, ip: nextIp() });
      assert.equal(r.status, 400, `ongkir ${JSON.stringify(shipping)}`);
    }
    const nonDelivery = await call("/api/sales", { method: "POST", json: { pay: "Tunai", shipping: 10000, items: item }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(nonDelivery.status, 400, "ongkir tanpa antar diterima");

    const base = (await call("/api/sales", { method: "POST", json: { pay: "Tunai", items: item }, cookie: ownerCookie, ip: nextIp() })).data.sale;
    const sale = await call("/api/sales", { method: "POST", json: { pay: "Tunai", delivery: "antar", address: "Jl Uji", shipping: 12000, paid: 1000, items: item }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(sale.status, 200);
    assert.equal(sale.data.sale.shipping, 12000);
    assert.equal(sale.data.sale.total, base.total + 12000, "ongkir tidak masuk total");
    assert.equal(sale.data.sale.paid, 1000);
    const list = (await call("/api/sales", { cookie: ownerCookie, ip: nextIp() })).data.sales;
    assert.equal(list.find((s) => s.id === sale.data.sale.id).shipping, 12000, "ongkir hilang setelah dimuat ulang");
  });

  test("pesanan publik: baris baru diratakan, kolom staf diabaikan", async () => {
    const r = await call("/api/orders", { method: "POST", json: orderBody({ name: "Budi\nPesanan palsu: Rp 0", address: "Jl A\nBaris 2", mode: "antar", deposit: 999999, pickupDate: "2026-12-01" }), ip: nextIp() });
    assert.equal(r.status, 200);
    assert.doesNotMatch(r.data.order.name, /\n/);
    assert.doesNotMatch(r.data.order.address, /\n/);
    assert.equal(r.data.order.deposit, 0, "pembeli bisa mengisi DP");
  });

  test("body terlalu besar atau bukan JSON ditolak tanpa stack trace", async () => {
    const big = await call("/api/customers", { method: "POST", json: { name: "x".repeat(300_000) }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(big.status, 400);
    const bad = await call("/api/customers", { method: "POST", body: "{bukan json", headers: { "Content-Type": "application/json" }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(bad.status, 400);
    assert.doesNotMatch(bad.text, /at .*\.(js|ts):\d+|node_modules/);
  });

  test("foto: isi harus gambar asli; sumber gambar luar ditolak; slug cadangan ditolak", async () => {
    const fake = await call("/api/photos", { method: "POST", body: "<html><script>alert(1)</script></html>", headers: { "Content-Type": "image/png" }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(fake.status, 415);
    const jpegAsPng = await call("/api/photos", { method: "POST", body: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]), headers: { "Content-Type": "image/png" }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(jpegAsPng.status, 415, "isi JPEG yang mengaku PNG diterima");
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    const real = await call("/api/photos", { method: "POST", body: png, headers: { "Content-Type": "image/png" }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(real.status, 200);
    const served = await fetch(BASE + real.data.url, { headers: { "x-real-ip": nextIp() } });
    assert.equal(served.headers.get("content-type"), "image/png");
    assert.equal(served.headers.get("x-content-type-options"), "nosniff");

    const product = (image) => ({ product: { name: "Uji", category: "sambosa", image, summary: "", price: 1000 }, isNew: true });
    assert.equal((await call("/api/products/uji-gambar-luar", { method: "PUT", json: product("https://evil.example/pixel.gif"), cookie: ownerCookie, ip: nextIp() })).status, 400);
    assert.equal((await call("/api/products/constructor", { method: "PUT", json: product("/products/sambosa-ayam.jpg"), cookie: ownerCookie, ip: nextIp() })).status, 400);
    for (const bad of ["/products/%2e%2e/api/users", "/products/../api/users", "/api/photos/zzz", "//evil.example/x.png", "https://images.unsplash.com@evil.example/x.png"]) {
      assert.equal((await call("/api/products/uji-sumber-buruk", { method: "PUT", json: product(bad), cookie: ownerCookie, ip: nextIp() })).status, 400, bad);
    }
  });

  test("halaman Tentang meng-escape HTML dari pemilik", async () => {
    const put = await call("/api/about", { method: "PUT", json: { title: "<script>alert(1)</script> Toko", intro: "<img src=x onerror=alert(1)>", story: "p", values: [] }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(put.status, 200);
    const page = (await call("/tentang", { ip: nextIp() })).text;
    assert.doesNotMatch(page, /<script>alert\(1\)<\/script>/);
    assert.doesNotMatch(page, /<img src=x onerror/);
    await call("/api/about", { method: "PUT", json: { reset: true }, cookie: ownerCookie, ip: nextIp() });
  });

  test("struk PNG (/api/slips dan /struk/[id]): wajib PNG valid, cocok pesanan/IP, staf untuk kuitansi, dan punya OG image", async () => {
    const pngBytes = readFileSync("public/logo-mark.png");
    const upload = (kind, ref, bytes, opts = {}) => {
      const fd = new FormData();
      fd.append("kind", kind);
      fd.append("ref", ref);
      fd.append("file", new Blob([bytes], { type: "image/png" }), "slip.png");
      return call("/api/slips", { method: "POST", body: fd, ...opts });
    };

    // Origin asing ditolak; kuitansi tanpa login ditolak; pesanan fiktif ditolak.
    assert.equal((await upload("order", "ABCDEF12", pngBytes, { origin: "https://evil.example", ip: nextIp() })).status, 403);
    assert.equal((await upload("sale", "AFM-000000-001", pngBytes, { ip: nextIp() })).status, 401);
    assert.equal((await upload("order", "TIDAKADA", pngBytes, { ip: nextIp() })).status, 404);

    // Buat pesanan publik, unggah dari IP lain ditolak, bukan PNG ditolak, dari IP sama berhasil & idempoten.
    const buyerIp = nextIp();
    const ord = orderBody();
    const createdOrder = await call("/api/orders", { method: "POST", json: ord, ip: buyerIp });
    assert.equal(createdOrder.status, 200);
    assert.equal((await upload("order", ord.ref, pngBytes, { ip: nextIp() })).status, 403, "IP lain bisa mengunggah struk pesanan orang");
    assert.equal((await upload("order", ord.ref, Buffer.from("<html>bukan png</html>"), { ip: buyerIp })).status, 415);

    const ok1 = await upload("order", ord.ref, pngBytes, { ip: buyerIp });
    assert.equal(ok1.status, 200);
    assert.match(ok1.data.url, /^\/struk\/[a-f0-9]{24}$/);
    const ok2 = await upload("order", ord.ref, pngBytes, { ip: buyerIp });
    assert.equal(ok2.data.id, ok1.data.id, "pesanan publik membuat gambar ganda");

    const img = await call(ok1.data.imageUrl, { ip: nextIp() });
    assert.equal(img.status, 200);
    assert.equal(img.headers.get("content-type"), "image/png");
    assert.equal(img.headers.get("x-content-type-options"), "nosniff");
    const page = await call(ok1.data.url, { ip: nextIp() });
    assert.equal(page.status, 200);
    assert.match(page.text, /property="og:image"/);
    assert.match(page.text, new RegExp(`/api/slips/${ok1.data.id}`));
    assert.match(page.text, /noindex/i);
    assert.match(page.text, /Menunggu konfirmasi/);

    // Status awal belum dikonfirmasi dan tidak membocorkan nomor HP; setelah dikonfirmasi admin, berubah jadi Terkonfirmasi.
    const stBefore = await call(`/api/slips/${ok1.data.id}/status`, { ip: nextIp() });
    assert.equal(stBefore.status, 200);
    assert.equal(stBefore.data.confirmed, false);
    assert.equal(stBefore.data.status, "baru");
    assert.doesNotMatch(stBefore.text, /0812/);
    const confirm = await call(`/api/orders/${createdOrder.data.order.id}`, {
      method: "PATCH",
      json: { status: "diproses" },
      cookie: ownerCookie,
      ip: nextIp(),
    });
    assert.equal(confirm.status, 200);
    const stAfter = await call(`/api/slips/${ok1.data.id}/status`, { ip: nextIp() });
    assert.equal(stAfter.status, 200);
    assert.equal(stAfter.data.confirmed, true);
    assert.equal(stAfter.data.status, "diproses");
    const pageAfter = await call(ok1.data.url, { ip: nextIp() });
    assert.match(pageAfter.text, /Terkonfirmasi/);

    // Kuitansi kasir oleh pemilik berhasil dan tampil di /struk/[id].
    const sale = await call("/api/sales", { method: "POST", json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", qty: 1 }] }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(sale.status, 200);
    const slipSale = await upload("sale", sale.data.sale.id, pngBytes, { cookie: ownerCookie, ip: nextIp() });
    assert.equal(slipSale.status, 200);
    const salePage = await call(slipSale.data.url, { ip: nextIp() });
    assert.equal(salePage.status, 200);
    assert.match(salePage.text, /Kuitansi/);
  });
});

describe("struk: batas akses per akun dan penyimpanan", () => {
  const pngBytes = readFileSync("public/logo-mark.png");
  const upload = (kind, ref, opts = {}) => {
    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("ref", ref);
    fd.append("file", new Blob([pngBytes], { type: "image/png" }), "slip.png");
    return call("/api/slips", { method: "POST", body: fd, ip: nextIp(), ...opts });
  };

  test("kasir hanya bisa membuat struk untuk transaksinya sendiri; transaksi orang lain tidak terbaca dan tidak bisa ditebak", async () => {
    const kasir = (await login("kasiruji", "kopi-susu-tebu-77")).cookie;
    assert.ok(kasir, "kasir uji tidak bisa login");
    const secret = await call("/api/sales", { method: "POST", cookie: ownerCookie, ip: nextIp(), json: { pay: "Tunai", buyer: "Pembeli Rahasia Pemilik", items: [{ slug: "kulit-sambosa-large", qty: 20 }] } });
    assert.equal(secret.status, 200);
    const secretId = secret.data.sale.id;

    // Sebelum diperbaiki: 200, dan /struk/<id> memuat nama pembeli + total transaksi pemilik.
    const other = await upload("sale", secretId, { cookie: kasir });
    assert.equal(other.status, 404, "kasir bisa membuat struk untuk transaksi milik orang lain");
    const none = await upload("sale", "AFM-999999-999", { cookie: kasir });
    assert.equal(none.status, 404);
    assert.equal(other.data.error, none.data.error, "jawaban berbeda membocorkan ID transaksi yang ada");

    // Transaksi milik kasir sendiri: boleh; pemilik (sales_all): boleh untuk semua.
    const own = await call("/api/sales", { method: "POST", cookie: kasir, ip: nextIp(), json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", qty: 1 }] } });
    assert.equal(own.status, 200);
    assert.equal((await upload("sale", own.data.sale.id, { cookie: kasir })).status, 200);
    const byOwner = await upload("sale", own.data.sale.id, { cookie: ownerCookie });
    assert.equal(byOwner.status, 200);
    const page = await call(byOwner.data.url, { ip: nextIp() });
    assert.equal(page.status, 200);
    assert.doesNotMatch(page.text, /Pembeli Rahasia Pemilik/);
    assert.equal((await upload("sale", secretId, { cookie: ownerCookie })).status, 200, "pemilik harus tetap bisa");
  });

  test("slip pesanan dari kasir: pesanan tercatat tanpa transaksi, slip bisa dibuka; orang lain tidak bisa menempel slip di pesanan itu", async () => {
    const kasir = (await login("kasiruji", "kopi-susu-tebu-77")).cookie;
    const stockBefore = (await call("/api/stock", { cookie: ownerCookie, ip: nextIp() })).data;
    const salesBefore = (await call("/api/sales", { cookie: ownerCookie, ip: nextIp() })).data.sales.length;
    const ord = orderBody({ name: "Pembeli Slip Kasir", mode: "ambil" });
    const made = await call("/api/orders", { method: "POST", json: ord, cookie: kasir, ip: nextIp() });
    assert.equal(made.status, 200);
    assert.equal(made.data.order.source, "staff");
    assert.equal(made.data.order.status, "baru");
    const slip = await upload("order", ord.ref, { cookie: kasir });
    assert.equal(slip.status, 200);
    const page = await call(slip.data.url, { ip: nextIp() });
    assert.equal(page.status, 200);
    assert.match(page.text, /Pembeli Slip Kasir/);
    // Slip pesanan tidak mengurangi stok dan tidak membuat transaksi (itu terjadi saat pesanan diproses di Kasir).
    assert.deepEqual((await call("/api/stock", { cookie: ownerCookie, ip: nextIp() })).data, stockBefore, "stok berkurang saat slip dibuat");
    assert.equal((await call("/api/sales", { cookie: ownerCookie, ip: nextIp() })).data.sales.length, salesBefore, "slip pesanan membuat transaksi");
    assert.equal((await upload("order", ord.ref, { ip: nextIp() })).status, 403, "orang tanpa login bisa menempel slip di pesanan kasir");
  });

  test("slip pesanan kasir memakai harga grosir dan diskon pelanggan; pesanan publik tetap eceran", async () => {
    const kasir = (await login("kasiruji", "kopi-susu-tebu-77")).cookie;
    const put = await call("/api/products/uji-grosir-slip", {
      method: "PUT",
      cookie: ownerCookie,
      ip: nextIp(),
      json: { isNew: true, product: { name: "Uji Grosir Slip", category: "sambosa", image: "/products/sambosa-ayam.jpg", summary: "", price: 10000, wholesalePrice: 8000, wholesaleMin: 5 } },
    });
    assert.equal(put.status, 200);
    const phone = `0813${Math.floor(1e7 + Math.random() * 9e7)}`;
    const cust = await call("/api/customers", { method: "POST", cookie: ownerCookie, ip: nextIp(), json: { name: "Toko Grosir Uji", phone, type: "grosir", discountPct: 10 } });
    assert.equal(cust.status, 200);
    const item = [{ slug: "uji-grosir-slip", qty: 10 }];

    // Sebelum diperbaiki: slip selalu harga eceran (10 x 10.000), walau pelanggannya grosir.
    const order = await call("/api/orders", { method: "POST", cookie: kasir, ip: nextIp(), json: orderBody({ items: item, customerId: cust.data.id }) });
    assert.equal(order.status, 200);
    assert.equal(order.data.order.items[0].price, 8000, "slip pelanggan grosir memakai harga eceran");
    assert.equal(order.data.order.discount, 8000, "diskon pelanggan 10% dari 80.000");
    assert.equal(order.data.order.totalEst, 72000);
    assert.equal(order.data.order.customerId, cust.data.id);

    // Jumlah di bawah minimum grosir tetap eceran (sama dengan transaksi).
    const few = await call("/api/orders", { method: "POST", cookie: kasir, ip: nextIp(), json: orderBody({ items: [{ slug: "uji-grosir-slip", qty: 2 }], customerId: cust.data.id }) });
    assert.equal(few.data.order.items[0].price, 10000);

    // Akun kasir tanpa izin grosir tidak bisa meminta harga grosir untuk pembeli umum; pelanggan fiktif ditolak.
    assert.equal((await call("/api/orders", { method: "POST", cookie: kasir, ip: nextIp(), json: orderBody({ items: item, wholesale: true }) })).status, 403);
    assert.equal((await call("/api/orders", { method: "POST", cookie: kasir, ip: nextIp(), json: orderBody({ items: item, customerId: 999999 }) })).status, 400);

    // Pembeli publik tidak bisa menyetel pelanggan/grosir sendiri.
    const pub = await call("/api/orders", { method: "POST", ip: nextIp(), json: orderBody({ items: item, customerId: cust.data.id, wholesale: true }) });
    assert.equal(pub.status, 200);
    assert.equal(pub.data.order.items[0].price, 10000, "pembeli publik mendapat harga grosir");
    assert.equal(pub.data.order.discount, 0);
  });

  test("harga satuan manual: hanya pemilik dan kanvasing, tervalidasi, tercatat; kasir biasa dan pembeli publik ditolak", async () => {
    const kasir = (await login("kasiruji", "kopi-susu-tebu-77")).cookie;
    const catalog = (await call("/api/sales", { method: "POST", cookie: ownerCookie, ip: nextIp(), json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", qty: 1 }] } })).data.sale.items[0].price;

    // Kasir biasa: harga manual yang berbeda ditolak (sebelumnya harga dari klien diabaikan diam-diam; sekarang ditolak tegas).
    const k = await call("/api/sales", { method: "POST", cookie: kasir, ip: nextIp(), json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", qty: 1, price: 1 }] } });
    assert.equal(k.status, 403, "kasir bisa mengubah harga satuan");
    // Kanvasing berizin harga manual: dipakai server untuk transaksi dan slip.
    const mk = await call("/api/users", { method: "POST", json: { name: "Kanvas Uji", username: "kanvasuji", role: "kanvasing", password: "teh-manis-gula-88" }, cookie: ownerCookie, ip: nextIp() });
    assert.equal(mk.status, 200);
    const kanvas = (await login("kanvasuji", "teh-manis-gula-88")).cookie;
    const ks = await call("/api/sales", { method: "POST", cookie: kanvas, ip: nextIp(), json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", qty: 2, price: 9999 }] } });
    assert.equal(ks.status, 200);
    assert.equal(ks.data.sale.total, 2 * 9999);
    const ko = await call("/api/orders", { method: "POST", cookie: kanvas, ip: nextIp(), json: orderBody({ items: [{ slug: "sambosa-ayam", qty: 1, price: 9999 }] }) });
    assert.equal(ko.status, 200);
    assert.equal(ko.data.order.items[0].price, 9999);
    // Harga yang sama dengan katalog tidak butuh izin.
    assert.equal((await call("/api/sales", { method: "POST", cookie: kasir, ip: nextIp(), json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", qty: 1, price: catalog }] } })).status, 200);

    // Pemilik: harga manual dipakai server, total ikut, dan tercatat di Aktivitas.
    const o = await call("/api/sales", { method: "POST", cookie: ownerCookie, ip: nextIp(), json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", qty: 3, price: 12345 }] } });
    assert.equal(o.status, 200);
    assert.equal(o.data.sale.items[0].price, 12345);
    assert.equal(o.data.sale.total, 3 * 12345);
    const act = (await call("/api/activity", { cookie: ownerCookie, ip: nextIp() })).text;
    assert.match(act, /harga manual/);

    // Nilai tidak masuk akal ditolak.
    for (const price of [0, -5, 1.5, "100", 100_000_001]) {
      const r = await call("/api/sales", { method: "POST", cookie: ownerCookie, ip: nextIp(), json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", qty: 1, price }] } });
      assert.equal(r.status, 400, `harga ${JSON.stringify(price)}`);
    }

    // Slip pesanan: sama. Pembeli publik tidak bisa menyetel harga.
    const slipOwner = await call("/api/orders", { method: "POST", cookie: ownerCookie, ip: nextIp(), json: orderBody({ items: [{ slug: "sambosa-ayam", qty: 2, price: 11111 }] }) });
    assert.equal(slipOwner.status, 200);
    assert.equal(slipOwner.data.order.items[0].price, 11111);
    assert.equal(slipOwner.data.order.totalEst, 22222);
    assert.equal((await call("/api/orders", { method: "POST", cookie: kasir, ip: nextIp(), json: orderBody({ items: [{ slug: "sambosa-ayam", qty: 2, price: 11111 }] }) })).status, 403);
    const pub = await call("/api/orders", { method: "POST", ip: nextIp(), json: orderBody({ items: [{ slug: "sambosa-ayam", qty: 2, price: 1 }] }) });
    assert.equal(pub.status, 200);
    assert.equal(pub.data.order.items[0].price, catalog, "pembeli publik menyetel harga sendiri");
  });

  test("pelanggan bertempo (TOP): kasir boleh piutang, jatuh tempo dihitung server, piutang tampil per pelanggan", async () => {
    const kasir = (await login("kasiruji", "kopi-susu-tebu-77")).cookie;
    const phone = (n) => `0814${Math.floor(1e7 + Math.random() * 9e7)}${n}`;
    const top = await call("/api/customers", { method: "POST", cookie: ownerCookie, ip: nextIp(), json: { name: "Toko TOP Uji", phone: phone(1), termDays: 7 } });
    assert.equal(top.status, 200);
    const cash = await call("/api/customers", { method: "POST", cookie: ownerCookie, ip: nextIp(), json: { name: "Toko Tunai Uji", phone: phone(2) } });
    const item = [{ slug: "sambosa-ayam", qty: 2 }];

    // Mengatur tempo butuh izin piutang; nilai tidak masuk akal ditolak.
    assert.equal((await call("/api/customers", { method: "POST", cookie: kasir, ip: nextIp(), json: { name: "Kasir Atur Tempo", phone: phone(3), termDays: 30 } })).status, 403);
    for (const termDays of [-1, 91, 1.5, "7"]) {
      assert.equal((await call("/api/customers", { method: "POST", cookie: ownerCookie, ip: nextIp(), json: { name: "Tempo Salah", phone: phone(4), termDays } })).status, 400, `tempo ${JSON.stringify(termDays)}`);
    }

    // Pelanggan tanpa tempo: kasir tetap tidak boleh bayar belakangan.
    assert.equal((await call("/api/sales", { method: "POST", cookie: kasir, ip: nextIp(), json: { pay: "Tunai", paid: 0, customerId: cash.data.id, items: item } })).status, 403);
    assert.equal((await call("/api/sales", { method: "POST", cookie: kasir, ip: nextIp(), json: { pay: "Tunai", paid: 0, items: item } })).status, 403);

    // Pelanggan TOP 7 hari: boleh piutang; jatuh tempo = hari ini (WIB) + 7.
    const sale = await call("/api/sales", { method: "POST", cookie: kasir, ip: nextIp(), json: { pay: "Tunai", paid: 0, customerId: top.data.id, items: item } });
    assert.equal(sale.status, 200);
    const due = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(new Date(Date.now() + 7 * 86_400_000));
    assert.equal(sale.data.sale.paid, 0);
    assert.equal(sale.data.sale.dueDate, due);

    // Dibayar penuh = tidak ada jatuh tempo.
    const paid = await call("/api/sales", { method: "POST", cookie: kasir, ip: nextIp(), json: { pay: "Tunai", customerId: top.data.id, items: item } });
    assert.equal(paid.data.sale.dueDate, "");

    // Kolom piutang per pelanggan (pemilik): belum lewat tempo -> overdue 0; setelah jatuh tempo lewat -> terhitung.
    const row = async () => (await call("/api/customers", { cookie: ownerCookie, ip: nextIp() })).data.customers.find((c) => c.id === top.data.id);
    assert.equal((await row()).termDays, 7);
    assert.equal((await row()).owed, sale.data.sale.total);
    assert.equal((await row()).overdue, 0);
    const { createClient } = await import("@libsql/client");
    const db = createClient({ url: `file:${DB_FILE}` });
    await db.execute({ sql: "UPDATE sales SET due_date = '2020-01-01' WHERE id = ?", args: [sale.data.sale.id] });
    assert.equal((await row()).overdue, sale.data.sale.total, "piutang lewat tempo tidak terhitung");

    // Dilunasi: piutang pelanggan kembali 0.
    const pay = await call(`/api/sales/${sale.data.sale.id}/payments`, { method: "POST", cookie: ownerCookie, ip: nextIp(), json: { amount: sale.data.sale.total, method: "Tunai" } });
    assert.equal(pay.status, 200);
    assert.equal((await row()).owed, 0);
    assert.equal((await row()).overdue, 0);
    // Kasir tidak melihat angka piutang pelanggan (hanya akun yang boleh melihat semua penjualan).
    const asKasir = (await call("/api/customers", { cookie: kasir, ip: nextIp() })).data.customers.find((c) => c.id === top.data.id);
    assert.equal(asKasir.owed, 0);
  });

  test("penyimpanan struk pesanan publik dibatasi; kuitansi staf dan pemesanan tidak ikut terhenti", async () => {
    const { createClient } = await import("@libsql/client");
    const db = createClient({ url: `file:${DB_FILE}` });
    const cap = 300 * 1024 * 1024;
    await db.execute({
      sql: `INSERT INTO slips (id, kind, ref_id, title, description, filename, width, height, data, created_at, expires_at)
            VALUES ('ffffffffffffffffffffffff', 'order', 'CAPTEST01', 'uji', 'uji', 'uji.png', 200, 200, zeroblob(?), ?, ?)`,
      args: [cap, new Date().toISOString(), Date.now() + 3600_000],
    });
    try {
      const ip = nextIp();
      const ord = orderBody();
      assert.equal((await call("/api/orders", { method: "POST", json: ord, ip })).status, 200, "pemesanan berhenti saat penyimpanan struk penuh");
      assert.equal((await upload("order", ord.ref, { ip })).status, 503, "struk pesanan publik melewati batas penyimpanan");
      const sale = await call("/api/sales", { method: "POST", cookie: ownerCookie, ip: nextIp(), json: { pay: "Tunai", items: [{ slug: "sambosa-ayam", qty: 1 }] } });
      assert.equal((await upload("sale", sale.data.sale.id, { cookie: ownerCookie })).status, 200, "kuitansi staf ikut diblokir");
    } finally {
      await db.execute("DELETE FROM slips WHERE id = 'ffffffffffffffffffffffff'");
    }
  });
});
