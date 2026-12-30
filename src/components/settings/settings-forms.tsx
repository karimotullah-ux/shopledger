"use client";

import { useActionState, useState } from "react";
import {
  FormNotice,
  inputClassName,
  labelClassName,
  primaryButtonClassName,
} from "@/components/auth/auth-shell";
import type {
  PasswordFormState,
  SettingsFormState,
} from "@/lib/settings/validation";

export function BusinessSettingsForm({
  action,
  businessName,
  logoUrl,
}: {
  action: (
    state: SettingsFormState,
    formData: FormData,
  ) => Promise<SettingsFormState>;
  businessName: string;
  logoUrl: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [preview, setPreview] = useState<string | null>(null);
  const shownLogo = preview ?? logoUrl;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <FormNotice error={state.error} message={state.message} />
      <div className="flex items-center gap-4">
        {shownLogo ? (
          // Local preview or signed URL from private storage.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shownLogo}
            alt=""
            className="size-20 shrink-0 rounded-2xl border border-[#e2d5bd] object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="brand-seal grid size-20 shrink-0 place-items-center rounded-2xl text-3xl font-bold text-[#f3dfae]"
          >
            <span className="font-ledger">
              {businessName.trim().charAt(0).toUpperCase() || "₦"}
            </span>
          </span>
        )}
        <div>
          <label htmlFor="logo" className={labelClassName}>
            Shop logo
          </label>
          <input
            id="logo"
            name="logo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) setPreview(URL.createObjectURL(file));
            }}
            className="mt-2 min-h-[3rem] w-full rounded-2xl border border-dashed border-[#cbb98f] bg-[#fffaf0] px-3 py-2 text-sm text-[#33283a] file:mr-2 file:rounded-full file:border-0 file:bg-[#5a3a6e] file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-white"
          />
          <p className="mt-1 text-sm text-[#7a6b80]">
            JPG, PNG, or WebP, under 5 MB.
          </p>
        </div>
      </div>
      <div>
        <label htmlFor="businessName" className={labelClassName}>
          Shop name
        </label>
        <input
          id="businessName"
          name="businessName"
          type="text"
          required
          maxLength={120}
          defaultValue={state.businessName ?? businessName}
          className={inputClassName}
        />
      </div>
      <button type="submit" disabled={pending} className={primaryButtonClassName}>
        {pending ? "Saving settings…" : "Save settings →"}
      </button>
    </form>
  );
}

export function ChangePasswordForm({
  action,
}: {
  action: (
    state: PasswordFormState,
    formData: FormData,
  ) => Promise<PasswordFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <FormNotice error={state.error} message={state.message} />
      <div>
        <label htmlFor="password" className={labelClassName}>
          New password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          className={inputClassName}
        />
      </div>
      <div>
        <label htmlFor="confirmPassword" className={labelClassName}>
          Confirm new password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          className={inputClassName}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="min-h-[3.35rem] w-full rounded-2xl border border-[#d8c9ae] bg-[#fffaf0] px-5 py-3 text-base font-extrabold text-[#46305a] transition hover:bg-white focus:outline-none focus:ring-4 focus:ring-[#e8dcc3] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Changing password…" : "Change password"}
      </button>
    </form>
  );
}
