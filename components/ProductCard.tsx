"use client";

import Link from "next/link";
import { useState } from "react";
import { formatRp, groupTitle, thumb, variantLabel, type Product } from "@/data/products";
import { useCart } from "@/lib/cart";
import { useCatalog } from "@/lib/catalog";
import { useSales } from "@/lib/sales";
import { useReveal } from "./Reveal";
import { flyToCart } from "@/lib/fly";
import { Stepper } from "./Stepper";
import { VariantModal } from "./VariantModal";

/**
 * Kartu produk. Dengan `group` (beberapa varian satu keluarga: beda rasa atau ukuran) tampil satu kartu berjudul
 * kategori dengan tombol "Pilih Rasa"; `product` menjadi wakilnya (foto dan tautan).
 */
export function ProductCard({ product, group, index = 0 }: { product: Product; group?: Product[]; index?: number }) {
  const { lines, add, setQty } = useCart();
  const [modalOpen, setModalOpen] = useState(false);
  const ref = useReveal<HTMLElement>();
  const { variantsOf } = useCatalog();
  const { metaOf } = useSales();

  const grouped = group && group.length > 1 ? group : null;
  const variants = grouped ?? variantsOf(product);
  const hasVariants = variants.length > 1;

  // Kartu kelompok diwakili varian pertama yang masih ada stoknya.
  const rep = grouped ? (grouped.find((v) => !metaOf(v.slug).isOutOfStock) ?? grouped[0]) : product;
  const qty = lines.find((l) => l.slug === rep.slug)?.qty ?? 0;
  const { stock, sold, max, isLowStock, isOutOfStock: repOut } = metaOf(rep.slug);
  const isOutOfStock = grouped ? grouped.every((v) => metaOf(v.slug).isOutOfStock) : repOut;

  const title = grouped ? groupTitle(rep) : rep.name;
  const prices = grouped ? grouped.flatMap((v) => (v.price ? [v.price] : [])) : [];
  const soldTotal = grouped ? grouped.reduce((n, v) => n + metaOf(v.slug).sold, 0) : sold;
  const wholesale = grouped ? grouped.some((v) => v.wholesalePrice) : Boolean(rep.wholesalePrice);

  return (
    <article
      ref={ref}
      className="card"
      data-cat={rep.category}
      data-reveal
      style={{ "--d": `${(index % 4) * 70}ms` } as React.CSSProperties}
    >
      <Link className="card-photo" data-soldout={isOutOfStock} href={`/produk/${rep.slug}`} aria-label={isOutOfStock ? `${title} (stok habis)` : title}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumb(rep.image, 640)}
          alt={rep.imageAlt}
          loading={index < 4 ? "eager" : "lazy"}
          width={640}
          height={640}
        />
        {isOutOfStock ? <span className="soldout-sticker" aria-hidden="true">Stok Habis</span> : null}
        <div style={{ position: "absolute", top: 10, left: 10, display: "flex", gap: "6px", flexWrap: "wrap", zIndex: 2 }}>
          {rep.brand === "Albafroz" ? (
            <span style={{ background: "#e10600", color: "#fff", fontSize: "0.72rem", fontWeight: 700, padding: "2px 8px", borderRadius: "999px", letterSpacing: "0.02em" }}>
              Albafroz
            </span>
          ) : rep.brand === "Hey Honey" ? (
            <span style={{ background: "#cfa600", color: "#231a00", fontSize: "0.72rem", fontWeight: 700, padding: "2px 8px", borderRadius: "999px" }}>
              Hey Honey
            </span>
          ) : null}
          {rep.preorder ? <span className="tag">Pre-order</span> : null}
          {wholesale ? (
            <span style={{ background: "#006d30", color: "#fff", fontSize: "0.72rem", fontWeight: 700, padding: "2px 8px", borderRadius: "999px" }}>
              Grosir
            </span>
          ) : null}
        </div>
      </Link>
      <div className="card-body">
        <h3>
          <Link href={`/produk/${rep.slug}`}>{title}</Link>
        </h3>
        {grouped ? (
          <span className="pack">{grouped.length} pilihan</span>
        ) : rep.pack || rep.packSize ? (
          <span className="pack">{rep.pack || rep.packSize}</span>
        ) : null}
        <p>{grouped ? grouped.map((v) => variantLabel(v, grouped)).join(", ") : rep.summary}</p>
        <div className="card-price-row">
          {grouped ? (
            prices.length ? (
              <strong className="card-price">
                {prices.length > 1 && Math.min(...prices) !== Math.max(...prices) ? "Mulai " : ""}
                {formatRp(Math.min(...prices))}
              </strong>
            ) : (
              <span className="card-ask">Tanya harga</span>
            )
          ) : rep.price ? (
            <strong className="card-price">{formatRp(rep.price)}</strong>
          ) : (
            <span className="card-ask">Tanya harga</span>
          )}
        </div>
        <div className="card-meta-row">
          <span className="card-sold" title="Total produk terjual">
            🔥 {soldTotal} terjual
          </span>
          {!grouped && stock !== undefined && (
            <span
              className="card-stock"
              data-low={isLowStock}
              data-empty={isOutOfStock}
              title="Stok tersedia di toko"
            >
              {isOutOfStock ? "Habis" : isLowStock ? `Sisa ${stock}!` : `Stok: ${stock}`}
            </span>
          )}
        </div>
      </div>
      {qty > 0 && !grouped ? (
        <Stepper qty={qty} max={max} onChange={(q) => setQty(rep.slug, q)} />
      ) : (
        <button
          className="btn btn-red"
          type="button"
          disabled={isOutOfStock}
          onClick={() => {
            if (isOutOfStock) return;
            if (hasVariants) {
              setModalOpen(true);
            } else {
              add(rep.slug);
              flyToCart(ref.current?.querySelector("img") ?? null);
            }
          }}
        >
          {isOutOfStock ? "Stok Habis" : hasVariants ? "Pilih Rasa" : "Tambah"}
        </button>
      )}

      {hasVariants && (
        <VariantModal
          isOpen={modalOpen}
          initialProduct={rep}
          variants={variants}
          onClose={() => setModalOpen(false)}
          onAdd={(slug, q, targetEl) => {
            add(slug, q);
            flyToCart(targetEl || ref.current?.querySelector("img") || null);
          }}
        />
      )}
    </article>
  );
}
