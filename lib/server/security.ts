import "server-only";
import { createHmac } from "node:crypto";
import { logActivity } from "./activity";
import { clientIp } from "./auth";
import { getDb } from "./db";
import { verifyPassword } from "./password";

/**
 * Perangkap keamanan. Pengunjung biasa tidak pernah menyentuhnya: jalur yang hanya dicari pemindai (middleware.ts),
 * kolom tersembunyi di form pesanan, username umpan di login, dan pesanan tanpa kode dari browser. Tiap sentuhan
 * menambah skor IP; skor mencapai BAN_SCORE = IP ditolak di login dan pesanan publik, dan pemilik melihat peringatan
 * merah di menu Aktivitas. IPv6 dihitung per /64 (lihat `normalizeIp`). Pemilik bisa mencabut semua blokir
 * (kartu Pemeriksaan keamanan), karena IP bersama (Wi-Fi toko, CGNAT operator) bisa ikut terblokir.
 */

/** Bobot: 3 = pasti bukan manusia (langsung diblokir), 1 = mencurigakan (3 kali dalam jendela = diblokir). */
export type Weight = 1 | 3;

const BAN_SCORE = 3;
const WINDOW_MS = 24 * 3600_000; // skor kedaluwarsa bila tidak ada sentuhan baru
const BAN_MS = 24 * 3600_000;
const REPEAT_BAN_MS = 7 * 24 * 3600_000; // yang pernah diblokir lalu kembali
const MAX_LOG_PER_HOUR = 60; // batas global catatan peringatan: pemindai berantai tidak bisa membanjiri log dan database
const KEEP_LOG_DAYS = 90;

/** Username yang hanya dicoba penebak password. Akun sungguhan bernama begini tidak dianggap umpan (dicek ada di database). */
const DECOY_USERNAMES: Readonly<Record<string, true>> = Object.fromEntries(
  ["admin", "administrator", "root", "superadmin", "sysadmin", "webmaster", "test", "demo", "guest", "user",
    "support", "backup_admin", "dbadmin", "postgres", "mysql", "ubuntu", "oracle", "tomcat", "wpadmin"].map((n) => [n, true] as const),
);
export const isDecoyUsername = (username: string) => Object.hasOwn(DECOY_USERNAMES, username);

/** Hash IP berkunci (HMAC). Set `IP_HASH_SECRET` di hosting agar hash tidak bisa dibalik dengan menebak seluruh ruang IPv4. */
export const ipHash = (ip: string) => createHmac("sha256", process.env.IP_HASH_SECRET || "alba").update(ip).digest("hex").slice(0, 24);

/** True bila IP permintaan ini sedang diblokir. Satu pembacaan database. */
export async function isBanned(req: Request): Promise<boolean> {
  const db = await getDb();
  const row = (await db.execute({ sql: "SELECT banned_until FROM security_bans WHERE ip_hash = ?", args: [ipHash(clientIp(req))] })).rows[0];
  return row !== undefined && Number(row.banned_until) > Date.now();
}

/** Teks aman untuk log: hanya ASCII tercetak (baris baru dan karakter kontrol dari penyerang tidak ikut), dipangkas. */
const clean = (s: string, max: number) => s.replace(/[^\x20-\x7e]/g, "?").slice(0, max);

/**
 * Catat sentuhan perangkap. Skor diperbarui dalam SATU pernyataan atomik (permintaan paralel tidak bisa lolos semua).
 * IP yang sudah diblokir tidak menulis apa pun lagi. Mengembalikan true bila IP ini sekarang diblokir.
 */
