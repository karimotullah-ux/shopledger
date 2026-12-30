"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatNaira } from "@/lib/money";
import type { Product } from "@/lib/products/queries";
import { inputClassName } from "@/components/auth/auth-shell";

type Filter = "all" | "active" | "inactive";

export function ProductList({ products }: { products: Product[] }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products.filter((product) => {
      if (filter === "active" && !product.isActive) return false;
      if (filter === "inactive" && product.isActive) return false;
      if (!term) return true;
      return (
        product.name.toLowerCase().includes(term) ||
        product.description.toLowerCase().includes(term)
      );
    });
  }, [products, query, filter]);

  if (products.length === 0) {
    return (
      <section className="ledger-card relative rounded-[2rem] p-8 text-center">
        <div className="relative">
          <p aria-hidden="true" className="text-5xl">🧺</p>
          <h2 className="font-ledger mt-4 text-2xl font-bold text-[#46305a]">
            No products yet
          </h2>
          <p className="mx-auto mt-2 max-w-[30ch] text-base leading-7 text-[#6f6076]">
            Add what you sell — rice, oil, soap, anything — with its price.
          </p>
          <Link
            href="/app/products/new"
            className="primary-action mt-6 inline-block min-h-[3.35rem] rounded-2xl px-6 py-3 text-base font-extrabold text-white"
          >
            Add your first product →
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div>
      <label htmlFor="productSearch" className="sr-only">
        Search products
      </label>
      <input
        id="productSearch"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search products…"
        className={inputClassName}
      />
      <div className="mt-4 flex gap-2" role="group" aria-label="Filter products">
        {(
          [
            ["all", "All"],
            ["active", "Active"],
            ["inactive", "Inactive"],
          ] as [Filter, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={
              filter === value
                ? "min-h-11 rounded-full bg-[#5a3a6e] px-4 py-2 text-sm font-extrabold text-white"
                : "min-h-11 rounded-full border border-[#d8c9ae] bg-[#fbf5e9]/90 px-4 py-2 text-sm font-extrabold text-[#46305a]"
            }
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-8 text-center text-base leading-7 text-[#6f6076]">
          No product matches. Try a different search or filter.
        </p>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-3">
          {visible.map((product) => (
            <li key={product.id}>
              <Link
                href={`/app/products/${product.id}/edit`}
                className="ledger-card relative block h-full rounded-3xl p-3"
              >
                <span className="relative block">
                  {product.imageUrl ? (
                    // Signed URL from private storage.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.imageUrl}
                      alt=""
                      loading="lazy"
                      className="aspect-square w-full rounded-2xl border border-[#e2d5bd] object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="brand-seal grid aspect-square w-full place-items-center rounded-2xl text-4xl font-bold text-[#f3dfae]"
                    >
                      <span className="font-ledger">
                        {product.name.trim().charAt(0).toUpperCase() || "₦"}
                      </span>
                    </span>
                  )}
                  <span className="mt-3 block text-base font-bold leading-6 text-[#46305a]">
                    {product.name}
                  </span>
                  <span className="mt-1 block text-base font-extrabold text-[#8a5a12]">
                    {formatNaira(product.sellingPriceKobo)}
                    <span className="text-sm font-semibold text-[#7a6b80]">
                      {" "}
                      / {product.unit}
                    </span>
                  </span>
                  {!product.isActive ? (
                    <span className="mt-2 inline-block rounded-full bg-[#efe6d2] px-2.5 py-1 text-xs font-extrabold uppercase tracking-wide text-[#7a6b80]">
                      Inactive
                    </span>
                  ) : null}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
