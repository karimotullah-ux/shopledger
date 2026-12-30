import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app/app-header";
import { AppNav } from "@/components/app/app-nav";
import {
  BusinessSettingsForm,
  ChangePasswordForm,
} from "@/components/settings/settings-forms";
import { signOut } from "@/lib/auth/actions";
import { getCurrentBusiness } from "@/lib/onboarding/business";
import {
  changePassword,
  updateBusinessSettings,
} from "@/lib/settings/actions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) {
    redirect("/login?next=/app/settings");
  }
  const business = await getCurrentBusiness();
  if (!business) {
    redirect("/app/onboarding");
  }

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-0">
      <div aria-hidden="true" className="market-awning absolute inset-x-0 top-0 h-2.5" />
      <AppHeader />
      <div className="relative mb-5">
        <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
          Your shop
        </p>
        <h1 className="font-ledger mt-1 text-[2rem] font-bold leading-none tracking-tight text-[#46305a]">
          Settings
        </h1>
      </div>

      <section className="ledger-card relative rounded-[2rem] p-6">
        <div className="relative">
          <h2 className="font-ledger text-xl font-bold text-[#46305a]">
            Shop details
          </h2>
          <div className="mt-5">
            <BusinessSettingsForm
              action={updateBusinessSettings}
              businessName={business.name}
              logoUrl={business.logoUrl}
            />
          </div>
          <dl className="mt-6 space-y-4 rounded-2xl border border-[#e2d5bd] bg-[#f7efe0] p-4 text-base">
            <div>
              <dt className="text-sm font-extrabold uppercase tracking-[0.08em] text-[#46305a]">
                Currency
              </dt>
              <dd className="mt-1 text-[#6f6076]">
                Nigerian Naira (NGN ₦)
              </dd>
            </div>
            <div>
              <dt className="text-sm font-extrabold uppercase tracking-[0.08em] text-[#46305a]">
                Account email
              </dt>
              <dd className="mt-1 break-all text-[#6f6076]">{user.email}</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="relative mt-5 rounded-[2rem] border border-[#e2d5bd] bg-[#fbf5e9]/80 p-6">
        <h2 className="font-ledger text-xl font-bold text-[#46305a]">
          Change password
        </h2>
        <p className="mt-2 text-base leading-7 text-[#6f6076]">
          Use at least 8 characters. You will stay logged in here; the new
          password applies next time you log in.
        </p>
        <div className="mt-5">
          <ChangePasswordForm action={changePassword} />
        </div>
      </section>

      <section className="relative mt-5 rounded-[2rem] border border-[#e2d5bd] bg-[#fbf5e9]/80 p-6">
        <h2 className="font-ledger text-xl font-bold text-[#46305a]">
          Log out
        </h2>
        <p className="mt-2 text-base leading-7 text-[#6f6076]">
          Your records stay safe in your account.
        </p>
        <form action={signOut} className="mt-4">
          <button
            type="submit"
            className="min-h-[3rem] w-full rounded-2xl border border-[#e3b7ae] bg-[#fff1ec] px-5 py-3 text-base font-extrabold text-[#7c2d22]"
          >
            Log out
          </button>
        </form>
      </section>

      <AppNav current="/app/settings" />
    </main>
  );
}
