import { api } from "./api";

const MAX_SIDE = 1000;
const MAX_BYTES = 480 * 1024;

/** Perkecil foto di browser (sisi terpanjang `maxSide` px, JPEG) lalu unggah. Mengembalikan URL foto. */
export async function uploadProductPhoto(file: File, maxSide = MAX_SIDE): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  let blob: Blob | null = null;
  for (const quality of [0.84, 0.72, 0.6, 0.48]) {
    const { promise, resolve } = Promise.withResolvers<Blob | null>();
    canvas.toBlob(resolve, "image/jpeg", quality);
    blob = await promise;
    if (blob && blob.size <= MAX_BYTES) break;
  }
  if (!blob || blob.size > MAX_BYTES) throw new Error("Foto terlalu besar untuk dikompres. Coba foto lain.");

  const { url } = await api<{ url: string }>("/api/photos", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
  return url;
}
