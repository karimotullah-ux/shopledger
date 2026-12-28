import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/auth/auth-shell";
import { signOut } from "@/lib/auth/actions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your shop" };

export default async function AppPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email_confirmed_at) {
    redirect("/login?next=/app");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  const displayName = profile?.full_name?.trim() || user.email || "Shop owner";

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-0">
      <div aria-hidden="true" className="market-awning absolute inset-x-0 top-0 h-2.5" />
      <header className="rise-in relative mb-8 mt-7 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BrandMark />
          <span>
            <span className="font-ledger block text-[1.65rem] font-bold leading-none tracking-tight text-[#46305a]">
              ShopLedger
            </span>
            <span className="mt-1 block text-sm font-medium text-[#6f6076]">
              Your shop, beautifully recorded
            </span>
          </span>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="min-h-11 rounded-full border border-[#d8c9ae] bg-[#fbf5e9]/90 px-4 py-2 text-sm font-extrabold text-[#46305a] shadow-sm transition hover:bg-[#fffaf0] focus:outline-none focus:ring-4 focus:ring-[#e8dcc3]"
          >
            Log out
          </button>
        </form>
      </header>

      <section className="ledger-card rise-in-delayed relative rounded-[2rem] p-6 sm:p-8">
        <div className="relative">
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
            You are signed in
          </p>
          <h1 className="font-ledger mt-3 text-[2.15rem] font-bold leading-[1.05] tracking-tight text-[#46305a]">
            Welcome, {displayName}
          </h1>
          <p className="mt-3 text-base leading-7 text-[#6f6076]">
            Your account is verified and ready. Business setup is the next
            screen: you will add your shop name there before creating products
            and recording sales.
          </p>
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
