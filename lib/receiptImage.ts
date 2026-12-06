import { contact } from "./brand";
import { formatRp } from "@/data/products";
import { changeOf, owed, type Sale } from "./sales";

const W = 760;
const PAD = 40;
const SCALE = 2;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const RED = "#d90700";
const INK = "#1d1612";
const MUTED = "#6c6054";
const GREEN = "#0b7a2f";

const fmtDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const waktu = (iso: string) => `${fmtDate.format(new Date(iso))} WIB`;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxW) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}

/** Menggambar kuitansi; `dry` hanya mengukur tinggi tanpa menggambar. Mengembalikan tinggi total. */
function draw(ctx: CanvasRenderingContext2D, dry: boolean, sale: Sale, H: number) {
  const text = (s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left") => {
    if (dry) return;
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(s, x, y);
  };
  const rule = (y: number) => {
    if (dry) return;
    ctx.fillStyle = "#e6ddd0";
    ctx.fillRect(PAD, y, W - PAD * 2, 1);
  };

  const left = owed(sale);
  const change = changeOf(sale);
  const cancelled = sale.status === "batal";
  const status = cancelled
    ? { label: "DIBATALKAN", bg: "#fde8e6", fg: "#b00600" }
    : left > 0
      ? { label: "BELUM LUNAS", bg: "#fff0d6", fg: "#8f5400" }
      : { label: "LUNAS", bg: "#e3f4e8", fg: GREEN };

  if (!dry) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = RED;
    ctx.fillRect(0, 0, W, 120);
    ctx.fillStyle = GREEN;
    ctx.fillRect(W * 0.68, 0, W * 0.32, 7);
  }
  text(contact.name, PAD, 54, `700 32px ${FONT}`, "#fff");
  text("Kuitansi", PAD, 88, `400 18px ${FONT}`, "rgba(255,255,255,0.85)");
  text(sale.id, W - PAD, 54, `700 24px ${FONT}`, "#fff", "right");
  text(waktu(sale.at), W - PAD, 88, `400 16px ${FONT}`, "rgba(255,255,255,0.85)", "right");

  let y = 162;
  if (!dry) {
    ctx.font = `800 15px ${FONT}`;
    const tw = ctx.measureText(status.label).width;
    ctx.fillStyle = status.bg;
    ctx.beginPath();
    ctx.roundRect(PAD, y - 20, tw + 36, 30, 999);
    ctx.fill();
    text(status.label, PAD + 18, y, `800 15px ${FONT}`, status.fg);
  }
  y += 40;
  if (cancelled && sale.cancelReason) {
    text(`Alasan: ${sale.cancelReason}`, PAD, y, `500 16px ${FONT}`, "#b00600");
    y += 28;
  }

  const field = (label: string, value: string) => {
    if (!value) return;
    text(label, PAD, y, `600 15px ${FONT}`, MUTED);
    ctx.font = `500 18px ${FONT}`;
    for (const l of wrap(ctx, value, W - PAD * 2 - 140)) {
      text(l, PAD + 140, y, `500 18px ${FONT}`, INK);
      y += 26;
    }
    y += 6;
  };
  field("Pelanggan", [sale.buyer, sale.phone].filter(Boolean).join(" · "));
  field(
    "Pengambilan",
    sale.delivery === "antar" ? `Diantar${sale.address ? `: ${sale.address}` : ""}` : sale.delivery === "ambil" ? "Ambil di toko" : "",
  );

  y += 6;
  rule(y);
  y += 30;

  for (const [i, item] of sale.items.entries()) {
    ctx.font = `600 20px ${FONT}`;
    const title = wrap(ctx, `${i + 1}. ${item.name}${item.pack ? ` (${item.pack})` : ""}`, W - PAD * 2 - 170);
    text(formatRp(item.qty * item.price), W - PAD, y, `700 20px ${FONT}`, INK, "right");
    for (const l of title) {
      text(l, PAD, y, `600 20px ${FONT}`, INK);
      y += 26;
    }
    text(`${item.qty} × ${formatRp(item.price)}`, PAD, y - 4, `400 16px ${FONT}`, MUTED);
    y += 24;
  }

  y += 8;
  rule(y);
  y += 30;
  const sum = (label: string, value: string, strong = false) => {
    text(label, PAD, y, `${strong ? "700" : "500"} ${strong ? 24 : 18}px ${FONT}`, strong ? INK : MUTED);
    text(value, W - PAD, y, `${strong ? "800" : "600"} ${strong ? 30 : 18}px ${FONT}`, strong ? RED : INK, "right");
    y += strong ? 42 : 28;
  };
  if (sale.discount > 0) {
    sum("Subtotal", formatRp(sale.total + sale.discount));
    sum("Potongan", `−${formatRp(sale.discount)}`);
  }
  sum("Total", formatRp(sale.total), true);
  sum("Dibayar", formatRp(sale.paid));
  sum("Sisa tagihan", formatRp(left));
  if (sale.received > 0) {
    sum("Uang diterima", formatRp(sale.received));
    sum("Kembalian", formatRp(change));
  }

  if (sale.payments.length > 1) {
    y += 6;
    rule(y);
    y += 28;
    text("Riwayat pembayaran", PAD, y, `700 16px ${FONT}`, INK);
    y += 26;
    for (const p of sale.payments) {
      text(`${p.method}${p.note ? ` · ${p.note}` : ""}`, PAD, y, `500 15px ${FONT}`, MUTED);
      text(formatRp(p.amount), W - PAD, y, `600 15px ${FONT}`, INK, "right");
      y += 24;
    }
  }

  if (sale.note) {
    y += 8;
    ctx.font = `500 16px ${FONT}`;
    for (const l of wrap(ctx, `Catatan: ${sale.note}`, W - PAD * 2)) {
      text(l, PAD, y, `500 16px ${FONT}`, MUTED);
      y += 24;
    }
  }
  if (sale.by) {
    y += 10;
    text(`Dilayani oleh ${sale.by}`, PAD, y, `500 16px ${FONT}`, MUTED);
    y += 26;
  }

  y += 18;
  rule(y);
  y += 30;
  text("Terima kasih sudah berbelanja!", W / 2, y, `700 18px ${FONT}`, INK, "center");
  y += 26;
  text(`${contact.name} · ${contact.company} © ${new Date().getFullYear()}`, W / 2, y, `400 14px ${FONT}`, MUTED, "center");
  return y + 34;
}

/** Kuitansi transaksi sebagai gambar PNG untuk diunduh atau dikirim ke WhatsApp. */
export function saleImage(sale: Sale): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = 1;
  const H = draw(canvas.getContext("2d")!, true, sale, 0);
  canvas.height = H * SCALE; // mengubah ukuran mereset konteks, jadi ambil konteks lagi
  const ctx = canvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);
  draw(ctx, false, sale, H);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob gagal"))), "image/png");
  });
}
