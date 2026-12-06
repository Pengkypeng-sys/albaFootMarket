import { api } from "./api";

const MAX_SIDE = 900;
const MAX_BYTES = 200 * 1024;

/**
 * Perkecil foto di browser lalu unggah: sisi terpanjang <= `maxSide` px, JPEG <= `maxBytes`.
 * Kualitas diturunkan bertahap; bila masih terlalu besar, dimensi dikecilkan lagi, jadi foto kamera apa pun bisa dipakai.
 * Mengembalikan URL foto.
 */
export async function uploadProductPhoto(file: File, maxSide = MAX_SIDE, maxBytes = MAX_BYTES): Promise<string> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Foto tidak bisa dibaca. Pakai file JPG, PNG, atau WEBP (bukan HEIC).");
  });
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  let side = Math.min(maxSide, Math.max(bitmap.width, bitmap.height));
  let blob: Blob | null = null;

  for (let round = 0; round < 4 && (!blob || blob.size > maxBytes); round++, side = Math.round(side * 0.8)) {
    const scale = side / Math.max(bitmap.width, bitmap.height);
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    // JPEG tidak punya transparansi: PNG transparan akan hitam bila tidak diberi alas putih.
    if (ctx) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    }
    for (const quality of [0.82, 0.72, 0.62, 0.52, 0.42]) {
      const { promise, resolve } = Promise.withResolvers<Blob | null>();
      canvas.toBlob(resolve, "image/jpeg", quality);
      blob = await promise;
      if (blob && blob.size <= maxBytes) break;
    }
  }
  bitmap.close();
  if (!blob || blob.size > maxBytes) throw new Error("Foto terlalu besar untuk dikompres. Coba foto lain.");

  const { url } = await api<{ url: string }>("/api/photos", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
  return url;
}
