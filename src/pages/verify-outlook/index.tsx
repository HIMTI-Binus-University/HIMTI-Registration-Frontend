import axios from "axios";
import { CircleCheck, CircleX, LoaderCircle } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";
import { gsap, useGSAP } from "@/lib/motion";
import apiClient from "@/config/api-client";
import { apiPaths } from "@/constants/api";
import { isReregistrationAwaitingEmail } from "@/pages/register/draft";
import { describeFailure } from "@/pages/register/failure";

type VerificationStatus = "loading" | "success" | "invalid" | "error";

const verificationRequests = new Map<string, Promise<void>>();

const verifyToken = (token: string) => {
  const existingRequest = verificationRequests.get(token);
  if (existingRequest) return existingRequest;

  const request = apiClient
    .get(apiPaths.verifyUserEmail, { params: { token } })
    .then(() => undefined)
    .catch((error: unknown) => {
      verificationRequests.delete(token);
      throw error;
    });

  verificationRequests.set(token, request);
  return request;
};

// The backend uses the "reregister" flow for every finished member, so a link
// sent from the profile page has it too. Only a re-registration on this device
// that is still waiting for its link goes back to /reregister.
const returnDestination = (flow: string | null) =>
  flow !== "reregister"
    ? { path: "/register", label: "Return to registration" }
    : isReregistrationAwaitingEmail()
      ? { path: "/reregister", label: "Return to reregistration" }
      : { path: "/profile/edit", label: "Return to profile" };

export default function VerifyOutlookPage() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const [destination] = useState(() => returnDestination(params.get("flow")));
  const [failure, setFailure] = useState("");
  const [status, setStatus] = useState<VerificationStatus>(
    token ? "loading" : "invalid",
  );
  const [attempt, setAttempt] = useState(0);
  const spinnerRef = useRef<SVGSVGElement>(null);
  useGSAP(
    () => {
      if (
        status === "loading" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
        spinnerRef.current
      ) {
        gsap.to(spinnerRef.current, {
          rotation: 360,
          duration: 1,
          repeat: -1,
          ease: "none",
        });
      }
    },
    { dependencies: [status], scope: spinnerRef },
  );

  useEffect(() => {
    if (!token) return;
    verifyToken(token)
      .then(() => setStatus("success"))
      .catch((error: unknown) => {
        setFailure(describeFailure(error, "verify your email").message);
        setStatus(
          axios.isAxiosError(error) && error.response?.status === 400
            ? "invalid"
            : "error",
        );
      });
  }, [attempt, token]);

  // One live section for every state, so the result is read out when it arrives.
  return (
    <AuthLayout>
      <section className="p-6 text-center sm:p-9" aria-live="polite">
        {status === "loading" && (
          <>
            <LoaderCircle
              ref={spinnerRef}
              aria-hidden="true"
              className="mx-auto size-8 text-brand-blue"
            />
            <h1 className="mt-5 text-2xl font-bold text-brand-navy">
              Confirming your email
            </h1>
            <p className="mt-3 text-sm text-brand-slate">
              Please wait while we check your verification link.
            </p>
          </>
        )}
        {status === "success" && (
          <>
            <CircleCheck
              aria-hidden="true"
              className="mx-auto size-12 text-brand-blue"
            />
            <h1 className="mt-5 text-2xl font-bold text-brand-navy">
              Email confirmed
            </h1>
            <p className="mt-3 text-sm leading-6 text-brand-slate">
              Your BINUS email has been verified. If you started on another
              device, go back to it and check the verification status there.
            </p>
            <Button asChild className="mt-7 min-h-11">
              <Link to={destination.path}>{destination.label}</Link>
            </Button>
          </>
        )}
        {status === "invalid" && (
          <>
            <CircleX
              aria-hidden="true"
              className="mx-auto size-12 text-red-500"
            />
            <h1 className="mt-5 text-2xl font-bold text-brand-navy">
              Link unavailable
            </h1>
            <p className="mt-3 text-sm leading-6 text-brand-slate">
              This link has expired, was already used, or was replaced by a
              newer one. Go back and check the verification status. If your
              email is not verified yet, send a new link.
            </p>
            <Button asChild className="mt-7 min-h-11">
              <Link to={destination.path}>{destination.label}</Link>
            </Button>
          </>
        )}
        {status === "error" && (
          <>
            <CircleX
              aria-hidden="true"
              className="mx-auto size-12 text-red-500"
            />
            <h1 className="mt-5 text-2xl font-bold text-brand-navy">
              Verification unavailable
            </h1>
            <p className="mt-3 text-sm leading-6 text-brand-slate">{failure}</p>
            <Button
              type="button"
              className="mt-7 min-h-11"
              onClick={() => {
                setStatus("loading");
                setAttempt((current) => current + 1);
              }}
            >
              Try again
            </Button>
          </>
        )}
      </section>
    </AuthLayout>
  );
}
