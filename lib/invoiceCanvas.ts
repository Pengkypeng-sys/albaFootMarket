import { banks, contact } from "./brand";
import { loadLogo } from "./logoImage";

/**
 * Menggambar kuitansi/struk sebagai PNG dengan tampilan yang sama seperti kuitansi di layar
 * (kartu krem, logo di tengah, label status, kotak total, kotak hijau LUNAS).
 * Dipakai oleh kuitansi kasir (receiptImage) dan struk pesanan website (orderImage).
 */
export type IconKind = "calendar" | "receipt" | "user" | "store" | "note";

export type Invoice = {
  status: { label: string; kind: "lunas" | "piutang" | "batal" };
  cancelReason?: string;
  info: { icon: IconKind; label: string; value: string; sub?: string }[];
  items: { qty: number; name: string; detail: string; amount: string }[];
  sums: { label: string; value: string }[];
  grand: { label: string; value: string };
  grandNote?: string;
  pay?: { owed: boolean; label: string; value: string };
  box?: { label: string; value: string }[];
  /** Tampilkan kartu rekening transfer. */
  showBanks?: boolean;
  history?: { left: string; right: string }[];
  note?: string;
  by?: string;
  footer: { title: string; sub?: string };
};

const W = 440;
const M = 19;
const SCALE = 3;
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const INK = "#1d1612";
const MUTED = "#6c6054";
const LINE = "#e5dccd";
const CARD = "#faf6ee";
const RED = "#d90700";
const GREEN = "#0b7a2f";
const STATUS = {
  lunas: { bg: "#e3f4e8", fg: GREEN },
  piutang: { bg: "#fff0d6", fg: "#8f5400" },
  batal: { bg: "#fde8e6", fg: "#b00600" },
} as const;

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

function icon(ctx: CanvasRenderingContext2D, kind: IconKind, cx: number, cy: number) {
  ctx.strokeStyle = "#8a7c6d";
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (kind === "calendar") {
    ctx.roundRect(cx - 8, cy - 7, 16, 15, 2.5);
    ctx.moveTo(cx - 8, cy - 2);
    ctx.lineTo(cx + 8, cy - 2);
    ctx.moveTo(cx - 4, cy - 9.5);
    ctx.lineTo(cx - 4, cy - 5);
    ctx.moveTo(cx + 4, cy - 9.5);
    ctx.lineTo(cx + 4, cy - 5);
  } else if (kind === "receipt") {
    ctx.roundRect(cx - 6.5, cy - 9, 13, 18, 2);
    ctx.moveTo(cx - 3, cy - 4);
    ctx.lineTo(cx + 3, cy - 4);
    ctx.moveTo(cx - 3, cy);
    ctx.lineTo(cx + 3, cy);
    ctx.moveTo(cx - 3, cy + 4);
    ctx.lineTo(cx + 1, cy + 4);
  } else if (kind === "user") {
    ctx.arc(cx, cy - 3.5, 4.2, 0, Math.PI * 2);
    ctx.moveTo(cx - 8, cy + 9);
    ctx.arc(cx, cy + 9, 8, Math.PI, 0);
  } else if (kind === "store") {
    ctx.moveTo(cx - 9, cy - 1);
    ctx.lineTo(cx - 6, cy - 8);
    ctx.lineTo(cx + 6, cy - 8);
    ctx.lineTo(cx + 9, cy - 1);
    ctx.moveTo(cx - 7.5, cy - 1);
    ctx.lineTo(cx - 7.5, cy + 8);
    ctx.lineTo(cx + 7.5, cy + 8);
    ctx.lineTo(cx + 7.5, cy - 1);
    ctx.moveTo(cx - 9, cy - 1);
    ctx.lineTo(cx + 9, cy - 1);
  } else {
    ctx.roundRect(cx - 7, cy - 8, 14, 16, 2.5);
    ctx.moveTo(cx - 3.5, cy - 3);
    ctx.lineTo(cx + 3.5, cy - 3);
    ctx.moveTo(cx - 3.5, cy + 1);
    ctx.lineTo(cx + 3.5, cy + 1);
  }
  ctx.stroke();
}

type Paint = { fill?: string; stroke?: string; radius?: number; dashTop?: string };

