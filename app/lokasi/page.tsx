import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { contact, waLink } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Lokasi & Jam Buka",
  description: `${contact.addressShort}. ${contact.hours.label}.`,
  alternates: { canonical: "/lokasi" },
};

const point = `${contact.maps.lat},${contact.maps.lng}`;
const embed = `https://www.google.com/maps?q=${point}&output=embed`;
const route = `https://www.google.com/maps/dir/?api=1&destination=${point}`;

export default function LokasiPage() {
  return (
    <section className="wrap section">
      <div className="loc-hero">
        <div className="loc-hero-copy">
          <span className="loc-kicker">Kunjungi toko</span>
          <h1>Lokasi &amp; Jam Buka</h1>
          <p className="loc-lead">
            Mampir ke toko kami di Sawangan, Depok untuk belanja langsung, ambil pesanan, atau tanya stok sebelum datang.
          </p>
          <div className="loc-status">
            <StatusBadge />
          </div>
          <div className="buy">
            <a className="btn btn-red" href={route} target="_blank" rel="noopener noreferrer">
              Rute
            </a>
            <a className="btn" href={contact.maps.url} target="_blank" rel="noopener noreferrer">
              Buka di Google Maps
            </a>
            <a className="btn" href={waLink("Halo Alba Food Market, saya mau tanya.")}>
              WhatsApp
            </a>
            <a className="btn" href={`tel:${contact.phoneIntl.replace(/[^+\d]/g, "")}`}>
              Telepon
            </a>
          </div>
        </div>

        <aside className="loc-hero-card">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo statis kecil */}
          <img src="/logo-mark.png" alt="" width={64} height={64} />
          <h2>{contact.name}</h2>
          <p>{contact.tagline}</p>
          <div className="loc-hero-meta">
            <div>
              <small>Jam buka</small>
              <b>{contact.hours.label}</b>
              <span>{contact.hours.closedNote}</span>
            </div>
            <div>
              <small>Telepon</small>
              <b>{contact.phoneIntl}</b>
              <span>WhatsApp tersedia</span>
            </div>
          </div>
        </aside>
      </div>

      <div className="loc-grid">
        <div className="loc-info">
          <article className="loc-card">
            <h3>Alamat</h3>
            <p>{contact.address}</p>
          </article>
          <article className="loc-card">
            <h3>Layanan</h3>
            <ul className="pills">
              {contact.services.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </article>
          <article className="loc-card">
            <h3>Pembayaran</h3>
            <ul className="pills">
              {contact.payments.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </article>
        </div>

        <div className="loc-map">
          <iframe className="map" title={`Peta ${contact.name}`} src={embed} loading="lazy" />
          <p className="loc-map-note">Titik peta sudah diarahkan ke toko. Ketuk peta untuk membuka Google Maps.</p>
        </div>
      </div>

      <div className="loc-tips">
        <article className="loc-tip">
          <h3>Pesan antar</h3>
          <p>Pesan lewat WhatsApp. Ongkir dan jadwal antar dikonfirmasi admin.</p>
          <a className="btn btn-red" href={waLink("Halo Alba Food Market, saya mau pesan antar.")}>
            Pesan via WhatsApp
          </a>
        </article>
        <article className="loc-tip">
          <h3>Ambil di toko</h3>
          <p>Pesanan yang sudah dikonfirmasi bisa diambil langsung saat jam buka.</p>
          <Link className="btn" href="/produk">
            Lihat produk
          </Link>
        </article>
        <article className="loc-tip">
          <h3>Pre-order</h3>
          <p>Untuk jumlah besar atau acara, pesan lebih awal agar stok siap.</p>
          <a className="btn" href={waLink("Halo Alba Food Market, saya mau tanya pre-order.")}>
            Tanya pre-order
          </a>
        </article>
      </div>
    </section>
  );
}
