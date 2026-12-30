import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app/app-header";
import { AppNav } from "@/components/app/app-nav";
import { RecordSale } from "@/components/sales/record-sale";
import { listProducts } from "@/lib/products/queries";
import { recordSale } from "@/lib/sales/actions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Record a sale" };

export default async function SellPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) {
    redirect("/login?next=/app/sell");
  }

  const products = await listProducts();
  if (products === null) {
    redirect("/app/onboarding");
  }
  const activeProducts = products.filter((product) => product.isActive);

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-0">
      <div aria-hidden="true" className="market-awning absolute inset-x-0 top-0 h-2.5" />
      <AppHeader />
      <div className="relative mb-5">
        <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
          Daily sales
        </p>
        <h1 className="font-ledger mt-1 text-[2rem] font-bold leading-none tracking-tight text-[#46305a]">
          Record a sale
        </h1>
      </div>
      <div className="relative">
        <RecordSale products={activeProducts} action={recordSale} />
      </div>
      <p className="relative mt-6 text-center">
        <Link
          href="/app"
          className="font-bold text-[#5a3a6e] underline decoration-[#b98235] decoration-2 underline-offset-4"
        >
          ← Back to your shop
        </Link>
      </p>
      <AppNav current="/app/sell" />
    </main>
  );
}
