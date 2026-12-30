import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app/app-header";
import { AppNav } from "@/components/app/app-nav";
import { FormNotice } from "@/components/auth/auth-shell";
import { formatNaira } from "@/lib/money";
import { getCurrentBusiness } from "@/lib/onboarding/business";
import {
  countActiveProducts,
  listSalesForReporting,
} from "@/lib/sales/queries";
import {
  formatLagosDayLabel,
  formatLagosTime,
  lagosDayKey,
  summarize,
  todayRange,
} from "@/lib/sales/reporting";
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

  const [sales, activeProducts] = await Promise.all([
    listSalesForReporting(),
    countActiveProducts(),
  ]);
  const today = summarize(sales ?? [], todayRange());
  const recent = (sales ?? []).slice(0, 5);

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
              <h1 className="font-ledger mt-1 text-[1.65rem] font-bold leading-[1.1] tracking-tight text-[#46305a]">
                {business.name}
              </h1>
            </div>
          </div>

          <div className="mt-6 rounded-3xl border border-[#e2d5bd] bg-[#fffaf0] px-5 py-5 text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
              Today&apos;s sales revenue
            </p>
            <p className="font-ledger mt-2 text-[2.6rem] font-bold leading-none text-[#46305a]">
              {formatNaira(today.revenueKobo)}
            </p>
            <p className="mt-2 text-base text-[#6f6076]">
              {today.transactions}{" "}
              {today.transactions === 1 ? "sale" : "sales"} today
            </p>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-3xl border border-[#e2d5bd] bg-[#f7efe0] px-4 py-4 text-center">
              <p className="font-ledger text-3xl font-bold text-[#46305a]">
                {activeProducts ?? 0}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#6f6076]">
                Active products
              </p>
            </div>
            <div className="rounded-3xl border border-[#e2d5bd] bg-[#f7efe0] px-4 py-4 text-center">
              <p className="font-ledger text-3xl font-bold text-[#46305a]">
                {today.transactions}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#6f6076]">
                Sales today
              </p>
            </div>
          </div>

          <Link
            href="/app/sell"
            className="primary-action mt-6 block min-h-[3.35rem] rounded-2xl px-5 py-3 text-center text-base font-extrabold text-white"
          >
            Record a sale →
          </Link>
        </div>
      </section>

      <section className="relative mt-5 rounded-[2rem] border border-[#e2d5bd] bg-[#fbf5e9]/80 p-6">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-ledger text-xl font-bold text-[#46305a]">
            Recent sales
          </h2>
          <Link
            href="/app/history"
            className="text-sm font-extrabold text-[#5a3a6e] underline decoration-[#b98235] decoration-2 underline-offset-4"
          >
            View history
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="mt-3 text-base leading-7 text-[#6f6076]">
            No sales recorded yet. Your first sale will appear here.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-[#e8dcc3]">
            {recent.map((sale) => (
              <li key={sale.id} className="flex items-baseline justify-between gap-3 py-3">
                <div>
                  <p className="text-base font-bold text-[#46305a]">
                    {sale.quantity} × {sale.productName}
                    {sale.voidedAt ? (
                      <span className="ml-2 rounded-full bg-[#f3d2c9] px-2 py-0.5 text-xs font-extrabold uppercase tracking-wide text-[#7c2d22]">
                        Void
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm text-[#7a6b80]">
                    {formatLagosDayLabel(lagosDayKey(sale.soldAt))} ·{" "}
                    {formatLagosTime(sale.soldAt)}
                  </p>
                </div>
                <p
                  className={`text-base font-extrabold ${
                    sale.voidedAt
                      ? "text-[#7a6b80] line-through"
                      : "text-[#8a5a12]"
                  }`}
                >
                  {formatNaira(sale.totalKobo)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <AppNav current="/app" />
    </main>
  );
}
