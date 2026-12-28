"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import {
  firstValidationError,
  forgotPasswordSchema,
  loginSchema,
  plainAuthError,
  resendVerificationSchema,
  resetPasswordSchema,
  safeNextPath,
  signUpSchema,
  type AuthFormState,
} from "@/lib/auth/validation";

async function siteOrigin(): Promise<string> {
  if (publicEnv.NEXT_PUBLIC_SITE_URL) {
    return publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  }

  const headerStore = await headers();
  const origin = headerStore.get("origin");
  if (origin) return origin.replace(/\/$/, "");

  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  const protocol = headerStore.get("x-forwarded-proto") ?? "http";
  if (host) return `${protocol}://${host}`;

  return "http://localhost:3000";
}

async function authCallbackUrl(next: string): Promise<string> {
  const origin = await siteOrigin();
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

export async function signUp(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { error: firstValidationError(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: await authCallbackUrl("/app"),
      data: { full_name: parsed.data.fullName },
    },
  });

  if (error) {
    return { error: plainAuthError(error), email: parsed.data.email };
  }

  // With email confirmation enabled Supabase returns no session.
  // If confirmation is ever disabled, the new owner can enter now.
  if (data.session) {
    redirect("/app");
  }

  redirect(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
}

export async function logIn(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") || undefined,
  });
  if (!parsed.success) {
    return { error: firstValidationError(parsed.error) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { error: plainAuthError(error), email: parsed.data.email };
  }

  if (!data.user?.email_confirmed_at) {
    await supabase.auth.signOut();
    return {
      error:
        "Please verify your email first. Open the verification link we sent you, then log in.",
      email: parsed.data.email,
    };
  }

  redirect(safeNextPath(parsed.data.next));
}

export async function forgotPassword(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return { error: firstValidationError(parsed.error) };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: await authCallbackUrl("/reset-password"),
  });

  if (error && (error.status === 429 || error.code?.includes("rate_limit"))) {
    return { error: plainAuthError(error), email: parsed.data.email };
  }

  // Keep the response generic so the form does not reveal whether
  // an account exists for the supplied email address.
  return {
    message:
      "If an account exists for that email, we have sent a password reset link. Check your inbox and spam folder.",
    email: parsed.data.email,
  };
}

export async function resendVerification(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = resendVerificationSchema.safeParse({
    email: formData.get("email"),
  });
  if (!parsed.success) {
    return { error: firstValidationError(parsed.error) };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: {
      emailRedirectTo: await authCallbackUrl("/app"),
    },
  });

  if (error) {
    return { error: plainAuthError(error), email: parsed.data.email };
  }

  return {
    message: "Verification email sent again. Check your inbox and spam folder.",
    email: parsed.data.email,
  };
}

export async function resetPassword(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { error: firstValidationError(parsed.error) };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return {
      error: "This password reset link has expired. Request a new one.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });
  if (error) {
    return { error: plainAuthError(error) };
  }

  await supabase.auth.signOut();
  redirect("/login?message=password-updated");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login?message=signed-out");
}
