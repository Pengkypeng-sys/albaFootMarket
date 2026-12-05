import { contact } from "./brand";
import { formatRp } from "@/data/products";
import type { CartItem, OrderForm } from "./cart";

const W = 760;
const PAD = 40;
const SCALE = 2;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const RED = "#d90700";
const INK = "#1a1a1a";
const MUTED = "#6b6b6b";

type Total = { sum: number; unpriced: number };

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

/** Menggambar struk; `dry` hanya mengukur tinggi tanpa menggambar. Mengembalikan tinggi total. */
function draw(ctx: CanvasRenderingContext2D, dry: boolean, items: CartItem[], form: OrderForm, total: Total, ref: string, H: number) {
  const text = (s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = "left") => {
    if (dry) return;
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(s, x, y);
  };
  const rule = (y: number) => {
    if (dry) return;
    ctx.fillStyle = "#e6e0d8";
    ctx.fillRect(PAD, y, W - PAD * 2, 1);
  };

  if (!dry) {
    ctx.fillStyle = "#fffaf5";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = RED;
    ctx.fillRect(0, 0, W, 110);
  }
  text(contact.name, PAD, 56, `700 32px ${FONT}`, "#fff");
  text("Pesanan dari website", PAD, 88, `400 18px ${FONT}`, "rgba(255,255,255,0.85)");
  text(`No. ${ref}`, W - PAD, 56, `700 24px ${FONT}`, "#fff", "right");
  text(new Date().toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }), W - PAD, 88, `400 16px ${FONT}`, "rgba(255,255,255,0.85)", "right");

  let y = 160;
  const nameW = W - PAD * 2 - 200;
  for (const [i, { product: p, qty, subtotal }] of items.entries()) {
    ctx.font = `600 22px ${FONT}`;
    const title = wrap(ctx, `${i + 1}. ${p.name}${p.preorder ? " (pre-order)" : ""}`, nameW);
    text(subtotal === undefined ? "-" : formatRp(subtotal), W - PAD, y, `700 22px ${FONT}`, INK, "right");
    for (const l of title) {
      text(l, PAD, y, `600 22px ${FONT}`, INK);
      y += 28;
    }
    text(`${qty} x ${p.price ? formatRp(p.price) : "harga dikonfirmasi"}${p.pack ? `  ·  ${p.pack}` : ""}`, PAD, y - 4, `400 18px ${FONT}`, MUTED);
    y += 22;
    rule(y);
    y += 34;
  }

  text("Total", PAD, y + 8, `600 24px ${FONT}`, INK);
  text(formatRp(total.sum), W - PAD, y + 8, `800 32px ${FONT}`, RED, "right");
  y += 44;
  if (total.unpriced) {
    text(`+ ${total.unpriced} item harga dikonfirmasi admin`, W - PAD, y, `400 16px ${FONT}`, MUTED, "right");
    y += 24;
  }
  y += 16;
  rule(y);
  y += 38;

  const field = (label: string, value: string) => {
    text(label, PAD, y, `600 16px ${FONT}`, MUTED);
    ctx.font = `500 20px ${FONT}`;
    for (const l of wrap(ctx, value || "-", W - PAD * 2 - 150)) {
      text(l, PAD + 150, y, `500 20px ${FONT}`, INK);
      y += 28;
    }
    y += 6;
  };
  field("Nama", form.name);
  field("HP", form.phone);
  field("Ambil/antar", form.mode === "ambil" ? "Ambil di toko" : "Antar");
  if (form.mode === "antar") field("Alamat", form.address);
  field("Catatan", form.note);

  y += 12;
  text("Ongkir dikonfirmasi admin. Terima kasih sudah memesan!", W / 2, y, `400 16px ${FONT}`, MUTED, "center");
  return y + 34;
}

/** Struk pesanan sebagai gambar PNG untuk dikirim lewat WhatsApp. */
export function orderImage(items: CartItem[], form: OrderForm, total: Total, ref: string): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = 1;
  const H = draw(canvas.getContext("2d")!, true, items, form, total, ref, 0);
  canvas.height = H * SCALE; // mengubah ukuran mereset konteks, jadi ambil konteks lagi
  const ctx = canvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);
  draw(ctx, false, items, form, total, ref, H);
  const { promise, resolve, reject } = Promise.withResolvers<Blob>();
  canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob gagal"))), "image/png");
  return promise;
}
