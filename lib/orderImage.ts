import { contact } from "./brand";
import { formatRp } from "@/data/products";
import type { CartItem, OrderForm } from "./cart";
import { renderInvoice, type Invoice } from "./invoiceCanvas";
import type { OrderItem, OrderStatus } from "./orders";

type Total = { sum: number; unpriced: number };

const fmtDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export type OrderSlipSnapshot = {
  ref: string;
  at: string;
  name: string;
  phone: string;
  delivery: "antar" | "ambil";
  address: string;
  note: string;
  totalEst: number;
  /** Diskon pelanggan yang sudah dikurangkan dari `totalEst` (pesanan staf); tanpa nilai = tidak ada. */
  discount?: number;
  unpriced: number;
  items: OrderItem[];
};

function orderBadge(status: OrderStatus): Invoice["status"] {
  if (status === "baru") return { label: "Menunggu konfirmasi", kind: "piutang" };
  if (status === "batal") return { label: "Dibatalkan", kind: "batal" };
  if (status === "diproses") return { label: "Terkonfirmasi", kind: "lunas" };
  if (status === "siap") return { label: "Terkonfirmasi · Siap", kind: "lunas" };
  if (status === "dikirim") return { label: "Terkonfirmasi · Dikirim", kind: "lunas" };
  return { label: "Terkonfirmasi · Selesai", kind: "lunas" };
}

/** Struk pesanan dari data server (untuk memperbarui PNG di halaman pembelian saat status berubah jadi Terkonfirmasi/Batal). */
export function orderSlipImage(order: OrderSlipSnapshot, status: OrderStatus): Promise<Blob> {
  const confirmed = status !== "baru" && status !== "batal";
  const allUnpriced = order.totalEst === 0 && order.unpriced > 0;
  const inv: Invoice = {
    status: orderBadge(status),
    info: [
      { icon: "calendar", label: "Dipesan pada", value: `${fmtDate.format(new Date(order.at))} WIB` },
      { icon: "receipt", label: "Nomor pesanan", value: order.ref },
      { icon: "user", label: "Pemesan", value: order.name || "-", sub: order.phone || undefined },
      { icon: "store", label: "Pengambilan", value: order.delivery === "ambil" ? "Ambil di toko" : `Diantar${order.address ? `: ${order.address}` : ""}` },
      ...(order.note ? [{ icon: "note" as const, label: "Catatan", value: order.note }] : []),
    ],
    items: order.items.map((it) => ({
      qty: it.qty,
      name: it.name,
      detail: [it.pack, it.price !== undefined ? formatRp(it.price) : "harga dikonfirmasi"].filter(Boolean).join(" · "),
      amount: it.price !== undefined ? formatRp(it.price * it.qty) : "-",
    })),
    sums: allUnpriced
      ? []
      : [
          { label: "Subtotal", value: formatRp(order.totalEst + (order.discount ?? 0)) },
          ...((order.discount ?? 0) > 0 ? [{ label: "Potongan", value: `−${formatRp(order.discount ?? 0)}` }] : []),
        ],
    grand: { label: "Grand Total", value: allUnpriced ? "Dikonfirmasi admin" : formatRp(order.totalEst) },
    grandNote: order.unpriced
      ? allUnpriced
        ? `${order.unpriced} item menunggu konfirmasi harga admin`
        : `+ ${order.unpriced} item harga dikonfirmasi admin`
      : undefined,
    showBanks: status !== "selesai" && status !== "batal",
    footer: {
      title: confirmed ? "Pesanan sudah dikonfirmasi!" : "Terima kasih sudah memesan!",
      sub: confirmed ? `Terima kasih telah berbelanja di ${contact.name}` : `Ongkir dikonfirmasi admin. ${contact.name}`,
    },
  };
  return renderInvoice(inv);
}

/** Struk pesanan website sebagai gambar PNG (tampilan sama dengan kuitansi) untuk dikirim lewat WhatsApp. */
export function orderImage(items: CartItem[], form: OrderForm, total: Total, ref: string): Promise<Blob> {
  const allUnpriced = total.sum === 0 && total.unpriced > 0;
  const inv: Invoice = {
    status: orderBadge("baru"),
    info: [
      { icon: "calendar", label: "Dipesan pada", value: `${fmtDate.format(new Date())} WIB` },
      { icon: "receipt", label: "Nomor pesanan", value: ref },
      { icon: "user", label: "Pemesan", value: form.name || "-", sub: form.phone || undefined },
      { icon: "store", label: "Pengambilan", value: form.mode === "ambil" ? "Ambil di toko" : `Diantar${form.address ? `: ${form.address}` : ""}` },
      ...(form.note ? [{ icon: "note" as const, label: "Catatan", value: form.note }] : []),
    ],
    items: items.map(({ product: p, qty, subtotal }) => ({
      qty,
      name: `${p.name}${p.preorder ? " (pre-order)" : ""}`,
      detail: [p.pack, p.price ? formatRp(p.price) : "harga dikonfirmasi"].filter(Boolean).join(" · "),
      amount: subtotal === undefined ? "-" : formatRp(subtotal),
    })),
    sums: allUnpriced ? [] : [{ label: "Subtotal", value: formatRp(total.sum) }],
    grand: { label: "Grand Total", value: allUnpriced ? "Dikonfirmasi admin" : formatRp(total.sum) },
    grandNote: total.unpriced
      ? allUnpriced
        ? `${total.unpriced} item menunggu konfirmasi harga admin`
        : `+ ${total.unpriced} item harga dikonfirmasi admin`
      : undefined,
    showBanks: true,
    footer: { title: "Terima kasih sudah memesan!", sub: `Ongkir dikonfirmasi admin. ${contact.name}` },
  };
  return renderInvoice(inv);
}
