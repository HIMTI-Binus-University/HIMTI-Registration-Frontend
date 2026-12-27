import { LoaderCircle } from "lucide-react";
import axios from "axios";
import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AuthLayout } from "@/components/layout/auth-layout";
import { gsap, useGSAP } from "@/lib/motion";
import { useRef } from "react";
import { useCurrentUser } from "@/api/users/queries";
import { Button } from "@/components/ui/button";
import { consumeReturnPath, sanitizeReturnPath } from "@/utils/return-path";

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const profile = useCurrentUser();
  const spinnerRef = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      if (!reduce && spinnerRef.current)
        gsap.to(spinnerRef.current, {
          rotation: 360,
          duration: 1,
          repeat: -1,
          ease: "none",
        });
    },
    { scope: spinnerRef },
  );

  useEffect(() => {
    if (
      profile.isError &&
      axios.isAxiosError(profile.error) &&
      profile.error.response?.status === 401
    )
      navigate(
        `/login?returnTo=${encodeURIComponent(consumeReturnPath("/dashboard"))}`,
        { replace: true },
      );
    if (profile.isSuccess) {
      const requested = sanitizeReturnPath(
        params.get("returnTo"),
        consumeReturnPath(
          profile.data.registrationCompleted ? "/dashboard" : "/register",
        ),
      );
      navigate(requested, { replace: true });
    }
  }, [
    navigate,
    profile.data,
    profile.error,
    profile.isError,
    profile.isSuccess,
    params,
  ]);

  const signedOut =
    axios.isAxiosError(profile.error) && profile.error.response?.status === 401;

  if (profile.isError && !signedOut)
    return (
      <AuthLayout>
        <section role="alert" className="p-6 text-center sm:p-9">
          <h1 className="text-xl font-bold text-brand-navy">
            Account check failed
          </h1>
          <p className="mt-2 text-sm text-brand-slate">
            We could not finish signing you in. Please try again.
          </p>
          <Button
            className="mt-5"
            variant="outline"
            onClick={() => void profile.refetch()}
          >
            Try again
          </Button>
        </section>
      </AuthLayout>
    );

  return (
    <AuthLayout>
      <section role="status" className="p-6 text-center sm:p-9">
        <LoaderCircle
          ref={spinnerRef}
          aria-hidden="true"
          className="mx-auto size-7 text-brand-blue"
        />
        <h1 className="mt-5 text-xl font-bold text-brand-navy">
          Setting up your account
        </h1>
        <p className="mt-2 text-sm text-brand-slate">
          Checking your membership details...
        </p>
      </section>
    </AuthLayout>
  );
}
