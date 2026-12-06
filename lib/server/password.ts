import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;
const derive = (password: string, salt: Buffer) => scryptAsync(password, salt, 32);

export const PASSWORD_MIN = 10;

/** Kata yang paling sering dipakai (dan nama toko); password yang hanya kata ini ditambah angka di belakang ditolak. */
const COMMON: Readonly<Record<string, true>> = Object.fromEntries(
  [
    "bismillah", "alhamdulillah", "assalamualaikum", "masyaallah", "subhanallah", "allahuakbar", "password", "passw0rd",
    "katasandi", "qwertyuiop", "qwerty", "abcdefghij", "asdfghjkl", "zxcvbnm", "admin", "administrator",
    "welcome", "indonesia", "rahasia", "sayangku", "albafood", "albafoodmarket", "albafootmarket", "albafroz",
    "albarokah", "alba", "sambosa", "sawangan", "depok", "kasir", "produksi", "pemilik",
    "owner", "toko", "tokoalba", "halastudios", "hayhoney",
  ].map((w) => [w, true] as const),
);
const isCommon = (w: string) => Object.hasOwn(COMMON, w);

/**
 * Aturan password staf (server). Mengembalikan pesan kesalahan, atau null bila boleh dipakai. Sengaja tanpa syarat
 * "huruf besar + simbol": yang dicegah hanya yang gampang ditebak (kata umum, angka urut, memuat nama atau username).
 * `identity`: username dan nama akun yang tidak boleh terkandung di dalam password.
 */
export function checkPassword(password: string, ...identity: string[]): string | null {
  if (password.length < PASSWORD_MIN || password.length > 200) return `Password ${PASSWORD_MIN}–200 karakter.`;
  const lower = password.toLowerCase();
  const flat = lower.replace(/[^a-z0-9]/g, "");
  // Password tanpa huruf/angka Latin (aksara lain, emoji): tidak ada yang bisa dibandingkan dengan daftar kata, terima (panjang sudah dicek).
  if (flat.length < 4) return null;

  // "p@ssw0rd" -> "password", "b1smillah" -> "bismillah"
  const leet = (t: string) => t.replace(/[@4]/g, "a").replace(/0/g, "o").replace(/[1!|]/g, "i").replace(/3/g, "e").replace(/[$5]/g, "s").replace(/[^a-z0-9]/g, "");
  const trimmed = lower.replace(/[0-9!@#$%^&*._\-\s]+$/, ""); // buang angka/simbol di belakang
  const forms = [flat, flat.replace(/[0-9]+$/, ""), flat.replace(/^[0-9]+/, ""), leet(lower), leet(trimmed)];
  const repeated = /^(.{3,}?)\1+$/.exec(flat)?.[1]; // "bismillahbismillah"
  const weak =
    forms.some(isCommon) ||
    (repeated !== undefined && isCommon(repeated)) ||
    /^(.)\1+$/.test(flat) || // "aaaaaaaaaa"
    "01234567890123456789".includes(flat) ||
    "98765432109876543210".includes(flat) ||
    identity.some((s) => {
      const k = s.toLowerCase().replace(/[^a-z0-9]/g, "");
      return k.length >= 3 && flat.includes(k);
    });
  return weak ? "Password terlalu mudah ditebak. Hindari kata umum (mis. bismillah), angka urut, serta nama atau username akun." : null;
}

/** Format tersimpan: `salt:hash` (hex). */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${(await derive(password, salt)).toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await derive(password, Buffer.from(saltHex, "hex"));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
