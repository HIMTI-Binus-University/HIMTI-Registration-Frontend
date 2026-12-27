import { AuthLayout } from "@/components/layout/auth-layout";
import { Button } from "@/components/ui/button";

/** Shown by the router when a page throws. Both ways out do a full page load, so no broken state survives. */
export function CrashPage() {
  return (
    <AuthLayout>
      <section role="alert" className="p-6 text-center sm:p-9">
        <h1 className="text-2xl font-bold tracking-[-0.03em] text-brand-navy">
          This page stopped working
        </h1>
        <p className="mt-3 text-sm leading-6 text-brand-slate">
          Something went wrong on our side. Reload the page, or go back to the
          home page.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button
            type="button"
            className="min-h-11"
            onClick={() => window.location.reload()}
          >
            Reload page
          </Button>
          <Button asChild variant="outline" className="min-h-11">
            <a href="/">Back to home</a>
          </Button>
        </div>
      </section>
    </AuthLayout>
  );
}
