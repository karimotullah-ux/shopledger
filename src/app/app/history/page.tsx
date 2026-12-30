import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app/app-header";
import { AppNav } from "@/components/app/app-nav";
import { FormNotice, inputClassName } from "@/components/auth/auth-shell";
import { formatNaira } from "@/lib/money";
import { voidSale } from "@/lib/sales/actions";
import {
  listSalesForReporting,
  listSalesHistory,
} from "@/lib/sales/queries";
import {
  formatLagosDayLabel,
  formatLagosTime,
  groupByLagosDay,
  monthRange,
  perDayBreakdown,
  summarize,
  todayRange,
  weekRange,
} from "@/lib/sales/reporting";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sales history" };

const MESSAGES: Record<string, { error?: string; message?: string }> = {
  "sale-voided": {
    message: "Sale voided. It no longer counts in any total, and stays visible below as VOID.",
  },
  "already-voided": { error: "That sale was already voided." },
  "void-reason-required": {
    error: "Give a short reason for voiding, so the record stays clear.",
  },
  "void-failed": { error: "That sale could not be voided. Please try again." },
};

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) {
    redirect("/login?next=/app/history");
  }

  const [reporting, history] = await Promise.all([
    listSalesForReporting(),
    listSalesHistory(),
  ]);
  if (reporting === null || history === null) {
    redirect("/app/onboarding");
  }

  const now = new Date();
  const summaries = [
    { label: "Today", summary: summarize(reporting, todayRange(now)) },
    { label: "This week", summary: summarize(reporting, weekRange(now)) },
    { label: "This month", summary: summarize(reporting, monthRange(now)) },
  ];
  const breakdown = perDayBreakdown(reporting, 7, now).reverse();
  const groups = groupByLagosDay(history);

  const { message } = await searchParams;
  const notice = message ? MESSAGES[message] : undefined;

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-0">
      <div aria-hidden="true" className="market-awning absolute inset-x-0 top-0 h-2.5" />
      <AppHeader />
      <div className="relative mb-5">
        <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
          Daily sales
        </p>
        <h1 className="font-ledger mt-1 text-[2rem] font-bold leading-none tracking-tight text-[#46305a]">
          History &amp; summaries
        </h1>
      </div>

      {notice ? (
        <div className="relative mb-5">
          <FormNotice error={notice.error} message={notice.message} />
        </div>
      ) : null}

      <section className="ledger-card relative rounded-[2rem] p-6">
        <div className="relative">
          <h2 className="font-ledger text-xl font-bold text-[#46305a]">
            Sales revenue
          </h2>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {summaries.map(({ label, summary }) => (
              <div
                key={label}
                className="rounded-2xl border border-[#e2d5bd] bg-[#fffaf0] px-2 py-4 text-center"
              >
                <p className="text-xs font-extrabold uppercase tracking-wide text-[#8a5a12]">
                  {label}
                </p>
                <p className="font-ledger mt-1 text-lg font-bold leading-tight text-[#46305a]">
                  {formatNaira(summary.revenueKobo)}
                </p>
                <p className="mt-1 text-xs font-semibold text-[#7a6b80]">
                  {summary.transactions}{" "}
                  {summary.transactions === 1 ? "sale" : "sales"}
                </p>
              </div>
            ))}
          </div>
          <h3 className="mt-6 text-sm font-extrabold uppercase tracking-[0.14em] text-[#46305a]">
            Last 7 days
          </h3>
          <ul className="mt-2 divide-y divide-[#e8dcc3]">
            {breakdown.map(({ dayKey, summary }) => (
              <li
                key={dayKey}
                className="flex items-baseline justify-between gap-3 py-2.5"
              >
                <span className="text-base font-semibold text-[#46305a]">
                  {formatLagosDayLabel(dayKey, now)}
                </span>
                <span className="text-sm text-[#7a6b80]">
                  {summary.transactions}{" "}
                  {summary.transactions === 1 ? "sale" : "sales"}
                </span>
                <span className="text-base font-extrabold text-[#8a5a12]">
                  {formatNaira(summary.revenueKobo)}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-6 text-[#7a6b80]">
            Week runs Monday to Sunday, Africa/Lagos time. Voided sales
            never count in these figures.
          </p>
        </div>
      </section>

      <section className="relative mt-5">
        <h2 className="font-ledger text-xl font-bold text-[#46305a]">
          All sales
        </h2>
        {groups.length === 0 ? (
          <p className="mt-3 rounded-[2rem] border border-[#e2d5bd] bg-[#fbf5e9]/80 p-6 text-base leading-7 text-[#6f6076]">
            No sales recorded yet. Record your first sale from the Sell
            screen and it will appear here.
          </p>
        ) : (
          groups.map((group) => (
            <div
              key={group.dayKey}
              className="mt-4 rounded-[2rem] border border-[#e2d5bd] bg-[#fbf5e9]/80 p-6"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="font-ledger text-lg font-bold text-[#46305a]">
                  {formatLagosDayLabel(group.dayKey, now)}
                </h3>
                <p className="text-base font-extrabold text-[#8a5a12]">
                  {formatNaira(group.summary.revenueKobo)}
                </p>
              </div>
              <ul className="mt-2 divide-y divide-[#e8dcc3]">
                {group.sales.map((sale) => (
                  <li key={sale.id} className="py-3">
                    <div className="flex items-baseline justify-between gap-3">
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
                          {formatNaira(sale.unitPriceKobo)} / {sale.unit} ·{" "}
                          {formatLagosTime(sale.soldAt)}
                        </p>
                        {sale.voidedAt && sale.voidReason ? (
                          <p className="mt-1 text-sm font-semibold text-[#7c2d22]">
                            Reason: {sale.voidReason}
                          </p>
                        ) : null}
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
                    </div>
                    {!sale.voidedAt ? (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-sm font-extrabold text-[#7c2d22]">
                          Void this sale
                        </summary>
                        <form
                          action={voidSale.bind(null, sale.id)}
                          className="mt-3 space-y-3"
                        >
                          <label
                            htmlFor={`reason-${sale.id}`}
                            className="block text-sm font-semibold text-[#6f6076]"
                          >
                            Why is this sale being voided? It will stay
                            visible as VOID and stop counting in totals.
                          </label>
                          <input
                            id={`reason-${sale.id}`}
                            name="reason"
                            type="text"
                            required
                            maxLength={280}
                            placeholder="e.g. Recorded twice by mistake"
                            className={inputClassName}
                          />
                          <button
                            type="submit"
                            className="min-h-[3rem] w-full rounded-2xl border border-[#e3b7ae] bg-[#fff1ec] px-5 py-3 text-base font-extrabold text-[#7c2d22]"
                          >
                            Confirm void
                          </button>
                        </form>
                      </details>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      <AppNav current="/app/history" />
    </main>
  );
}
