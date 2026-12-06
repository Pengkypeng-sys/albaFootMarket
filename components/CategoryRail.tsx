"use client";

import Link from "next/link";
import { categories, thumb } from "@/data/products";
import { useCatalog } from "@/lib/catalog";
import { Rail } from "./Rail";
import { Reveal } from "./Reveal";

/** Kategori di beranda: foto diambil dari produk pertama tiap kategori di katalog bersama, jadi ikut hasil sunting dashboard. */
export function CategoryRail() {
  const { products } = useCatalog();
  const tiles = categories.flatMap((c) => {
    const first = c.id === "semua" ? undefined : products.find((p) => p.category === c.id);
    return first ? [{ ...c, image: first.image }] : [];
  });

  return (
    <Rail label="Kategori produk">
      {tiles.map((t, i) => (
        <Reveal key={t.id} delay={i * 50}>
          <Link className="tile" data-cat={t.id} href={`/produk?kategori=${t.id}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumb(t.image, 280)} alt="" loading="lazy" width={140} height={140} />
            <span>{t.label}</span>
          </Link>
        </Reveal>
      ))}
    </Rail>
  );
}
