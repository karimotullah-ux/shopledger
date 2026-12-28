import Link from "next/link";
import type { ReactNode } from "react";

export function BrandMark() {
  return (
    <span
      aria-hidden="true"
      className="brand-seal relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-[1.1rem] text-xl font-bold text-[#f3dfae] ring-1 ring-[#b98235]/70"
    >
      <span className="font-ledger translate-y-[-1px]">₦</span>
      <span className="absolute inset-x-2 bottom-2 h-px bg-[#e7c878]/80" />
      <span className="absolute inset-x-3 bottom-[13px] h-px bg-white/25" />
    </span>
  );
}

export function AuthShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-0 sm:justify-center sm:py-10">
      <div aria-hidden="true" className="market-awning absolute inset-x-0 top-0 h-2.5" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 top-24 size-64 rounded-full border border-[#b98235]/25"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 top-36 size-40 rounded-full border border-[#5a3a6e]/15"
      />

      <header className="rise-in relative mb-7 mt-7 flex items-center justify-between gap-4 sm:mt-0">
        <Link href="/login" className="flex items-center gap-3">
          <BrandMark />
          <span>
            <span className="font-ledger block text-[1.65rem] font-bold leading-none tracking-tight text-[#46305a]">
              ShopLedger
            </span>
            <span className="mt-1 block text-sm font-medium text-[#6f6076]">
              Your shop, beautifully recorded
            </span>
          </span>
        </Link>
        <span className="hidden rounded-full border border-[#d8c9ae] bg-[#fbf5e9]/80 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#8a5a12] min-[390px]:block">
          For small shops
        </span>
      </header>

      <section className="ledger-card rise-in-delayed relative rounded-[2rem] p-6 sm:p-8">
        <div className="relative">
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
            Daily records · Naira-ready
          </p>
          <h1 className="font-ledger mt-3 text-[2.15rem] font-bold leading-[1.05] tracking-tight text-[#46305a]">
            {title}
          </h1>
          <p className="mt-3 max-w-[32ch] text-base leading-7 text-[#6f6076]">
            {description}
          </p>
          <div aria-hidden="true" className="ledger-rule mt-6 h-px w-full" />
          <div className="mt-6">{children}</div>
        </div>
      </section>

      <div className="relative mt-6 grid grid-cols-3 gap-2 text-center text-[0.78rem] font-semibold leading-5 text-[#6f6076]">
        <span className="rounded-2xl border border-[#e2d5bd] bg-[#fbf5e9]/70 px-2 py-3">
          Private records
        </span>
        <span className="rounded-2xl border border-[#e2d5bd] bg-[#fbf5e9]/70 px-2 py-3">
          Made for mobile
        </span>
        <span className="rounded-2xl border border-[#e2d5bd] bg-[#fbf5e9]/70 px-2 py-3">
          Simple daily sales
        </span>
      </div>

      <p className="relative mt-5 text-center text-sm leading-6 text-[#7a6b80]">
        Only you can see your business data.
      </p>
    </main>
  );
}

export function FormNotice({
  error,
  message,
}: {
  error?: string;
  message?: string;
}) {
  if (error) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-[#e3b7ae] bg-[#fff1ec] px-4 py-3 text-base leading-6 text-[#7c2d22] shadow-sm"
      >
        {error}
      </div>
    );
  }
  if (message) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-[#d9c7a5] bg-[#fff8e6] px-4 py-3 text-base leading-6 text-[#5c4310] shadow-sm"
      >
        {message}
      </div>
    );
  }
  return null;
}

export const labelClassName =
  "block text-sm font-extrabold uppercase tracking-[0.08em] text-[#46305a]";
export const inputClassName =
  "mt-2 min-h-[3.35rem] w-full rounded-2xl border border-[#d8c9ae] bg-[#fffaf0] px-4 py-3 text-base text-[#33283a] shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] outline-none transition placeholder:text-[#9a8a9f] focus:border-[#5a3a6e] focus:bg-[#fffdf8] focus:ring-4 focus:ring-[#e8dcc3]";
export const primaryButtonClassName =
  "primary-action min-h-[3.35rem] w-full rounded-2xl px-5 py-3 text-base font-extrabold tracking-wide text-white transition duration-200 hover:-translate-y-0.5 hover:brightness-110 focus:outline-none focus:ring-4 focus:ring-[#e8dcc3] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0";
export const textLinkClassName =
  "font-bold text-[#5a3a6e] underline decoration-[#b98235] decoration-2 underline-offset-4 transition hover:text-[#46305a]";
