import type { Metadata } from "next";
import Link from "next/link";
import { contact, waLink } from "@/lib/brand";
import { loadAbout } from "@/lib/server/about";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { about } = await loadAbout();
  return { title: about.title, description: about.intro, alternates: { canonical: "/tentang" } };
}

export default async function TentangPage() {
  const { about } = await loadAbout();
  const paragraphs = about.story.split(/\n\s*\n/).filter(Boolean);
  return (
    <section className="wrap section">
      <div className="about">
        <div className="about-text">
          <h1>{about.title}</h1>
          {about.intro ? <p className="about-intro">{about.intro}</p> : null}
          {paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <div className="buy" style={{ marginTop: "1.4rem" }}>
            <Link className="btn btn-red" href="/produk">
              Lihat produk
            </Link>
            <a className="btn" href={waLink("Halo Alba Food Market, saya mau tanya.")}>
              WhatsApp
            </a>
            <Link className="btn" href="/lokasi">
              Lokasi
            </Link>
          </div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="about-photo" src="/products/sambosa-daging.jpg" alt="Sambosa dan produk beku Alba Food Market" width={640} height={480} />
      </div>

      {about.values.length > 0 ? (
        <ul className="about-values">
          {about.values.map((v) => (
            <li key={v.title}>
              <h3>{v.title}</h3>
              {v.text ? <p>{v.text}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="about-facts">
        <div>
          <h3>Alamat</h3>
          <p>{contact.address}</p>
        </div>
        <div>
          <h3>Jam buka</h3>
          <p>{contact.hours.label}</p>
          <p className="muted">{contact.hours.closedNote}</p>
        </div>
        <div>
          <h3>Layanan</h3>
          <ul className="pills">
            {contact.services.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
