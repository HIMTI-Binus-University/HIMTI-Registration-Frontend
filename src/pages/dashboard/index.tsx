import {
  BookOpen,
  CalendarDays,
  ExternalLink,
  ArrowRight,
  Pencil,
} from "lucide-react";
import { useRef } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ResourceMarkdown } from "@/components/resource-markdown";
import { gsap, motionEase, useGSAP } from "@/lib/motion";
import { usePublicEvents } from "@/api/events/queries";
import { useCurrentUser, type UserProfile } from "@/api/users/queries";
import {
  useMembershipResources,
  useMembershipStatus,
} from "@/api/membership/queries";
import { parseApiError } from "@/api/api-error";
import { getSafeHttpUrl } from "@/utils/http-url";
import { EventImage } from "@/components/event-image";
import { AppHeader } from "@/components/layout/app-header";

export default function DashboardPage() {
  const profileQuery = useCurrentUser();
  const eventsQuery = usePublicEvents();
  const membershipStatus = useMembershipStatus();
  const resourcesQuery = useMembershipResources();
  const user = profileQuery.data;
  const pageRef = useRef<HTMLElement>(null);
  useGSAP(
    () => {
      const reduce = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      gsap.from("[data-dashboard-motion]", {
        y: reduce ? 0 : 16,
        duration: reduce ? 0.01 : 0.38,
        stagger: reduce ? 0 : 0.06,
        ease: motionEase,
      });
    },
    { scope: pageRef },
  );

  if (!user) return null;

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const focus = memberFocus(user);
  const noPeriod =
    resourcesQuery.isError &&
    parseApiError(resourcesQuery.error).message ===
      "membership_period_not_assigned";
  return (
    <main
      ref={pageRef}
      className="min-h-screen bg-background px-4 py-5 sm:px-6 sm:py-8"
    >
      <div className="mx-auto max-w-6xl">
        <AppHeader />

        <section
          data-dashboard-motion
          aria-labelledby="profile-title"
          className="relative mt-6 overflow-hidden rounded-2xl bg-brand-navy p-5 text-white sm:mt-8 sm:p-8"
        >
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-24 size-72 rounded-full bg-brand-blue/45 blur-3xl"
          />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4 sm:gap-5">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-lg font-bold text-brand-blue sm:size-16">
                {initials}
              </span>
              <div className="min-w-0">
                <h1
                  id="profile-title"
                  className="break-words text-2xl font-bold tracking-[-0.03em] sm:text-3xl"
                >
                  {user.name}
                </h1>
                <p className="mt-2 text-sm text-blue-100">
                  HIMTI member{focus.value && ` · ${focus.value}`}
                </p>
              </div>
            </div>
            <Button
              asChild
              className="min-h-11 shrink-0 bg-white text-brand-blue hover:bg-blue-50 focus:ring-white focus:ring-offset-brand-navy"
            >
              <Link to="/profile/edit">
                <Pencil className="mr-2 size-4" /> Edit profile
              </Link>
            </Button>
          </div>
          <dl className="relative mt-6 grid gap-4 border-t border-white/15 pt-5 sm:grid-cols-3">
            <ProfileDetail
              label="Institution"
              value={
                user.university?.name ?? user.universityName ?? "Not provided"
              }
            />
            {user.institutionType !== "NON_BINUS" && (
              <ProfileDetail
                label="Region"
                value={user.region?.name ?? "Not provided"}
              />
            )}
            <ProfileDetail
              label={focus.label}
              value={focus.value ?? "Not provided"}
            />
          </dl>
        </section>

        {membershipStatus.data?.availablePeriod && (
          <section
            data-dashboard-motion
            aria-labelledby="reregistration-title"
            className="mt-6 flex flex-col gap-4 rounded-2xl bg-brand-pale p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
          >
            <div>
              <h2
                id="reregistration-title"
                className="text-lg font-bold text-brand-navy"
              >
                Reregistration is open
              </h2>
              <p className="mt-1 text-sm leading-6 text-brand-slate">
                Confirm your details for member period{" "}
                {membershipStatus.data.availablePeriod.label}.
              </p>
            </div>
            <Button asChild className="min-h-11 shrink-0">
              <Link to="/reregister">Reregister now</Link>
            </Button>
          </section>
        )}

        {membershipStatus.isError && (
          <div
            role="alert"
            className="mt-6 flex flex-col gap-4 rounded-2xl border border-red-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
          >
            <p className="text-sm text-red-700">
              Your membership status could not be loaded, so a reregistration
              notice may be missing here.
            </p>
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              onClick={() => void membershipStatus.refetch()}
            >
              Check again
            </Button>
          </div>
        )}

        <section
          data-dashboard-motion
          aria-labelledby="events-title"
          className="mt-10"
        >
          <SectionHeading
            icon={CalendarDays}
            title="Events"
            copy="Explore published events and choose your next experience."
          />
          {eventsQuery.isPending && (
            <div
              role="status"
              aria-label="Loading events"
              className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="h-64 animate-pulse rounded-2xl bg-brand-blue/10 motion-reduce:animate-none"
                />
              ))}
            </div>
          )}
          {eventsQuery.isError && (
            <div className="mt-4 rounded-2xl border border-red-200 bg-white p-6">
              <p className="text-sm text-red-700">
                Events could not be loaded.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={() => void eventsQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          )}
          {eventsQuery.isSuccess &&
            (eventsQuery.data.length ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {eventsQuery.data.map((event) => (
                  <Link
                    key={event.id}
                    to={`/events/${encodeURIComponent(event.id)}`}
                    className="group flex min-h-64 flex-col overflow-hidden rounded-2xl border border-brand-blue/10 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-brand-blue/30 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 motion-reduce:transform-none"
                  >
                    <EventImage
                      src={event.coverImageUrl}
                      alt={`${event.name} cover`}
                      className="h-28"
                    />
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="text-lg font-bold text-brand-navy">
                        {event.name}
                      </h3>
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-brand-slate">
                        {event.publicDescription ||
                          "Event details will be available soon."}
                      </p>
                      <span className="mt-auto flex items-center justify-between gap-3 pt-4 text-sm font-bold text-brand-blue">
                        <span>View details</span>
                        <span className="inline-flex items-center gap-1">
                          View event
                          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none" />
                        </span>
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-brand-blue/20 bg-white p-6 text-sm text-brand-slate">
                No events have been published yet. Check back soon.
              </p>
            ))}
        </section>

        <section
          data-dashboard-motion
          aria-labelledby="member-resources-title"
          className="mt-10 pb-6"
        >
          <SectionHeading
            icon={BookOpen}
            title="Member resources"
            copy={
              resourcesQuery.data
                ? `Resources for member period ${resourcesQuery.data.period.label}.`
                : "Links and information for your current member period."
            }
          />
          {resourcesQuery.isPending && (
            <div
              role="status"
              aria-label="Loading member resources"
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              {[0, 1].map((item) => (
                <div
                  key={item}
                  className="h-36 animate-pulse rounded-2xl bg-brand-blue/10 motion-reduce:animate-none"
                />
              ))}
            </div>
          )}
          {noPeriod && (
            <p className="mt-4 rounded-2xl border border-dashed border-brand-blue/20 bg-white p-6 text-sm leading-6 text-brand-slate">
              {membershipStatus.data?.availablePeriod
                ? "You are not in a member period yet. Reregister above to join one and see its resources."
                : "You are not in a member period yet. Resources will appear here once you join one."}
            </p>
          )}
          {resourcesQuery.isError && !noPeriod && (
            <div
              role="alert"
              className="mt-4 rounded-2xl border border-red-200 bg-white p-6"
            >
              <p className="text-sm text-red-700">
                Member resources could not be loaded.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4"
                onClick={() => void resourcesQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          )}
          {resourcesQuery.isSuccess &&
            (resourcesQuery.data.resources.length ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {resourcesQuery.data.resources.map((resource) => {
                  const safeUrl = getSafeHttpUrl(resource.url);
                  return (
                    <article
                      key={resource.id}
                      className="flex min-h-40 flex-col rounded-2xl border border-brand-blue/10 bg-white p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-bold text-brand-navy">
                          {resource.title}
                        </h3>
                        {resource.region && (
                          <span className="shrink-0 rounded-full bg-brand-pale px-2.5 py-1 text-xs font-semibold text-brand-blue">
                            {resource.region.shortName ?? resource.region.name}
                          </span>
                        )}
                      </div>
                      <ResourceMarkdown className="mt-2 flex-1 text-sm leading-6 text-brand-slate">
                        {resource.description}
                      </ResourceMarkdown>
                      {safeUrl && (
                        <a
                          href={safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-4 inline-flex min-h-11 items-center gap-2 self-start rounded-lg font-bold text-brand-blue underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          Open resource <ExternalLink className="size-4" />
                        </a>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-brand-blue/20 bg-white p-6 text-sm text-brand-slate">
                No member resources have been published for this period yet.
              </p>
            ))}
        </section>
      </div>
    </main>
  );
}

function SectionHeading({
  icon: Icon,
  title,
  copy,
}: {
  icon: typeof CalendarDays;
  title: string;
  copy: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-pale text-brand-blue">
        <Icon className="size-5" />
      </span>
      <div>
        <h2
          id={`${title.toLowerCase().replace(" ", "-")}-title`}
          className="text-xl font-bold tracking-[-0.02em] text-brand-navy sm:text-2xl"
        >
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-brand-slate">{copy}</p>
      </div>
    </div>
  );
}
function memberFocus(user: UserProfile) {
  if (user.memberType === "LECTURER")
    return { label: "Department", value: user.department };
  if (user.memberType === "OTHER")
    return { label: "Affiliation", value: user.affiliation };
  return {
    label: "Study program",
    value: user.studyProgram?.name ?? user.studyProgramName,
  };
}
function ProfileDetail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-brand-sky">{label}</dt>
      <dd className="mt-1 break-words text-sm font-semibold text-white">
        {value}
      </dd>
    </div>
  );
}
