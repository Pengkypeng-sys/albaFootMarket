import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { CartProvider } from "@/lib/cart";
import { CatalogProvider } from "@/lib/catalog";
import { SalesProvider } from "@/lib/sales";
import { Shell } from "@/components/Shell";
import { contact } from "@/lib/brand";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

// Font disimpan di repo (variabel, bobot 200-800): next/font/google sesekali gagal saat build karena Google mengirim URL berkas tanpa ekstensi.
const font = localFont({
  src: "./fonts/PlusJakartaSans-latin.woff2",
  weight: "200 800",
  display: "swap",
  variable: "--font",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://albafootmarket.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: `${contact.name} | Kulit Sambosa, Roti Cane, Kurma di Sawangan Depok`,
    template: `%s | ${contact.name}`,
  },
  description:
    "Kulit sambosa, sambosa cokelat, roti cane beku, camilan, kurma, dan bumbu masak di Sawangan, Depok. Senin–Sabtu 09.00–17.00 WIB.",
  openGraph: {
    title: contact.name,
    description: "Fresh, Frozen & Healthy food. Sawangan, Depok.",
    locale: "id_ID",
    type: "website",
  },
  alternates: { canonical: "/" },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FoodEstablishment",
  name: contact.name,
  legalName: contact.company,
  telephone: contact.phoneIntl,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Perumahan Koperasi BUGN, Jl. Pasir Kaliki 4 Blok B4 No.70 & 72, Pasir Putih",
    addressLocality: "Depok",
    addressRegion: "Jawa Barat",
    postalCode: "16519",
    addressCountry: "ID",
  },
  openingHoursSpecification: {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
    opens: "09:00",
    closes: "17:00",
  },
  paymentAccepted: "Cash, Debit card, NFC mobile payment",
  sameAs: [contact.instagram, contact.website],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={font.variable}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <CatalogProvider>
          <SalesProvider>
            <CartProvider>
              <Shell>{children}</Shell>
            </CartProvider>
          </SalesProvider>
        </CatalogProvider>
      </body>
    </html>
  );
}
