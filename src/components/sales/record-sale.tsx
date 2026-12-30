"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import {
  FormNotice,
  inputClassName,
  labelClassName,
  primaryButtonClassName,
} from "@/components/auth/auth-shell";
import { formatNaira } from "@/lib/money";
import type { Product } from "@/lib/products/queries";
import {
  allowsFractionalQuantity,
  saleTotalKobo,
  validateQuantity,
  type SaleFormState,
} from "@/lib/sales/validation";

const initialState: SaleFormState = {};

function localDateTimeValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function RecordSale({
  products,
  action,
}: {
  products: Product[];
  action: (
    state: SaleFormState,
    formData: FormData,
  ) => Promise<SaleFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, initialState);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [quantityText, setQuantityText] = useState("1");
  const [soldAtLocal, setSoldAtLocal] = useState(() =>
    localDateTimeValue(new Date()),
  );
  // One key per sale attempt: retries/double-taps reuse it, so the
  // database returns the original sale instead of recording twice.
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );
  const [dismissedSuccess, setDismissedSuccess] = useState(false);

  const selected = products.find((product) => product.id === selectedId);
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return products;
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(term) ||
        product.description.toLowerCase().includes(term),
    );
  }, [products, query]);

  const quantityCheck = selected
    ? validateQuantity(selected.unit, quantityText)
    : null;
  const previewTotal =
    selected && quantityCheck && "quantity" in quantityCheck
      ? saleTotalKobo(quantityCheck.quantity, selected.sellingPriceKobo)
      : null;

  function choose(product: Product) {
    setSelectedId(product.id);
    setQuantityText("1");
    setIdempotencyKey(crypto.randomUUID());
    setDismissedSuccess(false);
  }

  function step(delta: number) {
    const current = Number(quantityText) || 0;
    const next = Math.max(0, Math.round((current + delta) * 1000) / 1000);
    setQuantityText(String(next));
  }

  function recordAnother() {
    setSelectedId(null);
    setQuantityText("1");
    setQuery("");
    setSoldAtLocal(localDateTimeValue(new Date()));
    setIdempotencyKey(crypto.randomUUID());
    setDismissedSuccess(true);
  }

  if (products.length === 0) {
    return (
      <section className="ledger-card relative rounded-[2rem] p-8 text-center">
        <div className="relative">
          <p aria-hidden="true" className="text-5xl">🧺</p>
          <h2 className="font-ledger mt-4 text-2xl font-bold text-[#46305a]">
            Nothing to sell yet
          </h2>
          <p className="mx-auto mt-2 max-w-[32ch] text-base leading-7 text-[#6f6076]">
            Add a product first, then come back here to record its sale.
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

  if (state.success && !dismissedSuccess) {
    const { success } = state;
    return (
      <section className="ledger-card relative rounded-[2rem] p-8 text-center">
        <div className="relative">
          <p aria-hidden="true" className="text-5xl">✅</p>
          <h2 className="font-ledger mt-4 text-2xl font-bold text-[#46305a]">
            Sale recorded
          </h2>
          <p className="mt-3 text-base leading-7 text-[#6f6076]">
            {success.quantity} × {success.productName} ({success.unit})
          </p>
          <p className="font-ledger mt-2 text-4xl font-bold text-[#8a5a12]">
            {formatNaira(success.totalKobo)}
          </p>
          <button
            type="button"
            onClick={recordAnother}
            className={`${primaryButtonClassName} mt-7`}
          >
            Record another sale →
          </button>
          <p className="mt-5">
            <Link
              href="/app"
              className="font-bold text-[#5a3a6e] underline decoration-[#b98235] decoration-2 underline-offset-4"
            >
              Back to your shop
            </Link>
          </p>
        </div>
      </section>
    );
  }

  const fractional = selected ? allowsFractionalQuantity(selected.unit) : false;
  const stepSize = fractional ? 0.25 : 1;

  return (
    <div>
      <label htmlFor="sellSearch" className="sr-only">
        Search products to sell
      </label>
      <input
        id="sellSearch"
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search what you sold…"
        className={inputClassName}
      />

      {visible.length === 0 ? (
        <p className="mt-8 text-center text-base leading-7 text-[#6f6076]">
          No active product matches that search.
        </p>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-3">
          {visible.map((product) => {
            const isSelected = product.id === selectedId;
            return (
              <li key={product.id}>
                <button
                  type="button"
                  onClick={() => choose(product)}
                  aria-pressed={isSelected}
                  className={`ledger-card relative block h-full w-full rounded-3xl p-3 text-left ${
                    isSelected
                      ? "outline outline-4 outline-[#b98235]"
                      : ""
                  }`}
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
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected ? (
        <form
          action={(formData) => {
            formData.set(
              "soldAt",
              soldAtLocal ? new Date(soldAtLocal).toISOString() : "",
            );
            formAction(formData);
          }}
          className="ledger-card relative mt-6 rounded-[2rem] p-6"
        >
          <div className="relative space-y-5">
            <FormNotice error={state.error} />
            <input type="hidden" name="productId" value={selected.id} />
            <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
                Selling
              </p>
              <h2 className="font-ledger mt-1 text-2xl font-bold text-[#46305a]">
                {selected.name}
              </h2>
              <p className="mt-1 text-base text-[#6f6076]">
                {formatNaira(selected.sellingPriceKobo)} per {selected.unit}
              </p>
            </div>
            <div>
              <label htmlFor="quantity" className={labelClassName}>
                Quantity ({selected.unit})
              </label>
              <div className="mt-2 flex items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => step(-stepSize)}
                  aria-label="Reduce quantity"
                  className="min-h-[3.35rem] w-14 rounded-2xl border border-[#d8c9ae] bg-[#fffaf0] text-2xl font-extrabold text-[#46305a]"
                >
                  −
                </button>
                <input
                  id="quantity"
                  name="quantity"
                  type="text"
                  inputMode="decimal"
                  required
                  value={quantityText}
                  onChange={(event) => setQuantityText(event.target.value)}
                  className={`${inputClassName} mt-0 text-center text-xl font-extrabold`}
                />
                <button
                  type="button"
                  onClick={() => step(stepSize)}
                  aria-label="Increase quantity"
                  className="min-h-[3.35rem] w-14 rounded-2xl border border-[#d8c9ae] bg-[#fffaf0] text-2xl font-extrabold text-[#46305a]"
                >
                  +
                </button>
              </div>
              {fractional ? (
                <div className="mt-3 flex gap-2">
                  {[0.25, 0.5, 0.75, 1].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setQuantityText(String(value))}
                      className="min-h-11 flex-1 rounded-full border border-[#d8c9ae] bg-[#fbf5e9]/90 px-2 py-2 text-sm font-extrabold text-[#46305a]"
                    >
                      {value} {selected.unit}
                    </button>
                  ))}
                </div>
              ) : null}
              {quantityCheck && "error" in quantityCheck ? (
                <p className="mt-2 text-sm font-semibold leading-6 text-[#7c2d22]">
                  {quantityCheck.error}
                </p>
              ) : null}
            </div>
            <div>
              <label htmlFor="soldAt" className={labelClassName}>
                Date and time of sale
              </label>
              <input
                id="soldAt"
                type="datetime-local"
                value={soldAtLocal}
                max={localDateTimeValue(new Date())}
                onChange={(event) => setSoldAtLocal(event.target.value)}
                className={inputClassName}
              />
              <p className="mt-2 text-sm leading-6 text-[#7a6b80]">
                Defaults to now. You can backdate a sale you forgot to
                record, but not record one in the future.
              </p>
            </div>
            <div className="rounded-2xl border border-[#e2d5bd] bg-[#fffaf0] px-5 py-4 text-center">
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
                Total
              </p>
              <p className="font-ledger mt-1 text-4xl font-bold text-[#46305a]">
                {previewTotal !== null ? formatNaira(previewTotal) : "—"}
              </p>
            </div>
            <button
              type="submit"
              disabled={pending || previewTotal === null}
              className={primaryButtonClassName}
            >
              {pending ? "Saving sale…" : "Save sale →"}
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-6 text-center text-base leading-7 text-[#6f6076]">
          Tap the product you sold to enter its quantity.
        </p>
      )}
    </div>
  );
}