/** Menggambar; `dry` hanya mengukur (tinggi kotak dicatat di `sizes`). Mengembalikan tinggi total. */
function draw(ctx: CanvasRenderingContext2D, dry: boolean, inv: Invoice, logo: HTMLImageElement | null, H: number, sizes: number[]) {
  const inner = W - M * 2;
  let y = 0;
  let boxIdx = 0;

  const spacing = (px: number) => {
    (ctx as unknown as { letterSpacing?: string }).letterSpacing = `${px}px`;
  };
  const font = (f: string) => {
    ctx.font = f;
  };
  const text = (s: string, x: number, yy: number, f: string, color: string, align: CanvasTextAlign = "left", ls = 0) => {
    ctx.font = f;
    spacing(ls);
    if (!dry) {
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.fillText(s, x, yy);
    }
    spacing(0);
  };
  const dash = (x1: number, x2: number, yy: number, color: string, width = 1) => {
    if (dry) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash([3.5, 3.5]);
    ctx.beginPath();
    ctx.moveTo(x1, yy);
    ctx.lineTo(x2, yy);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const box = (x: number, w: number, paint: Paint, body: () => void) => {
    const i = boxIdx++;
    const y0 = y;
    if (!dry) {
      const h = sizes[i];
      if (paint.fill || paint.stroke) {
        ctx.beginPath();
        if (paint.radius) ctx.roundRect(x, y0, w, h, paint.radius);
        else ctx.rect(x, y0, w, h);
        if (paint.fill) {
          ctx.fillStyle = paint.fill;
          ctx.fill();
        }
        if (paint.stroke) {
          ctx.strokeStyle = paint.stroke;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
      if (paint.dashTop) dash(x, x + w, y0 + 1, paint.dashTop, 2);
    }
    body();
    if (dry) sizes[i] = y - y0;
  };

  if (!dry) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, RED);
    g.addColorStop(0.68, RED);
    g.addColorStop(0.68, GREEN);
    g.addColorStop(1, GREEN);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 7);
  }
  y = 7 + 21;

  // Kepala: logo + nama toko di tengah, lalu alamat dan WA.
  font(`700 21px ${FONT}`);
  const nameW = ctx.measureText(contact.name).width;
  const logoW = logo ? 56 + 11 : 0;
  const gx = (W - (logoW + nameW)) / 2;
  if (!dry && logo) ctx.drawImage(logo, gx, y, 56, 56);
  text(contact.name, gx + logoW, y + 35, `700 21px ${FONT}`, INK);
  y += 56 + 5;
  font(`400 12.5px ${FONT}`);
  for (const l of wrap(ctx, contact.addressShort, 330)) {
    text(l, W / 2, y + 12, `400 12.5px ${FONT}`, MUTED, "center");
    y += 18;
  }
  text(`WA ${contact.phoneIntl}`, W / 2, y + 12, `400 12.5px ${FONT}`, MUTED, "center");
  y += 18;

  // Label status.
  const st = STATUS[inv.status.kind];
  y += 13;
  font(`800 11.5px ${FONT}`);
  spacing(1.15);
  const label = inv.status.label.toUpperCase();
  const pw = ctx.measureText(label).width + 30;
  spacing(0);
  if (!dry) {
    ctx.fillStyle = st.bg;
    ctx.beginPath();
    ctx.roundRect((W - pw) / 2, y, pw, 25, 999);
    ctx.fill();
  }
  text(label, W / 2 + 0.6, y + 17, `800 11.5px ${FONT}`, st.fg, "center", 1.15);
  y += 25 + 16;
  if (inv.status.kind === "batal" && inv.cancelReason) {
    font(`400 13px ${FONT}`);
    y -= 6;
    for (const l of wrap(ctx, `Alasan: ${inv.cancelReason}`, inner)) {
      text(l, W / 2, y + 13, `400 13px ${FONT}`, "#b00600", "center");
      y += 19;
    }
    y += 8;
  }

  // Kartu info (tanggal, nomor, pelanggan, ...).
  box(M, inner, { fill: CARD, stroke: LINE, radius: 12 }, () => {
    y += 4;
    inv.info.forEach((row, i) => {
      if (i > 0) dash(M + 16, M + inner - 16, y, LINE);
      y += 10.4;
      const x = M + 16 + 22 + 13;
      const maxW = inner - 32 - 22 - 13;
      font(`700 16.3px ${FONT}`);
      const lines = wrap(ctx, row.value, maxW);
      const last = lines[lines.length - 1];
      let subOwn = false;
      let subText = "";
      if (row.sub) {
        subText = ` · ${row.sub}`;
        font(`600 16.3px ${FONT}`);
        const sw = ctx.measureText(subText).width;
        font(`700 16.3px ${FONT}`);
        if (ctx.measureText(last).width + sw > maxW) subOwn = true;
      }
      const h = 16 + lines.length * 21 + (subOwn ? 21 : 0);
      icon(dry ? ctx : ctx, row.icon, M + 16 + 11, y + h / 2);
      text(row.label, x, y + 12, `400 12.5px ${FONT}`, MUTED);
      let ly = y + 16;
      lines.forEach((l, n) => {
        text(l, x, ly + 15, `700 16.3px ${FONT}`, INK);
        if (n === lines.length - 1 && subText && !subOwn) {
          font(`700 16.3px ${FONT}`);
          text(subText, x + ctx.measureText(l).width, ly + 15, `600 16.3px ${FONT}`, MUTED);
        }
        ly += 21;
      });
      if (subOwn) text(subText.slice(3), x, ly + 15, `600 16.3px ${FONT}`, MUTED);
      y += h + 10.4;
    });
    y += 4;
  });

  // Barang.
  y += 18;
  for (const it of inv.items) {
    y += 11.2;
    font(`800 12.8px ${FONT}`);
    const qtyLabel = `${it.qty}×`;
    const bw = Math.max(35, ctx.measureText(qtyLabel).width + 14.4);
    font(`800 16.3px ${FONT}`);
    const aw = ctx.measureText(it.amount).width;
    const nx = M + bw + 12;
    const nameMax = W - M - aw - 12 - nx;
    font(`700 16.3px ${FONT}`);
    const nameLines = wrap(ctx, it.name, nameMax);
    const h = nameLines.length * 21 + (it.detail ? 18 : 0);
    if (!dry) {
      ctx.fillStyle = "#f1ece3";
      ctx.beginPath();
      ctx.roundRect(M, y + h / 2 - 11.5, bw, 23, 7);
      ctx.fill();
    }
    text(qtyLabel, M + bw / 2, y + h / 2 + 4.5, `800 12.8px ${FONT}`, INK, "center");
    nameLines.forEach((l, n) => text(l, nx, y + 15 + n * 21, `700 16.3px ${FONT}`, INK));
    if (it.detail) text(it.detail, nx, y + nameLines.length * 21 + 12, `400 12.2px ${FONT}`, MUTED);
    text(it.amount, W - M, y + h / 2 + 5.5, `800 16.3px ${FONT}`, INK, "right");
    y += h + 11.2;
    dash(M, W - M, y, LINE);
  }

  // Ringkasan dan Grand Total.
  y += 10;
  for (const s of inv.sums) {
    text(s.label, M + 2, y + 21, `400 16px ${FONT}`, INK);
    text(s.value, W - M - 2, y + 21, `400 16px ${FONT}`, INK, "right");
    y += 29;
  }
  y += 1;
  box(M, inner, { fill: CARD, stroke: LINE, radius: 10 }, () => {
    y += 11;
    text(inv.grand.label, M + 14, y + 17, `800 17px ${FONT}`, INK);
    text(inv.grand.value, W - M - 14, y + 17, `800 17px ${FONT}`, INK, "right");
    y += 24 + 11;
  });
  if (inv.grandNote) {
    text(inv.grandNote, W - M, y + 18, `400 12.2px ${FONT}`, MUTED, "right");
    y += 24;
  }

  // Kotak status bayar (hijau LUNAS / merah sisa tagihan).
  if (inv.pay) {
    const owed = inv.pay.owed;
    y += 18;
    box(M, inner, { fill: owed ? "#fdecea" : "#eaf6ee", radius: 14 }, () => {
      y += 16;
      if (!dry) {
        ctx.fillStyle = owed ? "#b00600" : GREEN;
        ctx.beginPath();
        ctx.arc(W / 2, y + 17, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        if (owed) {
          ctx.moveTo(W / 2, y + 10);
          ctx.lineTo(W / 2, y + 18);
          ctx.moveTo(W / 2, y + 23);
          ctx.lineTo(W / 2, y + 23.1);
        } else {
          ctx.moveTo(W / 2 - 5.5, y + 17.5);
          ctx.lineTo(W / 2 - 1.5, y + 21.5);
          ctx.lineTo(W / 2 + 6, y + 13);
        }
        ctx.stroke();
      }
      y += 34 + 8;
      text(inv.pay!.label, W / 2 + 0.5, y + 12, `800 12.5px ${FONT}`, owed ? "#7a2f2a" : "#3d5a45", "center", 1);
      y += 18;
      text(inv.pay!.value, W / 2, y + 28, `800 33px ${FONT}`, owed ? "#b00600" : GREEN, "center", -0.6);
      y += 38 + 16;
    });
  }

  // Kotak rincian (total dibayar, sisa, uang diterima, kembalian).
  if (inv.box?.length) {
    y += 16;
    box(M, inner, { stroke: LINE, radius: 12 }, () => {
      y += 13;
      const colW = (inner - 19) / 2;
      for (let i = 0; i < inv.box!.length; i += 2) {
        inv.box!.slice(i, i + 2).forEach((c, k) => {
          const cx = M + 9.6 + colW / 2 + k * (colW + 9.6);
          text(c.label, cx, y + 12, `400 12.5px ${FONT}`, MUTED, "center");
          text(c.value, cx, y + 35, `800 16.3px ${FONT}`, INK, "center");
        });
        y += 44 + (i + 2 < inv.box!.length ? 13 : 0);
      }
      y += 13;
    });
  }

  if (inv.showBanks) {
    y += 16;
    box(M, inner, { fill: CARD, stroke: LINE, radius: 12 }, () => {
      y += 14;
      text("PEMBAYARAN VIA TRANSFER", W / 2 + 0.5, y + 12, `800 11.5px ${FONT}`, MUTED, "center", 1);
      y += 24;
      banks.forEach((b, i) => {
        if (i > 0) dash(M + 16, M + inner - 16, y, LINE);
        y += 10;
        text(b.bank, M + 16, y + 14, `800 14px ${FONT}`, INK);
        text(b.number, W - M - 16, y + 15, `800 18px ${FONT}`, RED, "right", 0.4);
        text(`a.n. ${b.holder}`, M + 16, y + 36, `400 12.2px ${FONT}`, MUTED);
        y += 48;
      });
      y += 2;
    });
  }

  if (inv.history?.length) {
    y += 13;
    for (const h of inv.history) {
      text(h.left, M, y + 14, `400 12.8px ${FONT}`, MUTED);
      text(h.right, W - M, y + 14, `400 12.8px ${FONT}`, MUTED, "right");
      y += 21;
    }
  }
  if (inv.note) {
    y += 13;
    font(`400 13px ${FONT}`);
    for (const l of wrap(ctx, `Catatan: ${inv.note}`, inner)) {
      text(l, M, y + 14, `400 13px ${FONT}`, MUTED);
      y += 19;
    }
  }
  if (inv.by) {
    y += 18;
    font(`400 13px ${FONT}`);
    const a = ctx.measureText("Dilayani oleh ").width;
    font(`700 13px ${FONT}`);
    const b = ctx.measureText(inv.by).width;
    const sx = (W - (a + b)) / 2;
    text("Dilayani oleh ", sx, y + 14, `400 13px ${FONT}`, MUTED);
    text(inv.by, sx + a, y + 14, `700 13px ${FONT}`, INK);
    y += 20;
  }

  // Kaki.
  y += 19;
  box(0, W, { fill: CARD, dashTop: "#d9cdb9" }, () => {
    y += 16;
    font(`700 14px ${FONT}`);
    for (const l of wrap(ctx, inv.footer.title, inner)) {
      text(l, W / 2, y + 14, `700 14px ${FONT}`, INK, "center");
      y += 20;
    }
    if (inv.footer.sub) {
      y += 2.4;
      font(`400 12.2px ${FONT}`);
      for (const l of wrap(ctx, inv.footer.sub, inner)) {
        text(l, W / 2, y + 12, `400 12.2px ${FONT}`, MUTED, "center");
        y += 18;
      }
    }
    y += 18;
  });
  return y;
}

/** Gambar PNG bergaya kuitansi layar. Lebar 440 px logis, diskalakan 3x agar tajam di WhatsApp. */
export async function renderInvoice(inv: Invoice): Promise<Blob> {
  const logo = await loadLogo();
  const sizes: number[] = [];
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = 1;
  const H = Math.ceil(draw(canvas.getContext("2d")!, true, inv, logo, 0, sizes));
  canvas.height = H * SCALE; // mengubah ukuran mereset konteks, jadi ambil konteks lagi
  const ctx = canvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);
  draw(ctx, false, inv, logo, H, sizes);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob gagal"))), "image/png");
  });
}
