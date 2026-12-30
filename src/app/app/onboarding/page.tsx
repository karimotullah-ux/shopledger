import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app/app-header";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { getCurrentBusiness } from "@/lib/onboarding/business";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Set up your shop" };

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email_confirmed_at) {
    redirect("/login?next=/app/onboarding");
  }

  // Returning owners skip onboarding entirely.
  const business = await getCurrentBusiness();
  if (business) {
    redirect("/app");
  }

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden px-5 pb-8 pt-0">
      <div aria-hidden="true" className="market-awning absolute inset-x-0 top-0 h-2.5" />
      <AppHeader />
      <section className="ledger-card rise-in-delayed relative rounded-[2rem] p-6 sm:p-8">
        <div className="relative">
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#8a5a12]">
            One last step
          </p>
          <h1 className="font-ledger mt-3 text-[2.15rem] font-bold leading-[1.05] tracking-tight text-[#46305a]">
            Set up your shop
          </h1>
          <p className="mt-3 text-base leading-7 text-[#6f6076]">
            Give your shop its name. Your products and daily sales will live
            under it, private to you.
          </p>
          <div aria-hidden="true" className="ledger-rule mt-6 h-px w-full" />
          <div className="mt-6">
            <OnboardingForm />
          </div>
        </div>
      </section>
      <p className="relative mt-5 text-center text-sm leading-6 text-[#7a6b80]">
        Only you can see your business data.
      </p>
    </main>
  );
}
