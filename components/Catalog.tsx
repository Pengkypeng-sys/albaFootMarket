"use client";

import { useMemo, useState } from "react";
import { categories, groupVariants, searchProducts, type CategoryId } from "@/data/products";
import { useCatalog } from "@/lib/catalog";
import { waLink } from "@/lib/brand";
import { ProductCard } from "./ProductCard";

export function Catalog({
  query = "",
  initialCategory = "semua",
}: {
  query?: string;
  initialCategory?: CategoryId | "semua";
}) {
  const { products: currentProducts } = useCatalog();
  const [category, setCategory] = useState<CategoryId | "semua">(initialCategory);

  const list = useMemo(
    () => searchProducts(query, currentProducts).filter((p) => category === "semua" || p.category === category),
    [query, category, currentProducts],
  );
  // Produk yang hanya beda rasa/ukuran digabung jadi satu kartu "Pilih Rasa".
  const cards = useMemo(() => groupVariants(list), [list]);

  return (
    <div>
      <div className="chips-bar">
        <div className="chips" role="group" aria-label="Kategori">
          {categories.map((c) => (
            <button
              key={c.id}
              className="chip"
              type="button"
              data-on={category === c.id}
              aria-pressed={category === c.id}
              onClick={() => setCategory(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
      <p className="muted" style={{ margin: "1.2rem 0" }} aria-live="polite">
        {query ? `${cards.length} hasil untuk “${query}”` : `${cards.length} produk`}
        {category !== "semua" ? (
          <>
            {" · "}
            <button type="button" className="link-btn" onClick={() => setCategory("semua")}>
              Reset
            </button>
          </>
        ) : null}
      </p>
      {cards.length === 0 ? (
        <p className="empty">
          Tidak ketemu.{" "}
          <a href={waLink(`Halo Alba Food Market, apakah ada ${query || "produk ini"}?`)}>Tanya via WhatsApp</a>
        </p>
      ) : (
        <div className="grid">
          {cards.map((c, i) => (
            <ProductCard key={c.product.slug} product={c.product} group={c.group} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
