import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-8">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="grid size-11 place-items-center rounded-2xl bg-emerald-700 text-lg font-bold text-white shadow-sm"
          >
            ₦
          </span>
          <span className="text-xl font-bold tracking-tight text-zinc-950">
            ShopLedger
          </span>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="min-h-11 rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm font-bold text-zinc-800 shadow-sm transition hover:bg-zinc-50 focus:outline-none focus:ring-4 focus:ring-emerald-100"
          >
            Log out
          </button>
        </form>
      </header>

      <section className="mt-10 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-emerald-800">
          You are signed in
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-zinc-950">
          Welcome, {displayName}
        </h1>
        <p className="mt-3 text-base leading-7 text-zinc-600">
          Your account is verified and ready. Business setup is the next screen:
          you will add your shop name there before creating products and
          recording sales.
        </p>
        <dl className="mt-6 rounded-2xl bg-zinc-50 p-4 text-base">
          <dt className="font-semibold text-zinc-900">Account email</dt>
          <dd className="mt-1 break-all text-zinc-600">{user.email}</dd>
        </dl>
      </section>
    </main>
  );
}
