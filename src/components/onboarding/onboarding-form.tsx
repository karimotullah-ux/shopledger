"use client";

import { useActionState } from "react";
import { createBusiness } from "@/lib/onboarding/actions";
import type { OnboardingFormState } from "@/lib/onboarding/validation";
import {
  FormNotice,
  inputClassName,
  labelClassName,
  primaryButtonClassName,
} from "@/components/auth/auth-shell";

const initialState: OnboardingFormState = {};

export function OnboardingForm() {
  const [state, action, pending] = useActionState(
    createBusiness,
    initialState,
  );

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormNotice error={state.error} message={state.message} />
      <div>
        <label htmlFor="businessName" className={labelClassName}>
          Shop name
        </label>
        <input
          id="businessName"
          name="businessName"
          type="text"
          autoComplete="organization"
          required
          maxLength={120}
          defaultValue={state.businessName}
          placeholder="e.g. Amina Provisions Store"
          className={inputClassName}
        />
        <p className="mt-2 text-sm leading-6 text-[#7a6b80]">
          This is the name your records will carry. You can change it later.
        </p>
      </div>
      <div>
        <label htmlFor="logo" className={labelClassName}>
          Shop logo <span className="normal-case tracking-normal">(optional)</span>
        </label>
        <input
          id="logo"
          name="logo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="mt-2 min-h-[3.35rem] w-full rounded-2xl border border-dashed border-[#cbb98f] bg-[#fffaf0] px-4 py-3 text-base text-[#33283a] outline-none transition file:mr-3 file:rounded-full file:border-0 file:bg-[#5a3a6e] file:px-4 file:py-2 file:text-sm file:font-bold file:text-white focus:border-[#5a3a6e] focus:ring-4 focus:ring-[#e8dcc3]"
        />
        <p className="mt-2 text-sm leading-6 text-[#7a6b80]">
          JPG, PNG, or WebP, under 5 MB. No logo? Skip it — you can add one
          later.
        </p>
      </div>
      <button type="submit" disabled={pending} className={primaryButtonClassName}>
        {pending ? (
          "Setting up your shop…"
        ) : (
          <>
            Create my shop <span aria-hidden="true">→</span>
          </>
        )}
      </button>
    </form>
  );
}
