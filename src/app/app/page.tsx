import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app/app-header";
import { FormNotice } from "@/components/auth/auth-shell";
import { getCurrentBusiness } from "@/lib/onboarding/business";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your shop" };

export default async function AppPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) {
    redirect("/login?next=/app");
  }

  // First login lands on onboarding once; returning owners come here.
  const business = await getCurrentBusiness();
  if (!business) {
    redirect("/app/onboarding");
  }

  const { message } = await searchParams;
  const notice =
    message === "shop-created"
      ? "Your shop is set up. Welcome to ShopLedger."
      : message === "logo-not-saved"
        ? "Your shop is set up, but the logo could not be saved. You can add it later in Settings."
        : undefined;

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-0">
      <div aria-hidden="true" className="market-awning absolute inset-x-0 top-0 h-2.5" />
      <AppHeader />
      <section className="ledger-card rise-in-delayed relative rounded-[2rem] p-6 sm:p-8">
        <div className="relative">
          {notice ? (
            <div className="mb-6">
              <FormNotice message={notice} />
            </div>
          ) : null}
          <div className="flex items-center gap-4">
            {business.logoUrl ? (
              // Signed URL from private storage; plain img keeps this light.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={business.logoUrl}
                alt={`${business.name} logo`}
                className="size-16 shrink-0 rounded-2xl border border-[#e2d5bd] object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className="brand-seal grid size-16 shrink-0 place-items-center rounded-2xl text-2xl font-bold text-[#f3dfae] ring-1 ring-[#b98235]/70"
              >
                <span className="font-ledger">
                  {business.name.trim().charAt(0).toUpperCase() || "₦"}
                </span>
              </span>
            )}
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
                Your shop
              </p>
              <h1 className="font-ledger mt-1 text-[1.9rem] font-bold leading-[1.05] tracking-tight text-[#46305a]">
                {business.name}
              </h1>
            </div>
          </div>
          <p className="mt-4 text-base leading-7 text-[#6f6076]">
            Your shop is ready. Add what you sell in your catalogue, then
            record each daily sale against it.
          </p>
          <Link
            href="/app/sell"
            className="primary-action mt-6 block min-h-[3.35rem] rounded-2xl px-5 py-3 text-center text-base font-extrabold text-white"
          >
            Record a sale →
          </Link>
          <Link
            href="/app/products"
            className="mt-3 block min-h-[3.35rem] rounded-2xl border border-[#d8c9ae] bg-[#fffaf0]/90 px-5 py-3 text-center text-base font-extrabold text-[#46305a]"
          >
            View products
          </Link>
          <div aria-hidden="true" className="ledger-rule mt-6 h-px w-full" />
          <dl className="mt-6 rounded-2xl border border-[#e2d5bd] bg-[#f7efe0] p-4 text-base">
            <dt className="text-sm font-extrabold uppercase tracking-[0.08em] text-[#46305a]">
              Account email
            </dt>
            <dd className="mt-1 break-all text-[#6f6076]">{user.email}</dd>
          </dl>
        </div>
      </section>
    </main>
  );
}
