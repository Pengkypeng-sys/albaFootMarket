/**
 * Nilai yang di jendela konfirmasi dianggap "kosong" dan diberi tanda: string kosong, "-", atau tulisan penanda yang dipakai
 * di ringkasan ("belum ada", "belum diatur"). Dipakai jendela konfirmasi dashboard dan ringkasan pesanan pembeli.
 */
export function isBlank(value: string | null | undefined): boolean {
  const v = (value ?? "").trim();
  return v === "" || v === "-" || v === "—" || /^belum (ada|diatur|diisi)$/i.test(v);
}
