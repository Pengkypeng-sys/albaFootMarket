import "server-only";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (password: string, salt: Buffer, keylen: number) => Promise<Buffer>;
const derive = (password: string, salt: Buffer) => scryptAsync(password, salt, 32);

export const PASSWORD_MIN = 10;

/** Kata yang paling sering dipakai (dan nama toko); password yang hanya kata ini ditambah angka di belakang ditolak. */
const COMMON = new Set([
  "bismillah", "alhamdulillah", "assalamualaikum", "masyaallah", "subhanallah", "allahuakbar", "password", "passw0rd", "katasandi",
  "qwertyuiop", "qwerty", "abcdefghij", "asdfghjkl", "zxcvbnm", "admin", "administrator", "welcome", "indonesia", "rahasia", "sayangku",
  "albafood", "albafoodmarket", "albafootmarket", "albafroz", "albarokah", "alba", "sambosa", "sawangan", "depok", "kasir", "produksi",
  "pemilik", "owner", "toko", "tokoalba", "halastudios", "hayhoney",
]);

/**
 * Aturan password staf (server). Mengembalikan pesan kesalahan, atau null bila boleh dipakai. Sengaja tanpa syarat
 * "huruf besar + simbol": yang dicegah hanya yang gampang ditebak (kata umum, angka urut, memuat nama atau username).
 * `identity`: username dan nama akun yang tidak boleh terkandung di dalam password.
 */
export function checkPassword(password: string, ...identity: string[]): string | null {
  if (password.length < PASSWORD_MIN || password.length > 200) return `Password ${PASSWORD_MIN}–200 karakter.`;
  const flat = password.toLowerCase().replace(/[^a-z0-9]/g, "");
  const base = flat.replace(/[0-9]+$/, ""); // "bismillah123" -> "bismillah"
  const weak =
    COMMON.has(flat) ||
    COMMON.has(base) ||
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
