import Link from "next/link";
import { Fridge } from "@/components/Fridge";
import { ProductBanner } from "@/components/ProductBanner";
import { FeaturedGrid } from "@/components/FeaturedGrid";
import { CategoryRail } from "@/components/CategoryRail";
import { Reveal } from "@/components/Reveal";
import { SearchBox } from "@/components/SearchBox";
import { StatusBadge } from "@/components/StatusBadge";
import { contact, waLink } from "@/lib/brand";

const rise = (i: number) => ({ "--i": i }) as React.CSSProperties;

export default function Home() {
  return (
    <>
      <section className="wrap hero">
        <div className="hero-left">
          <h1 className="rise" style={rise(0)}>
            Cari apa <span>hari ini?</span>
          </h1>
          <div className="rise hero-search-wrap" style={rise(1)}>
            <SearchBox large />
          </div>
        </div>
        <div className="hero-media rise" style={rise(1)}>
          <Fridge />
        </div>
      </section>

      <section className="wrap" aria-label="Kategori">
        <CategoryRail />
      </section>

      <section className="wrap section">
        <div className="head">
          <h2>Produk</h2>
        </div>
        <FeaturedGrid />
      </section>

      <section className="wrap home-end">
        <Reveal>
          <ProductBanner />
        </Reveal>
        <Reveal className="cta">
          <h2>Pesan via WhatsApp</h2>
          <a className="btn btn-red" href={waLink("Halo Alba Food Market, saya mau pesan.")}>
            {contact.phoneIntl}
          </a>
        </Reveal>
        <Reveal className="info" style={{ marginTop: "2rem" }}>
          <div>
            <div className="info-head">
              <h3>Jam buka</h3>
              <StatusBadge />
            </div>
            <p>{contact.hours.label}</p>
            <p className="muted">{contact.hours.closedNote}</p>
          </div>
          <div>
            <h3>Alamat</h3>
            <p>{contact.addressShort}</p>
            <p>
              <Link href="/lokasi" style={{ color: "var(--red)" }}>
                Peta &amp; rute →
              </Link>
            </p>
          </div>
          <div>
            <h3>Layanan</h3>
            <ul className="pills">
              {contact.services.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Pembayaran</h3>
            <ul className="pills">
              {contact.payments.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>
    </>
  );
}
