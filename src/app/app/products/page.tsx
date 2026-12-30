import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app/app-header";
import { AppNav } from "@/components/app/app-nav";
import { FormNotice } from "@/components/auth/auth-shell";
import { ProductList } from "@/components/products/product-list";
import { listProducts } from "@/lib/products/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Products" };

const MESSAGES: Record<string, string> = {
  "product-added": "Product added to your catalogue.",
  "product-updated": "Product updated.",
  "product-deactivated": "Product made inactive. It will not appear when recording sales.",
  "product-reactivated": "Product is active again.",
  "product-deleted": "Product deleted.",
  "product-archived":
    "Product archived. Because it has sales, its history is kept safe and it no longer appears in your catalogue.",
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) {
    redirect("/login?next=/app/products");
  }

  const products = await listProducts();
  if (products === null) {
    redirect("/app/onboarding");
  }

  const { message } = await searchParams;
  const notice = message ? MESSAGES[message] : undefined;

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-0">
      <div aria-hidden="true" className="market-awning absolute inset-x-0 top-0 h-2.5" />
      <AppHeader />
      <div className="relative mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
            Catalogue
          </p>
          <h1 className="font-ledger mt-1 text-[2rem] font-bold leading-none tracking-tight text-[#46305a]">
            Products
          </h1>
        </div>
        <Link
          href="/app/products/new"
          className="primary-action min-h-11 rounded-full px-4 py-2.5 text-sm font-extrabold text-white"
        >
          + Add product
        </Link>
      </div>
      {notice ? (
        <div className="relative mb-5">
          <FormNotice message={notice} />
        </div>
      ) : null}
      <div className="relative">
        <ProductList products={products} />
      </div>
      <p className="relative mt-6 text-center">
        <Link
          href="/app"
          className="font-bold text-[#5a3a6e] underline decoration-[#b98235] decoration-2 underline-offset-4"
        >
          ← Back to your shop
        </Link>
      </p>
      <AppNav current="/app/products" />
    </main>
  );
}
