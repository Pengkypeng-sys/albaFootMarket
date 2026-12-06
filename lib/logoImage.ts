let cached: Promise<HTMLImageElement | null> | null = null;

/** Logo toko untuk digambar ke kanvas. Gagal dimuat = null (gambar tetap dibuat tanpa logo). */
export function loadLogo(): Promise<HTMLImageElement | null> {
  cached ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = "/logo-mark.png";
  });
  return cached;
}

/** Nama untuk nama file: huruf kecil, tanpa spasi/simbol, maksimal 30 huruf. */
export function fileSlug(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/, "");
}
