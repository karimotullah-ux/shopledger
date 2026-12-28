import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell, textLinkClassName } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/auth-forms";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <AuthShell
      title="Choose a new password"
      description="Use at least 8 characters. You will log in again after saving it."
    >
      {user ? (
        <ResetPasswordForm />
      ) : (
        <div className="space-y-5">
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-base leading-6 text-red-800"
          >
            This password reset link has expired or has already been used.
          </div>
          <p className="text-center text-base text-zinc-600">
            <Link href="/forgot-password" className={textLinkClassName}>
              Request a new reset link
            </Link>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
