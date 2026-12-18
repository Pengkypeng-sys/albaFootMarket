import "server-only";

/** Batas harga satuan manual (Rp); menangkap salah ketik angka berlebih. */
export const MAX_MANUAL_PRICE = 100_000_000;

/**
 * Baca harga satuan manual dari satu baris barang: `undefined` bila tidak dikirim, `null` bila tidak valid.
 * Harga manual hanya diterima dari akun berizin grosir, dan hanya bila berbeda dari harga katalog (pemanggil yang memeriksa).
 */
export function readManualPrice(v: unknown): number | undefined | null {
  if (v === undefined || v === null) return undefined;
  return typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= MAX_MANUAL_PRICE ? v : null;
}
