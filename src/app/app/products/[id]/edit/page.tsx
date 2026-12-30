import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app/app-header";
import { ProductForm } from "@/components/products/product-form";
import {
  deleteProduct,
  setProductActive,
  updateProduct,
} from "@/lib/products/actions";
import { getProduct } from "@/lib/products/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) {
    redirect("/login?next=/app/products");
  }

  const { id } = await params;
  const product = await getProduct(id);
  if (!product) {
    redirect("/app/products");
  }

  const updateAction = updateProduct.bind(null, product.id);
  const toggleAction = setProductActive.bind(
    null,
    product.id,
    !product.isActive,
  );
  const deleteAction = deleteProduct.bind(null, product.id);
  const priceDefault = (product.sellingPriceKobo / 100)
    .toFixed(2)
    .replace(/\.00$/, "");

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-0">
      <div aria-hidden="true" className="market-awning absolute inset-x-0 top-0 h-2.5" />
      <AppHeader />
      <section className="ledger-card rise-in-delayed relative rounded-[2rem] p-6 sm:p-8">
        <div className="relative">
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
            Catalogue {product.isActive ? "" : "· Inactive"}
          </p>
          <h1 className="font-ledger mt-3 text-[2.15rem] font-bold leading-[1.05] tracking-tight text-[#46305a]">
            Edit product
          </h1>
          <div aria-hidden="true" className="ledger-rule mt-6 h-px w-full" />
          <div className="mt-6">
            <ProductForm
              action={updateAction}
              submitLabel="Save changes"
              pendingLabel="Saving changes…"
              defaults={{
                name: product.name,
                description: product.description,
                price: priceDefault,
                unit: product.unit,
              }}
              currentImageUrl={product.imageUrl}
            />
          </div>
        </div>
      </section>

      <section className="relative mt-5 rounded-[2rem] border border-[#e2d5bd] bg-[#fbf5e9]/80 p-6">
        <h2 className="font-ledger text-xl font-bold text-[#46305a]">
          {product.isActive ? "Stop selling this?" : "Sell this again?"}
        </h2>
        <p className="mt-2 text-base leading-7 text-[#6f6076]">
          {product.isActive
            ? "Making it inactive hides it when recording sales. Its history stays safe, and you can reactivate it anytime."
            : "Reactivating puts it back in your catalogue for recording sales."}
        </p>
        <form action={toggleAction} className="mt-4">
          <button
            type="submit"
            className="min-h-[3rem] w-full rounded-2xl border border-[#d8c9ae] bg-[#fffaf0] px-5 py-3 text-base font-extrabold text-[#46305a] transition hover:bg-white focus:outline-none focus:ring-4 focus:ring-[#e8dcc3]"
          >
            {product.isActive ? "Make inactive" : "Reactivate product"}
          </button>
        </form>

        <h2 className="font-ledger mt-8 text-xl font-bold text-[#7c2d22]">
          Delete this product?
        </h2>
        <p className="mt-2 text-base leading-7 text-[#6f6076]">
          If this product has sales, it will be archived instead — removed
          from your catalogue while its sales history stays untouched.
        </p>
        <form action={deleteAction} className="mt-4">
          <button
            type="submit"
            className="min-h-[3rem] w-full rounded-2xl border border-[#e3b7ae] bg-[#fff1ec] px-5 py-3 text-base font-extrabold text-[#7c2d22] transition hover:bg-[#ffe7df] focus:outline-none focus:ring-4 focus:ring-[#f3d2c9]"
          >
            Delete product
          </button>
        </form>
      </section>

      <p className="relative mt-6 text-center">
        <Link
          href="/app/products"
          className="font-bold text-[#5a3a6e] underline decoration-[#b98235] decoration-2 underline-offset-4"
        >
          ← Back to products
        </Link>
      </p>
    </main>
  );
}
