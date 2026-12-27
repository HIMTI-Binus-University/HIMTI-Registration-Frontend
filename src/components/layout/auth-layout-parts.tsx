import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function AuthError({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
    >
      {children}
    </p>
  );
}

export function AuthHomeLink() {
  return (
    <Link
      className="mt-7 flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold text-brand-blue focus:outline-none focus:ring-2 focus:ring-ring"
      to="/"
    >
      <ArrowLeft className="size-4" aria-hidden="true" /> Back to home
    </Link>
  );
}
