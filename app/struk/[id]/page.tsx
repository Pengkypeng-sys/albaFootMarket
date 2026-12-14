import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SlipView, type LiveSlipState } from "@/components/SlipView";
import { contact } from "@/lib/brand";
import type { OrderSlipSnapshot } from "@/lib/orderImage";
import type { OrderStatus } from "@/lib/orders";
import { getDb } from "@/lib/server/db";
import { loadOrders } from "@/lib/server/orders";

export const dynamic = "force-dynamic";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://albafootmarket.vercel.app";

type SlipPageData = {
  id: string;
  kind: "order" | "sale";
  title: string;
  description: string;
  filename: string;
  width: number;
  height: number;
  initial: LiveSlipState;
  orderData?: OrderSlipSnapshot;
};

async function loadSlip(id: string): Promise<SlipPageData | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  const db = await getDb();
  const row = (
    await db.execute({
      sql: "SELECT id, kind, ref_id, title, description, filename, width, height, expires_at FROM slips WHERE id = ?",
      args: [id],
    })
  ).rows[0];
  if (!row || Number(row.expires_at) <= Date.now()) return null;

  const kind = String(row.kind) === "sale" ? "sale" : "order";
  const refId = String(row.ref_id);
  let title = String(row.title);
  let initial: LiveSlipState;
  let orderData: OrderSlipSnapshot | undefined;

  if (kind === "order") {
    const order = (await loadOrders(db, "ref = ?", [refId]))[0];
    const status: OrderStatus = order?.status ?? "baru";
    initial = {
      kind: "order",
      status,
      pickupDate: order?.pickupDate ?? "",
      deposit: order?.deposit ?? 0,
    };
    if (status === "batal") title = `${title} · Dibatalkan`;
    else if (status !== "baru") title = `${title} · Terkonfirmasi`;
    else title = `${title} · Menunggu konfirmasi`;

    if (order) {
      orderData = {
        ref: order.ref ?? refId,
        at: order.at,
        name: order.name,
        phone: order.phone,
        delivery: order.delivery,
        address: order.address,
        note: order.note,
        totalEst: order.totalEst,
        discount: order.discount,
        unpriced: order.unpriced,
        items: order.items,
      };
    }
  } else {
    const sale = (await db.execute({ sql: "SELECT status, total FROM sales WHERE id = ?", args: [refId] })).rows[0];
    const paidRow = (await db.execute({ sql: "SELECT COALESCE(SUM(amount), 0) AS paid FROM sale_payments WHERE sale_id = ?", args: [refId] })).rows[0];
    const total = Number(sale?.total ?? 0);
    const paid = Number(paidRow?.paid ?? 0);
    const cancelled = String(sale?.status ?? "ok") === "batal";
    const owed = cancelled ? 0 : Math.max(0, total - paid);
    initial = {
      kind: "sale",
      status: cancelled ? "batal" : owed > 0 ? "piutang" : "lunas",
      owed,
    };
  }

  return {
    id: String(row.id),
    kind,
    title,
    description: String(row.description),
    filename: String(row.filename),
    width: Number(row.width),
    height: Number(row.height),
    initial,
    orderData,
  };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const slip = await loadSlip(id);
  if (!slip) {
    return {
      title: "Struk tidak ditemukan",
      robots: { index: false, follow: false },
    };
  }
  const imageUrl = `${siteUrl}/api/slips/${slip.id}`;
  const pageUrl = `${siteUrl}/struk/${slip.id}`;
  return {
    title: slip.title,
    description: slip.description,
    robots: { index: false, follow: false },
    openGraph: {
      title: slip.title,
      description: slip.description,
      url: pageUrl,
      siteName: contact.name,
      locale: "id_ID",
      type: "website",
      images: [
        {
          url: imageUrl,
          secureUrl: imageUrl,
          width: slip.width,
          height: slip.height,
          type: "image/png",
          alt: slip.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: slip.title,
      description: slip.description,
      images: [imageUrl],
    },
  };
}

export default async function SlipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slip = await loadSlip(id);
  if (!slip) notFound();

  return (
    <SlipView
      id={slip.id}
      title={slip.title}
      filename={slip.filename}
      width={slip.width}
      height={slip.height}
      initial={slip.initial}
      orderData={slip.orderData}
    />
  );
}
