"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatRp } from "@/data/products";
import { useCatalog } from "@/lib/catalog";
import { waLink } from "@/lib/brand";

interface BannerSlide {
  slug: string;
  tabLabel: string;
  title: string;
  tagline: string;
  badge: string;
  image: string;
  alt: string;
  highlights: string[];
}

const slides: BannerSlide[] = [
  {
    slug: "sambosa-daging",
    tabLabel: "Sambosa Daging",
    title: "Sambosa Daging Gurih & Renyah",
    tagline: "Kulit renyah keemasan berpadu isian daging sapi berbumbu rempah autentik. Praktis tinggal goreng beberapa menit, favorit untuk suguhan hangat keluarga.",
    badge: "🔥 Best Seller #1",
    image: "/products/sambosa-daging.jpg",
    alt: "Kemasan Sambosa Daging Alba dengan sambosa goreng renyah di atas selada",
    highlights: ["Kulit renyah tahan lama", "Isian daging sapi melimpah", "Siap saji dalam 5 menit"],
  },
  {
    slug: "kebab-daging-mozarella",
    tabLabel: "Kebab Mozarella",
    title: "Kebab Mozarella Lumer Berkeju",
    tagline: "Tortilla lembut berisi daging berbumbu dan mozarella yang lumer. Praktis dipanggang di teflon tanpa repot.",
    badge: "⭐ Rekomendasi Pelanggan",
    image: "/products/kebab-mozarella.jpg",
    alt: "Kemasan Kebab Mozarella Alba dengan kebab panggang di atas selada",
    highlights: ["Mozarella lumer di setiap gigitan", "Panggang teflon tanpa ribet", "Cocok untuk sarapan & bekal"],
  },
  {
    slug: "roti-canai-original",
    tabLabel: "Roti Canai",
    title: "Roti Canai Lembut Berlapis",
    tagline: "Tekstur berlapis khas yang garing di luar dan lembut di dalam. Sangat nikmat disajikan dengan kuah kari gurih atau taburan gula & susu kental manis.",
    badge: "✨ Gurih & Berlapis",
    image: "/products/roti-canai-original.jpg",
    alt: "Roti Chane Original Albafroz dengan roti canai berlapis keemasan",
    highlights: ["Tekstur berlapis autentik", "Aroma butter menggugah selera", "Bisa manis maupun gurih"],
  },
  {
    slug: "onde-onde",
    tabLabel: "Onde-Onde Frozen",
    title: "Onde-Onde Wijen Isi Kacang Hijau",
    tagline: "Taburan wijen wangi yang renyah dengan isian kacang hijau manis lembut yang lumer di mulut saat dinikmati hangat.",
    badge: "🌿 Camilan Tradisional",
    image: "/products/onde-onde-asli.jpg",
    alt: "Kemasan Onde-Onde Alba dengan onde-onde wijen isi kacang hijau",
    highlights: ["Kacang hijau asli tanpa pengawet", "Wijen rapat & renyah", "Goreng hangat langsung nikmat"],
  },
];

