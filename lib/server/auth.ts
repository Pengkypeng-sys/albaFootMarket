import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { can, type Perm, type SessionUser } from "@/lib/roles";
import { getDb } from "./db";

const COOKIE = "alba_session";
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function startSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = Date.now() + TTL_MS;
  const db = await getDb();
  await db.batch(
    [
      { sql: "DELETE FROM sessions WHERE expires_at < ?", args: [Date.now()] },
      { sql: "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)", args: [sha(token), userId, expires] },
    ],
    "write",
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expires),
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.execute({ sql: "DELETE FROM sessions WHERE token_hash = ?", args: [sha(token)] });
  }
  jar.delete(COOKIE);
}

/** Pengguna dari cookie sesi, atau null bila tidak ada/kedaluwarsa. */
export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const res = await db.execute({
    sql: `SELECT u.id, u.username, u.name, u.role FROM sessions s
          JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ? AND s.expires_at > ?`,
    args: [sha(token), Date.now()],
  });
  const row = res.rows[0];
  if (!row) return null;
  return { id: Number(row.id), username: String(row.username), name: String(row.name), role: String(row.role) as SessionUser["role"] };
}

export const fail = (status: number, error: string) =>
  NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

export const ok = (data: unknown = { ok: true }) => NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });

/** False bila header Origin ada tetapi bukan situs ini (atau tidak bisa dibaca, mis. `Origin: null`). */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

/**
 * IPv6 diringkas ke awalan /64 (satu pelanggan biasanya mendapat seluruh /64): tanpa ini penyerang cukup memutar 2^64 alamat
 * untuk lolos dari batas dan blokir per-IP. IPv4 dan alamat IPv4-mapped (::ffff:a.b.c.d) dikembalikan apa adanya.
 */
export function normalizeIp(raw: string): string {
  const ip = raw.trim().replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(ip);
  if (mapped) return mapped[1];
  if (!ip.includes(":")) return ip;
  const [head, tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill("0"), ...right] : left;
  return `${groups.slice(0, 4).map((g) => (g || "0").padStart(4, "0")).join(":")}::/64`;
}

/**
 * IP pengunjung dari header yang diisi hosting. Di Vercel, `x-vercel-forwarded-for` diisi platform dan tidak bisa dipalsukan.
 * Di luar Vercel header itu TIDAK dipercaya (pengunjung bisa mengirimnya sendiri): dipakai `x-real-ip`, lalu entri terakhir
 * `x-forwarded-for` (ditambahkan proxy terdekat, bukan entri pertama yang bisa dipalsukan). Tanpa header = satu kunci bersama "lokal".
 */
export function clientIp(req: Request): string {
  const h = req.headers;
  const ip = (process.env.VERCEL ? h.get("x-vercel-forwarded-for") : null) ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").at(-1);
  return normalizeIp(ip ?? "lokal").slice(0, 64);
}

/**
 * Pagar rute: login wajib, izin sesuai peran, dan permintaan tulis harus berasal dari situs ini.
 * Mengembalikan pengguna, atau respons error yang langsung dikembalikan rute.
 */
export async function guard(req: Request, perm: Perm | "any"): Promise<SessionUser | NextResponse> {
  if (req.method !== "GET" && !sameOrigin(req)) return fail(403, "Asal permintaan tidak valid.");
  const user = await currentUser();
  if (!user) return fail(401, "Silakan login.");
  if (perm !== "any" && !can(user.role, perm)) return fail(403, "Akun ini tidak punya akses untuk aksi tersebut.");
  return user;
}

const MAX_BODY = 200_000;

/** Baca body JSON (maks 200 KB); null bila bukan JSON objek atau terlalu besar. */
export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return null;
    const body = JSON.parse(raw);
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
