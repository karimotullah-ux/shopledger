import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app/app-header";
import { ProductForm } from "@/components/products/product-form";
import { getCurrentBusiness } from "@/lib/onboarding/business";
import { createProduct } from "@/lib/products/actions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Add product" };

export default async function NewProductPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) {
    redirect("/login?next=/app/products/new");
  }
  const business = await getCurrentBusiness();
  if (!business) {
    redirect("/app/onboarding");
  }

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-0">
      <div aria-hidden="true" className="market-awning absolute inset-x-0 top-0 h-2.5" />
      <AppHeader />
      <section className="ledger-card rise-in-delayed relative rounded-[2rem] p-6 sm:p-8">
        <div className="relative">
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
            Catalogue
          </p>
          <h1 className="font-ledger mt-3 text-[2.15rem] font-bold leading-[1.05] tracking-tight text-[#46305a]">
            Add a product
          </h1>
          <p className="mt-3 text-base leading-7 text-[#6f6076]">
            Name it, price it, and say how it is sold. You can change any of
            this later.
          </p>
          <div aria-hidden="true" className="ledger-rule mt-6 h-px w-full" />
          <div className="mt-6">
            <ProductForm
              action={createProduct}
              submitLabel="Save product"
              pendingLabel="Saving product…"
            />
          </div>
        </div>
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
