import Link from "next/link";
import type { ReactNode } from "react";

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
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8 sm:justify-center">
      <Link href="/login" className="mb-8 flex items-center gap-3 self-start">
        <span
          aria-hidden="true"
          className="grid size-11 place-items-center rounded-2xl bg-emerald-700 text-lg font-bold text-white shadow-sm"
        >
          ₦
        </span>
        <span>
          <span className="block text-xl font-bold tracking-tight text-zinc-950">
            ShopLedger
          </span>
          <span className="block text-sm text-zinc-600">
            Simple records for your shop
          </span>
        </span>
      </Link>

      <section className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">{title}</h1>
        <p className="mt-2 text-base leading-6 text-zinc-600">{description}</p>
        <div className="mt-6">{children}</div>
      </section>

      <p className="mt-6 text-center text-sm leading-6 text-zinc-500">
        Your shop records stay private. Only you can see your business data.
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
        className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-base leading-6 text-red-800"
      >
        {error}
      </div>
    );
  }
  if (message) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base leading-6 text-emerald-900"
      >
        {message}
      </div>
    );
  }
  return null;
}

export const labelClassName = "block text-base font-semibold text-zinc-900";
export const inputClassName =
  "mt-2 min-h-12 w-full rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-base text-zinc-950 outline-none transition placeholder:text-zinc-400 focus:border-emerald-700 focus:ring-4 focus:ring-emerald-100";
export const primaryButtonClassName =
  "min-h-12 w-full rounded-2xl bg-emerald-700 px-5 py-3 text-base font-bold text-white shadow-sm transition hover:bg-emerald-800 focus:outline-none focus:ring-4 focus:ring-emerald-200 disabled:cursor-not-allowed disabled:opacity-60";
export const textLinkClassName =
  "font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-4 hover:text-emerald-950";
