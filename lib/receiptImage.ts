import { contact } from "./brand";
import { formatRp } from "@/data/products";
import { renderInvoice, type Invoice } from "./invoiceCanvas";
import { changeOf, formatDue, goodsOf, owed, type Sale } from "./sales";

const fmtDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const waktu = (iso: string) => `${fmtDate.format(new Date(iso))} WIB`;

/** Kuitansi transaksi sebagai gambar PNG (tampilan sama dengan kuitansi di layar) untuk diunduh atau dikirim ke WhatsApp. */
export function saleImage(sale: Sale): Promise<Blob> {
  const left = owed(sale);
  const cancelled = sale.status === "batal";
  const delivery = sale.delivery === "antar" ? `Diantar${sale.address ? `: ${sale.address}` : ""}` : sale.delivery === "ambil" ? "Ambil di toko" : "";
  const inv: Invoice = {
    status: cancelled ? { label: "Dibatalkan", kind: "batal" } : left > 0 ? { label: "Belum lunas", kind: "piutang" } : { label: "Lunas", kind: "lunas" },
    cancelReason: sale.cancelReason || undefined,
    info: [
      { icon: "calendar", label: "Dibeli pada", value: waktu(sale.at) },
      { icon: "receipt", label: "Nomor kuitansi", value: sale.id },
      ...(sale.buyer || sale.phone
        ? [{ icon: "user" as const, label: "Pelanggan", value: sale.buyer || sale.phone, sub: sale.buyer && sale.phone ? sale.phone : undefined }]
        : []),
      ...(delivery ? [{ icon: "store" as const, label: "Pengambilan", value: delivery }] : []),
      ...(!cancelled && left > 0 && sale.dueDate ? [{ icon: "calendar" as const, label: "Jatuh tempo", value: formatDue(sale.dueDate) }] : []),
    ],
    items: sale.items.map((i) => ({
      qty: i.qty,
      name: i.name,
      detail: [i.pack, formatRp(i.price)].filter(Boolean).join(" · "),
      amount: formatRp(i.qty * i.price),
    })),
    sums: [
      { label: sale.shipping > 0 ? "Subtotal barang" : "Subtotal", value: formatRp(goodsOf(sale) + sale.discount) },
      ...(sale.discount > 0 ? [{ label: "Potongan", value: `−${formatRp(sale.discount)}` }] : []),
      ...(sale.shipping > 0 ? [{ label: "Ongkir", value: `+${formatRp(sale.shipping)}` }] : []),
    ],
    grand: { label: "Grand Total", value: formatRp(sale.total) },
    pay: cancelled ? undefined : left > 0 ? { owed: true, label: "Sisa tagihan", value: formatRp(left) } : { owed: false, label: `Lunas · ${sale.pay}`, value: formatRp(sale.total) },
    box: [
      { label: "Total dibayar", value: formatRp(sale.paid) },
      { label: "Sisa tagihan", value: formatRp(left) },
      ...(sale.received > 0
        ? [
            { label: "Uang diterima", value: formatRp(sale.received) },
            { label: "Kembalian", value: formatRp(changeOf(sale)) },
          ]
        : []),
    ],
    showBanks: !cancelled && left > 0,
    history: sale.payments.length > 1 ? sale.payments.map((p) => ({ left: `${p.method}${p.note ? ` · ${p.note}` : ""}`, right: formatRp(p.amount) })) : undefined,
    note: sale.note || undefined,
    by: sale.by || undefined,
    footer: { title: "Terima kasih sudah berbelanja!", sub: `${contact.name} · ${contact.company} © ${new Date().getFullYear()}` },
  };
  return renderInvoice(inv);
}
