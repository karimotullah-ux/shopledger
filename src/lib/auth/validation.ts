import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

const newPasswordSchema = z
  .string()
  .min(8, "Use at least 8 characters for your password.")
  .max(72, "Your password is too long. Use 72 characters or fewer.");

export const signUpSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Enter your full name.")
      .max(120, "Your name is too long."),
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "The passwords do not match.",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resendVerificationSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "The passwords do not match.",
    path: ["confirmPassword"],
  });

export type AuthFormState = {
  error?: string;
  message?: string;
  email?: string;
};

export function firstValidationError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

/** Only allow same-site relative redirects after authentication. */
export function safeNextPath(value: string | null | undefined): string {
  if (!value) return "/app";
  if (!value.startsWith("/") || value.startsWith("//")) return "/app";
  if (value.includes("\\")) return "/app";
  return value;
}

type AuthErrorLike = {
  code?: string;
  message?: string;
  status?: number;
};

/** Convert provider errors into plain language for shop owners. */
export function plainAuthError(error: AuthErrorLike): string {
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();

  if (code === "invalid_credentials" || message.includes("invalid login credentials")) {
    return "That email or password is not correct. Check both and try again.";
  }
  if (code === "email_not_confirmed" || message.includes("email not confirmed")) {
    return "Please verify your email first. Open the verification link we sent you, then log in.";
  }
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    message.includes("already registered")
  ) {
    return "An account with this email already exists. Log in instead, or reset your password.";
  }
  if (code === "weak_password" || message.includes("password should be")) {
    return "That password is too weak. Use at least 8 characters.";
  }
  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    error.status === 429 ||
    message.includes("rate limit")
  ) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (code === "same_password" || message.includes("same as the old password")) {
    return "Choose a password that is different from your old password.";
  }
  if (
    code === "session_not_found" ||
    message.includes("auth session missing") ||
    message.includes("session missing")
  ) {
    return "This link has expired. Request a new password reset link.";
  }
  if (message.includes("invalid email")) {
    return "Enter a valid email address.";
  }
  return "Something went wrong. Please try again.";
}
