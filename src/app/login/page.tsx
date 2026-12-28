import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/auth-forms";
import { safeNextPath } from "@/lib/auth/validation";

export const metadata: Metadata = { title: "Log in" };

const messages: Record<string, string> = {
  "password-updated": "Your password has been updated. Log in with your new password.",
  "signed-out": "You have been logged out.",
  "link-expired": "That email link has expired. Log in or request a new link.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; message?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthShell
      title="Welcome back"
      description="Log in to record sales and see how your shop is doing."
    >
      <LoginForm
        next={safeNextPath(params.next)}
        message={params.message ? messages[params.message] : undefined}
      />
    </AuthShell>
  );
}
