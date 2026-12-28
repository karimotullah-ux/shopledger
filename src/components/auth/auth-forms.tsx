"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  forgotPassword,
  logIn,
  resendVerification,
  resetPassword,
  signUp,
} from "@/lib/auth/actions";
import type { AuthFormState } from "@/lib/auth/validation";
import {
  FormNotice,
  inputClassName,
  labelClassName,
  primaryButtonClassName,
  textLinkClassName,
} from "@/components/auth/auth-shell";

const initialState: AuthFormState = {};

function SubmitButton({
  pending,
  children,
  pendingText,
}: {
  pending: boolean;
  children: string;
  pendingText: string;
}) {
  return (
    <button type="submit" disabled={pending} className={primaryButtonClassName}>
      {pending ? pendingText : <>{children} <span aria-hidden="true">→</span></>}
    </button>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, initialState);

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormNotice error={state.error} message={state.message} />
      <div>
        <label htmlFor="fullName" className={labelClassName}>
          Full name
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          placeholder="e.g. Amina Bello"
          className={inputClassName}
        />
      </div>
      <div>
        <label htmlFor="email" className={labelClassName}>
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
          placeholder="you@example.com"
          className={inputClassName}
        />
      </div>
      <div>
        <label htmlFor="password" className={labelClassName}>
          Create password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          placeholder="At least 8 characters"
          className={inputClassName}
        />
      </div>
      <div>
        <label htmlFor="confirmPassword" className={labelClassName}>
          Confirm password
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          placeholder="Type the password again"
          className={inputClassName}
        />
      </div>
      <SubmitButton pending={pending} pendingText="Creating your account…">
        Create account
      </SubmitButton>
      <p className="text-center text-base text-zinc-600">
        Already have an account?{" "}
        <Link href="/login" className={textLinkClassName}>
          Log in
        </Link>
      </p>
    </form>
  );
}

export function LoginForm({ next, message }: { next?: string; message?: string }) {
  const [state, action, pending] = useActionState(logIn, initialState);

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormNotice error={state.error} message={state.message ?? message} />
      <input type="hidden" name="next" value={next ?? "/app"} />
      <div>
        <label htmlFor="email" className={labelClassName}>
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
          placeholder="you@example.com"
          className={inputClassName}
        />
      </div>
      <div>
        <div className="flex items-center justify-between gap-4">
          <label htmlFor="password" className={labelClassName}>
            Password
          </label>
          <Link href="/forgot-password" className={`${textLinkClassName} text-sm`}>
            Forgot password?
          </Link>
        </div>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Your password"
          className={inputClassName}
        />
      </div>
      <SubmitButton pending={pending} pendingText="Logging in…">
        Log in
      </SubmitButton>
      <p className="text-center text-base text-zinc-600">
        New to ShopLedger?{" "}
        <Link href="/signup" className={textLinkClassName}>
          Create an account
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPassword, initialState);

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormNotice error={state.error} message={state.message} />
      <div>
        <label htmlFor="email" className={labelClassName}>
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
          placeholder="you@example.com"
          className={inputClassName}
        />
      </div>
      <SubmitButton pending={pending} pendingText="Sending reset link…">
        Send reset link
      </SubmitButton>
      <p className="text-center text-base text-zinc-600">
        Remember your password?{" "}
        <Link href="/login" className={textLinkClassName}>
          Log in
        </Link>
      </p>
    </form>
  );
}

export function ResendVerificationForm({ email }: { email?: string }) {
  const [state, action, pending] = useActionState(
    resendVerification,
    initialState,
  );

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormNotice error={state.error} message={state.message} />
      <div>
        <label htmlFor="email" className={labelClassName}>
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email ?? email}
          placeholder="you@example.com"
          className={inputClassName}
        />
      </div>
      <SubmitButton pending={pending} pendingText="Sending again…">
        Resend verification email
      </SubmitButton>
      <p className="text-center text-base text-zinc-600">
        Already verified?{" "}
        <Link href="/login" className={textLinkClassName}>
          Log in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(resetPassword, initialState);

  return (
    <form action={action} className="space-y-5" noValidate>
      <FormNotice error={state.error} message={state.message} />
      <div>
        <label htmlFor="password" className={labelClassName}>
          New password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          placeholder="At least 8 characters"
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
          autoComplete="new-password"
          required
          minLength={8}
          placeholder="Type the new password again"
          className={inputClassName}
        />
      </div>
      <SubmitButton pending={pending} pendingText="Saving new password…">
        Save new password
      </SubmitButton>
    </form>
  );
}