export function ProductBanner() {
  const { getProduct } = useCatalog();
  const [activeIdx, setActiveIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const current = slides[activeIdx];
  const prod = getProduct(current.slug);

  const next = useCallback(() => {
    setActiveIdx((prev) => (prev + 1) % slides.length);
  }, []);

  const prev = useCallback(() => {
    setActiveIdx((prev) => (prev > 0 ? prev - 1 : slides.length - 1));
  }, []);

  // Auto slide setiap 6 detik bila tidak di-hover atau disentuh
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(next, 6000);
    return () => clearInterval(timer);
  }, [next, paused]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setPaused(true);
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current !== null) {
      const diff = touchStartX.current - e.changedTouches[0].clientX;
      if (diff > 40) next();
      else if (diff < -40) prev();
    }
    touchStartX.current = null;
    setPaused(false);
  };

  return (
    <div
      className="pbanner"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-roledescription="carousel"
      aria-label="Banner Produk Unggulan"
    >
      <div className="pbanner-glow" aria-hidden />

      <div className="pbanner-top">
        <div className="pbanner-tabs" role="tablist" aria-label="Pilih produk unggulan">
          {slides.map((s, idx) => (
            <button
              key={s.slug}
              type="button"
              role="tab"
              aria-selected={idx === activeIdx}
              className="pbanner-tab"
              onClick={() => {
                setActiveIdx(idx);
                setPaused(true);
              }}
            >
              <span>{s.tabLabel}</span>
              {idx === activeIdx ? (
                <span key={`${activeIdx}-${paused}`} className="pbanner-tab-fill" data-paused={paused} aria-hidden />
              ) : null}
            </button>
          ))}
        </div>
        <span className="pbanner-count" aria-hidden>
          {String(activeIdx + 1).padStart(2, "0")}
          <i> / {String(slides.length).padStart(2, "0")}</i>
        </span>
      </div>

      <div className="pbanner-body" key={current.slug}>
        <div className="pbanner-info">
          <div className="pbanner-badge-row">
            <span className="pbanner-badge">{current.badge}</span>
            {prod?.pack && <span className="pbanner-pack">{prod.pack}</span>}
          </div>

          <h3 className="pbanner-title">{current.title}</h3>
          <p className="pbanner-desc">{current.tagline}</p>

          <ul className="pbanner-feats">
            {current.highlights.map((h) => (
              <li key={h}>
                <span className="pbanner-check" aria-hidden>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </span>
                <span>{h}</span>
              </li>
            ))}
          </ul>

          <div className="pbanner-foot">
            <div className="pbanner-price-wrap">
              <span className="pbanner-price-label">Harga spesial</span>
              <span className="pbanner-price">
                {prod?.price ? formatRp(prod.price) : "Tanya via WA"}
                {prod?.price && prod.pack ? <small> / {prod.pack.toLowerCase()}</small> : null}
              </span>
            </div>

            <div className="pbanner-cta-group">
              <Link href={`/produk/${current.slug}`} className="btn btn-red pbanner-btn">
                Lihat Detail
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
              <a
                href={waLink(`Halo Alba Food Market, saya mau pesan ${current.title} (${prod?.pack || "pack"}).`)}
                target="_blank"
                rel="noreferrer"
                className="btn pbanner-btn-wa"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d="M20.5 3.5A11.8 11.8 0 0 0 12 0C5.4 0 .1 5.3.1 11.9c0 2.1.6 4.2 1.6 6L0 24l6.3-1.7a12 12 0 0 0 5.7 1.5h.1c6.6 0 11.9-5.3 11.9-11.9 0-3.2-1.2-6.2-3.5-8.4zM12 21.8a9.9 9.9 0 0 1-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4a9.9 9.9 0 0 1-1.5-5.3C2.2 6.4 6.6 2 12 2c2.6 0 5.1 1 7 2.9a9.8 9.8 0 0 1 2.9 7c0 5.5-4.4 9.9-9.9 9.9zm5.4-7.4c-.3-.1-1.8-.9-2-1s-.5-.1-.7.1-.8 1-1 1.2-.4.2-.7.1a8 8 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.700 3.700 0 0 0-1.1 2.700c0 1.600 1.200 3.200 1.300 3.400s2.300 3.500 5.600 4.900c2 .8 2.800.9 3.800.8.600-.1 1.800-.7 2-1.400s.3-1.300.2-1.400-.3-.2-.6-.3z" />
                </svg>
                Pesan via WA
              </a>
            </div>
          </div>
        </div>

        <div className="pbanner-visual">
          <Link
            href={`/produk/${current.slug}`}
            className="pbanner-img-link"
            tabIndex={-1}
            aria-label={`Lihat detail ${current.title}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={prod?.image ?? current.image}
              alt={current.alt}
              className="pbanner-img"
              width={640}
              height={480}
              loading="lazy"
            />
            <span className="pbanner-shade" aria-hidden />
            <span className="pbanner-floating-tag">
              <span>Produk pilihan</span>
              <strong>{prod?.name || current.tabLabel}</strong>
            </span>
          </Link>

          <div className="pbanner-nav-arrows">
            <button
              type="button"
              className="pbanner-arrow"
              onClick={() => {
                prev();
                setPaused(true);
              }}
              aria-label="Produk sebelumnya"
            >
              ‹
            </button>
            <button
              type="button"
              className="pbanner-arrow"
              onClick={() => {
                next();
                setPaused(true);
              }}
              aria-label="Produk berikutnya"
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
