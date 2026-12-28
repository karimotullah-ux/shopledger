import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResendVerificationForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthShell
      title="Check your email"
      description="We sent you a verification link. Open it to confirm your account, then log in. The link may take a few minutes to arrive."
    >
      <ResendVerificationForm email={params.email} />
    </AuthShell>
  );
}
