import { contact } from "./brand";
import { formatRp } from "@/data/products";
import type { CartItem, OrderForm } from "./cart";
import { renderInvoice, type Invoice } from "./invoiceCanvas";

type Total = { sum: number; unpriced: number };

const fmtDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

/** Struk pesanan website sebagai gambar PNG (tampilan sama dengan kuitansi) untuk dikirim lewat WhatsApp. */
export function orderImage(items: CartItem[], form: OrderForm, total: Total, ref: string): Promise<Blob> {
  const inv: Invoice = {
    status: { label: "Menunggu konfirmasi", kind: "piutang" },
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
    sums: [{ label: "Subtotal", value: formatRp(total.sum) }],
    grand: { label: "Grand Total", value: formatRp(total.sum) },
    grandNote: total.unpriced ? `+ ${total.unpriced} item harga dikonfirmasi admin` : undefined,
    showBanks: true,
    footer: { title: "Terima kasih sudah memesan!", sub: `Ongkir dikonfirmasi admin. ${contact.name}` },
  };
  return renderInvoice(inv);
}
