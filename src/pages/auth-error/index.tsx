import { useState } from "react";
import { signInWithGoogle } from "@/api/auth";
import { AuthError, AuthHomeLink } from "@/components/layout/auth-layout-parts";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { getReturnPath } from "@/utils/return-path";

export default function AuthErrorPage() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const retry = async () => {
    setPending(true);
    setFailed(false);
    try {
      await signInWithGoogle(getReturnPath());
    } catch {
      setPending(false);
      setFailed(true);
    }
  };
  return (
    <AuthLayout>
      <section className="p-5 text-center sm:p-8">
        <h1 className="text-balance text-3xl font-bold tracking-[-0.04em] text-brand-navy">
          Sign-in could not be completed
        </h1>
        <p className="mt-3 text-sm leading-6 text-brand-slate">
          Please start again. Your sign-in attempt may have expired or been
          replaced by another attempt.
        </p>
        <Button
          type="button"
          className="mt-8 h-12 w-full"
          disabled={pending}
          onClick={() => void retry()}
        >
          {pending ? "Signing in..." : "Try again"}
        </Button>
        {failed && (
          <AuthError>Could not start sign-in. Please try again.</AuthError>
        )}
        <AuthHomeLink />
      </section>
    </AuthLayout>
  );
}