export async function reportThreat(req: Request, kind: string, detail: string, weight: Weight): Promise<boolean> {
  try {
    const db = await getDb();
    const ip = clientIp(req);
    const hash = ipHash(ip);
    const now = Date.now();

    const up = (
      await db.execute({
        sql: `INSERT INTO security_bans (ip_hash, score, first_at, banned_until) VALUES (?1, ?2, ?3, 0)
              ON CONFLICT(ip_hash) DO UPDATE SET
                score = CASE WHEN banned_until > ?3 THEN score WHEN ?3 - first_at > ?4 THEN ?2 ELSE score + ?2 END,
                first_at = CASE WHEN banned_until <= ?3 AND ?3 - first_at > ?4 THEN ?3 ELSE first_at END
              RETURNING score, banned_until`,
        args: [hash, weight, now, WINDOW_MS],
      })
    ).rows[0];
    if (Number(up.banned_until) > now) return true; // sudah diblokir: tidak ada tulisan tambahan

    let banned = false;
    let repeat = false;
    if (Number(up.score) >= BAN_SCORE) {
      // Hanya satu dari permintaan paralel yang berhasil memulai blokir (kondisi banned_until <= now dan skor >= batas).
      const ban = (
        await db.execute({
          sql: `UPDATE security_bans SET banned_until = ?1 + CASE WHEN banned_until > 0 THEN ?2 ELSE ?3 END, score = 0
                WHERE ip_hash = ?4 AND banned_until <= ?1 AND score >= ?5 RETURNING banned_until`,
          args: [now, REPEAT_BAN_MS, BAN_MS, hash, BAN_SCORE],
        })
      ).rows[0];
      banned = Boolean(ban);
      repeat = banned && Number(ban.banned_until) - now > BAN_MS;
    }

    // Catat hanya bila (a) blokir baru dimulai atau (b) sentuhan ringan; dan hanya selama batas global per jam belum terlewati.
    if (banned || weight < BAN_SCORE) {
      const since = new Date(now - 3600_000).toISOString();
      const recent = Number((await db.execute({ sql: "SELECT COUNT(*) AS n FROM activity_log WHERE action = 'security' AND at >= ?", args: [since] })).rows[0].n);
      const who = { id: 0, name: "Sistem keamanan", role: "sistem" };
      if (recent < MAX_LOG_PER_HOUR) {
        const note = banned ? ` · DIBLOKIR ${repeat ? "7 hari" : "24 jam"}` : ` · skor ${up.score}/${BAN_SCORE}`;
        await logActivity(who, "security", `${clean(kind, 30)} · ${clean(detail, 120)} · IP ${clean(ip, 45)}${note}`);
      } else if (recent === MAX_LOG_PER_HOUR) {
        await logActivity(who, "security", `banjir peringatan: lebih dari ${MAX_LOG_PER_HOUR} per jam, yang berikutnya tidak dicatat sampai jam depan (IP tetap diblokir)`);
      }
    }

    // Bersih-bersih sesekali (bukan tiap sentuhan): blokir lama yang sudah lewat dan catatan peringatan yang terlalu tua.
    if (Math.random() < 0.05) {
      const old = now - 30 * 24 * 3600_000;
      await db.batch(
        [
          { sql: "DELETE FROM security_bans WHERE ip_hash IN (SELECT ip_hash FROM security_bans WHERE banned_until < ? AND first_at < ? LIMIT 500)", args: [old, old] },
          { sql: "DELETE FROM activity_log WHERE action = 'security' AND at < ?", args: [new Date(now - KEEP_LOG_DAYS * 86_400_000).toISOString()] },
        ],
        "write",
      );
    }
    return banned;
  } catch (err) {
    // Gagal mencatat tidak boleh menjatuhkan permintaan.
    console.error("[security] gagal mencatat", kind, err);
    return false;
  }
}

/** Cabut semua blokir IP (pemilik). Mengembalikan jumlah baris yang dihapus. */
export async function clearBans(): Promise<number> {
  const db = await getDb();
  return (await db.execute("DELETE FROM security_bans")).rowsAffected;
}

/** Jumlah peringatan keamanan (tanpa catatan pindai password) dan IP yang sedang diblokir. */
export async function securityStats(): Promise<{ events24h: number; activeBans: number }> {
  const db = await getDb();
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const [ev, bans] = await Promise.all([
    db.execute({ sql: "SELECT COUNT(*) AS n FROM activity_log WHERE action = 'security' AND at >= ? AND detail NOT LIKE 'pindai%'", args: [since] }),
    db.execute({ sql: "SELECT COUNT(*) AS n FROM security_bans WHERE banned_until > ?", args: [Date.now()] }),
  ]);
  return { events24h: Number(ev.rows[0].n), activeBans: Number(bans.rows[0].n) };
}

export type WeakAccount = { id: number; username: string; name: string; role: string };

const SCAN_LIMIT = 60;

/**
 * Pindai akun staf yang password-nya salah satu tebakan paling umum (kata umum, username, angka urut). Hash tidak bisa
 * dibalik, jadi yang dicoba hanya belasan tebakan per akun; akun yang lolos pindai belum tentu kuat.
 * Dijalankan hanya atas permintaan pemilik karena scrypt sengaja lambat. `total` > `scanned` bila akun melebihi batas.
 */
export async function scanWeakPasswords(): Promise<{ weak: WeakAccount[]; scanned: number; total: number }> {
  const db = await getDb();
  const total = Number((await db.execute("SELECT COUNT(*) AS n FROM users")).rows[0].n);
  const users = (await db.execute({ sql: "SELECT id, username, name, role, pass_hash FROM users ORDER BY id LIMIT ?", args: [SCAN_LIMIT] })).rows;
  const common = ["bismillah", "bismillah123", "alhamdulillah", "password", "12345678", "123456789", "1234567890", "albafood", "albafoodmarket"];
  const weak: WeakAccount[] = [];
  for (let i = 0; i < users.length; i += 4) {
    // Empat akun sekaligus: scrypt berjalan di threadpool Node, jadi paralel tetapi tidak menghabiskan semua CPU.
    const batch = await Promise.all(
      users.slice(i, i + 4).map(async (u) => {
        const name = String(u.username);
        const guesses = [...common, name, `${name}123`, `${name}1234`, `${name}12345`, `${name}2026`];
        for (const g of guesses) if (await verifyPassword(g, String(u.pass_hash))) return true;
        return false;
      }),
    );
    batch.forEach((hit, k) => {
      const u = users[i + k];
      if (hit) weak.push({ id: Number(u.id), username: String(u.username), name: String(u.name), role: String(u.role) });
    });
  }
  return { weak, scanned: users.length, total };
}
