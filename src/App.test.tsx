import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter, MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { StrictMode, type ReactNode } from "react";
import App from "@/App";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  useCurrentUser,
  useUserRegistrationOptions,
} from "@/api/users/queries";
import {
  useMembershipResources,
  useMembershipStatus,
  useReregisterCurrentUser,
} from "@/api/membership/queries";
import { signInWithGoogle, signOut, useSession } from "@/api/auth";
import apiClient from "@/config/api-client";
import { writeRegistrationDraft } from "@/pages/register/draft";
import {
  usePublicEvent,
  usePublicEventGroups,
  usePublicEvents,
} from "@/api/events/queries";

vi.mock("@/api/users/queries", () => ({
  useCurrentUser: vi.fn(),
  useUserRegistrationOptions: vi.fn(),
  useCompleteCurrentUserProfile: () => ({
    isPending: false,
    mutate: vi.fn(),
  }),
  useUpdateCurrentUserProfile: () => ({ isPending: false, mutate: vi.fn() }),
  useSendUserEmailVerification: () => ({
    isPending: false,
    mutate: vi.fn(),
  }),
}));

vi.mock("@/api/membership/queries", () => ({
  useMembershipStatus: vi.fn(),
  useMembershipResources: vi.fn(),
  useReregisterCurrentUser: vi.fn(),
}));

vi.mock("@/api/events/queries", () => ({
  usePublicEventGroups: vi.fn(),
  usePublicEvents: vi.fn(),
  usePublicEvent: vi.fn(),
}));

vi.mock("@/api/auth", () => ({
  useSession: vi.fn(),
  signInWithGoogle: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("@/config/api-client", () => ({
  default: { get: vi.fn() },
}));

const profile = {
  id: "user-1",
  name: "HIMTI Member",
  email: "member@example.com",
  image: null,
  status: "ACTIVE",
  memberType: null,
  institutionType: null,
  universityName: null,
  studyProgramName: null,
  department: null,
  affiliation: null,
  outlookEmail: null,
  outlookEmailVerified: false,
  nim: null,
  graduateBatch: null,
  phoneNumber: null,
  lineId: null,
  universityId: null,
  studyProgramId: null,
  regionId: null,
  university: null,
  studyProgram: null,
  region: null,
  emailVerified: true,
  createdAt: "2026-07-21T00:00:00.000Z",
  updatedAt: null,
  createdBy: null,
  updatedBy: null,
  registrationCompletedAt: null,
  roles: [],
  permissions: [],
  registrationCompleted: false,
  membershipPeriod: null,
  reregistrationPeriod: null,
};

const publishedEvent = {
  id: "event-1",
  name: "HIMTI Tech Festival",
  publicDescription: "Build, learn, and connect with the community.",
  coverImageUrl: "https://example.com/event-cover.jpg",
  eventGroupId: "group-1",
  startsAt: "2026-08-23T08:00:00.000Z",
  endsAt: "2026-08-24T08:00:00.000Z",
  locationName: "BINUS Anggrek",
  locationAddress: null,
  locationUrl: "https://maps.example.com/showcase",
  primaryColor: null,
  secondaryColor: null,
  status: "PUBLISHED",
  eventGroup: {
    name: "Tech Series",
    coverImageUrl: null,
    primaryColor: null,
    secondaryColor: null,
  },
  subevents: [
    {
      id: "subevent-2",
      name: "Closing Showcase",
      publicDescription: "See the finalists present their projects.",
      date: "2026-08-24T08:00:00.000Z",
      type: "SHOWCASE",
      locationName: "BINUS Alam Sutera",
      locationUrl: "https://maps.example.com/showcase",
      posterUrl: null,
      destinationUrl: "javascript:alert(1)",
      position: 2,
      price: 0,
      maxParticipants: null,
      status: "CLOSED",
    },
    {
      id: "subevent-1",
      name: "Future Web Workshop",
      publicDescription: "Learn modern frontend foundations.",
      date: "2026-08-23T08:00:00.000Z",
      type: "WORKSHOP",
      locationName: "BINUS Anggrek",
      locationUrl: "javascript:alert(2)",
      posterUrl: "https://example.com/workshop-poster.jpg",
      destinationUrl: "https://registration.example.com/workshop",
      position: 1,
      price: 25000,
      maxParticipants: 40,
      status: "OPEN",
    },
  ],
};

function mockEvents(overrides = {}) {
  vi.mocked(usePublicEvents).mockReturnValue({
    data: [],
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
    ...overrides,
  } as never);
}

function mockProfile(overrides = {}) {
  vi.mocked(useCurrentUser).mockReturnValue({
    data: { ...profile, ...overrides },
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
  } as never);
}

function mockLoggedOutProfile() {
  vi.mocked(useCurrentUser).mockReturnValue({
    isPending: false,
    isError: true,
    isSuccess: false,
    error: { isAxiosError: true, response: { status: 401 } },
    refetch: vi.fn(),
  } as never);
}

afterEach(cleanup);
beforeEach(() => {
  window.localStorage.clear();
  vi.mocked(apiClient.get).mockReset();
  vi.mocked(apiClient.get).mockResolvedValue({ data: { enabled: false } });
  vi.mocked(signOut).mockReset().mockResolvedValue(undefined);
  mockProfile();
  mockEvents();
  vi.mocked(usePublicEventGroups).mockReturnValue({
    data: [],
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
  } as never);
  vi.mocked(usePublicEvent).mockReturnValue({
    data: undefined,
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
  } as never);
  vi.mocked(useUserRegistrationOptions).mockReturnValue({
    data: {
      universities: [{ id: "binus-id", name: "BINUS University" }],
      binusRegions: [{ id: "region-id", name: "Alam Sutera" }],
      studyPrograms: [{ id: "program-id", name: "Computer Science" }],
    },
  } as never);
  vi.mocked(useMembershipStatus).mockReturnValue({
    data: {
      currentPeriod: { id: "period-1", label: "2025/2026" },
      currentPosition: null,
      availablePeriod: null,
      activePeriod: { id: "period-1", label: "2025/2026" },
    },
    isPending: false,
    isError: false,
    isSuccess: true,
  } as never);
  vi.mocked(useMembershipResources).mockReturnValue({
    data: {
      period: { id: "period-1", label: "2025/2026" },
      resources: [],
    },
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
  } as never);
  vi.mocked(useReregisterCurrentUser).mockReturnValue({
    isPending: false,
    mutate: vi.fn(),
  } as never);
  vi.mocked(useSession).mockReturnValue({
    data: null,
    isPending: false,
    isError: false,
  } as never);
});

function renderApp(ui: ReactNode) {
  return render(
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>,
  );
}

test("renders the HIMTI landing page", () => {
  mockLoggedOutProfile();
  renderApp(
    <BrowserRouter>
      <App />
    </BrowserRouter>,
  );

  expect(
    screen.getByRole("heading", { name: /join once/i }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/register as a himti member and become part/i),
  ).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: /join himti/i })).toHaveLength(2);
  expect(screen.getByRole("link", { name: /log in/i })).toHaveAttribute(
    "href",
    "/login",
  );
  expect(screen.getByRole("link", { name: /explore himti/i })).toHaveAttribute(
    "href",
    "https://ofog.himtibinus.or.id",
  );
  expect(
    screen.getByRole("img", { name: /himti students gathering/i }),
  ).toHaveAttribute("src", "/events/event1.jpg");
  expect(screen.getAllByRole("img")).toHaveLength(5);
  expect(screen.getByText("Workshop")).toBeInTheDocument();
  expect(screen.getByText("Competitions")).toBeInTheDocument();
  expect(screen.getByText("Seminars")).toBeInTheDocument();
  expect(screen.getByText("Welcoming Party")).toBeInTheDocument();
});

test("keeps the homepage reachable before registration is finished", async () => {
  const user = userEvent.setup();
  renderApp(
    <MemoryRouter initialEntries={["/register"]}>
      <App />
    </MemoryRouter>,
  );

  await user.click(screen.getByRole("link", { name: "Back home" }));
  expect(
    screen.getByRole("heading", { name: /join once/i }),
  ).toBeInTheDocument();

  await user.click(screen.getAllByRole("link", { name: /join himti/i })[0]);
  await user.click(screen.getByRole("link", { name: /himti registration/i }));
  expect(
    screen.getByRole("heading", { name: /join once/i }),
  ).toBeInTheDocument();
});

test("renders the registration wizard and advances through the first step", async () => {
  const user = userEvent.setup();
  renderApp(
    <MemoryRouter initialEntries={["/register"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("heading", { name: /tell us about yourself/i }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/signed in with the wrong account/i),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /switch account/i }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText(/membership period/i)).toHaveValue("2025/2026");
  expect(screen.getByLabelText(/membership period/i)).toHaveAttribute(
    "readonly",
  );
  expect(screen.getByLabelText(/membership period/i)).toHaveClass("block");
  expect(screen.getAllByText(/Step 1 of 4/)).not.toHaveLength(0);
  expect(
    screen.getByLabelText(/registration progress, step 1 of 4/i),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Officer" })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Student" }));
  await user.click(screen.getByRole("button", { name: "BINUS" }));
  await user.click(screen.getByRole("button", { name: /continue/i }));
  expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
});

test("renders the member dashboard without the static Your Events section", () => {
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
  });
  renderApp(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("heading", { name: "HIMTI Member" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Your Events" })).toBeNull();
  expect(screen.getByRole("heading", { name: "Events" })).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: "Member resources" }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /edit profile/i }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /edit profile/i })).toHaveAttribute(
    "href",
    "/profile/edit",
  );
  expect(
    screen.getByText(/no events have been published yet/i),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/no member resources have been published/i),
  ).toBeInTheDocument();
});

test("renders compact event cards that open internal detail pages", () => {
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
  });
  mockEvents({ data: [publishedEvent] });

  renderApp(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("heading", { name: publishedEvent.name }),
  ).toBeInTheDocument();
  expect(screen.getByText("View details")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /himti tech festival/i }),
  ).toHaveAttribute("href", "/events/event-1");
  expect(screen.queryByText("Future Web Workshop")).toBeNull();
});

test("renders event details with registration unavailable when context is unavailable", () => {
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
  });
  vi.mocked(usePublicEvent).mockReturnValue({
    data: {
      ...publishedEvent,
      status: "PUBLISHED",
    },
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
  } as never);

  renderApp(
    <MemoryRouter initialEntries={["/events/event-1"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("heading", { name: publishedEvent.name }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: /event registration/i }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /registration unavailable/i }),
  ).toBeDisabled();
  expect(screen.getByRole("link", { name: /binus anggrek/i })).toHaveAttribute(
    "href",
    "https://maps.example.com/showcase",
  );
  expect(screen.getByRole("link", { name: /all events/i })).toHaveAttribute(
    "href",
    "/events",
  );
  expect(screen.queryByText(/published event/i)).not.toBeInTheDocument();
});

test("supports event loading, retryable error, and not-found states", async () => {
  const user = userEvent.setup();
  const refetch = vi.fn();
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
  });
  vi.mocked(usePublicEvent).mockReturnValue({
    data: undefined,
    isPending: true,
    isSuccess: false,
  } as never);
  const view = renderApp(
    <MemoryRouter initialEntries={["/events/event-1"]}>
      <App />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("status", { name: /loading event/i }),
  ).toBeInTheDocument();

  vi.mocked(usePublicEvent).mockReturnValue({
    data: undefined,
    isError: true,
    isSuccess: false,
    refetch,
  } as never);
  view.rerender(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/events/event-1"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await user.click(screen.getByRole("button", { name: /try again/i }));
  expect(refetch).toHaveBeenCalledOnce();

  vi.mocked(usePublicEvent).mockReturnValue({
    data: undefined,
    isPending: false,
    isError: true,
    isSuccess: false,
    refetch: vi.fn(),
  } as never);
  view.rerender(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/events/missing"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(
    screen.getByRole("heading", { name: /event could not be loaded/i }),
  ).toBeInTheDocument();
});

test("renders all current-period resources and the reregistration prompt", () => {
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
  });
  vi.mocked(useMembershipStatus).mockReturnValue({
    data: {
      currentPeriod: { id: "period-1", label: "2025/2026" },
      currentPosition: "MEMBER",
      availablePeriod: { id: "period-2", label: "2026/2027" },
      activePeriod: { id: "period-2", label: "2026/2027" },
    },
    isPending: false,
    isError: false,
    isSuccess: true,
  } as never);
  vi.mocked(useMembershipResources).mockReturnValue({
    data: {
      period: { id: "period-1", label: "2025/2026" },
      resources: [
        {
          id: "resource-1",
          periodId: "period-1",
          title: "Alam Sutera member group",
          description: "Connect with members in your region.",
          url: "https://example.com/group",
          position: 1,
          region: {
            id: "region-1",
            name: "Alam Sutera",
            shortName: "ALSUT",
          },
        },
        {
          id: "resource-2",
          periodId: "period-1",
          title: "Member handbook",
          description: "Read the current member handbook.",
          url: null,
          position: 2,
          region: {
            id: "region-2",
            name: "Kemanggisan",
            shortName: "KMG",
          },
        },
      ],
    },
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: vi.fn(),
  } as never);

  renderApp(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByText("Alam Sutera member group")).toBeInTheDocument();
  expect(screen.getByText("Member handbook")).toBeInTheDocument();
  expect(screen.getByText("ALSUT")).toBeInTheDocument();
  expect(screen.getByText("KMG")).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: /open resource/i })).toHaveLength(
    1,
  );
  expect(screen.getByRole("link", { name: /reregister now/i })).toHaveAttribute(
    "href",
    "/reregister",
  );
  expect(screen.getByText(/member period 2026\/2027/i)).toBeInTheDocument();
  expect(screen.queryByText(/pengurus/i)).not.toBeInTheDocument();
});

test("prefills the reregistration position from membership status", () => {
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
  });
  vi.mocked(useMembershipStatus).mockReturnValue({
    data: {
      currentPeriod: { id: "period-1", label: "2025/2026" },
      currentPosition: "STAFF",
      availablePeriod: { id: "period-2", label: "2026/2027" },
      activePeriod: { id: "period-2", label: "2026/2027" },
    },
    isPending: false,
    isError: false,
    isSuccess: true,
  } as never);
  vi.mocked(useUserRegistrationOptions).mockReturnValue({
    data: { universities: [], studyPrograms: [], binusRegions: [] },
  } as never);

  renderApp(
    <MemoryRouter initialEntries={["/reregister"]}>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByRole("button", { name: "Staff" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("restores, changes, and submits the reregistration position", async () => {
  const user = userEvent.setup();
  const mutate = vi.fn();
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
    memberType: "STUDENT",
    institutionType: "BINUS",
    phoneNumber: "08123456789",
    lineId: "himti-member",
    outlookEmail: "member@binus.ac.id",
    outlookEmailVerified: true,
    nim: "2600000000",
    graduateBatch: "28",
    universityId: "binus-id",
    studyProgramId: "cs-id",
    regionId: "alam-sutera-id",
    university: { id: "binus-id", name: "BINUS University" },
    studyProgram: { id: "cs-id", name: "Computer Science" },
    region: { id: "alam-sutera-id", name: "Alam Sutera" },
  });
  vi.mocked(useMembershipStatus).mockReturnValue({
    data: {
      currentPeriod: { id: "period-1", label: "2025/2026" },
      currentPosition: "STAFF",
      availablePeriod: { id: "period-2", label: "2026/2027" },
      activePeriod: { id: "period-2", label: "2026/2027" },
    },
    isPending: false,
    isError: false,
    isSuccess: true,
  } as never);
  vi.mocked(useUserRegistrationOptions).mockReturnValue({
    data: {
      universities: [{ id: "binus-id", name: "BINUS University" }],
      studyPrograms: [{ id: "cs-id", name: "Computer Science" }],
      binusRegions: [{ id: "alam-sutera-id", name: "Alam Sutera" }],
    },
  } as never);
  vi.mocked(useReregisterCurrentUser).mockReturnValue({
    isPending: false,
    mutate,
  } as never);
  writeRegistrationDraft(
    {
      userId: profile.id,
      mode: "reregister",
      membershipPeriodId: "period-2",
    },
    {
      step: 0,
      data: {
        userType: "Student",
        institutionType: "BINUS",
        membershipPosition: "Member",
        name: "HIMTI Member",
        phone: "08123456789",
        personalEmail: profile.email,
        lineId: "himti-member",
        nim: "2600000000",
        batch: "28",
        binusEmail: "member@binus.ac.id",
        region: "alam-sutera-id",
        major: "cs-id",
        university: "BINUS University",
        institution: "",
        department: "",
        affiliation: "",
      },
      verificationSentFor: null,
    },
  );

  renderApp(
    <MemoryRouter initialEntries={["/reregister"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("heading", { name: /confirm your member details/i }),
  ).toBeInTheDocument();
  expect(screen.getByLabelText(/membership period/i)).toHaveValue("2026/2027");
  expect(screen.getByLabelText(/membership period/i)).toHaveAttribute(
    "readonly",
  );
  expect(screen.getByRole("button", { name: "Member" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await user.click(screen.getByRole("button", { name: "Officer" }));

  await user.click(screen.getByRole("button", { name: /continue/i }));
  expect(screen.getByLabelText(/full name/i)).toHaveValue("HIMTI Member");
  await user.click(screen.getByRole("button", { name: /continue/i }));
  expect(screen.getByText("Verified")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: /send verification/i }),
  ).toBeNull();
  await user.click(screen.getByRole("button", { name: /continue/i }));
  expect(screen.getByText("HIMTI position")).toBeInTheDocument();
  expect(screen.getByText("Officer")).toBeInTheDocument();
  // The batch has no field of its own: it is read from the NIM, not the draft.
  expect(screen.getByText("BINUSian batch").nextSibling).toHaveTextContent(
    "26",
  );
  await user.click(
    screen.getByRole("button", { name: /submit reregistration/i }),
  );

  expect(mutate).toHaveBeenCalledWith(
    {
      memberType: "STUDENT",
      institutionType: "BINUS",
      name: "HIMTI Member",
      phoneNumber: "08123456789",
      lineId: "himti-member",
      membershipPosition: "OFFICER",
      universityId: "binus-id",
      regionId: "alam-sutera-id",
      outlookEmail: "member@binus.ac.id",
      studyProgramId: "cs-id",
      nim: "2600000000",
      graduateBatch: "26",
    },
    expect.any(Object),
  );
});

test("sends registered users from the homepage to the dashboard", () => {
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
  });
  renderApp(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("heading", { name: "HIMTI Member" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: /join once/i })).toBeNull();
});

test("does not show the homepage while checking the current account", () => {
  vi.mocked(useCurrentUser).mockReturnValue({
    isPending: true,
    isError: false,
    isSuccess: false,
  } as never);

  renderApp(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByText(/checking your account/i)).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: /join once/i })).toBeNull();
});

test("shows a retryable error when the homepage account check fails", () => {
  vi.mocked(useCurrentUser).mockReturnValue({
    isPending: false,
    isError: true,
    isSuccess: false,
    error: { isAxiosError: true, response: { status: 500 } },
    refetch: vi.fn(),
  } as never);

  renderApp(
    <MemoryRouter initialEntries={["/"]}>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByText(/account could not be loaded/i)).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: /join once/i })).toBeNull();
});

test("switches accounts from initial registration", async () => {
  const user = userEvent.setup();
  renderApp(
    <MemoryRouter initialEntries={["/register"]}>
      <App />
    </MemoryRouter>,
  );

  await user.click(screen.getByRole("button", { name: /switch account/i }));

  await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
  expect(await screen.findByText("Continue with Google")).toBeInTheDocument();
});

test("keeps registration open when switching accounts fails", async () => {
  const user = userEvent.setup();
  vi.mocked(signOut).mockRejectedValueOnce(new Error("sign out failed"));
  renderApp(
    <MemoryRouter initialEntries={["/register"]}>
      <App />
    </MemoryRouter>,
  );

  await user.click(screen.getByRole("button", { name: /switch account/i }));

  expect(
    await screen.findByText(/could not switch accounts/i),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("heading", { name: /tell us about yourself/i }),
  ).toBeInTheDocument();
});

test("logs out from the dashboard", async () => {
  const user = userEvent.setup();
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
  });
  vi.mocked(useSession).mockReturnValue({
    data: {
      user: { id: "user-1", name: "HIMTI Member", email: "member@example.com" },
      session: { id: "session-1", expiresAt: "2027-01-01" },
    },
    isPending: false,
    isError: false,
  } as never);
  renderApp(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>,
  );

  await user.click(screen.getByRole("button", { name: /logout/i }));
  await waitFor(() => expect(signOut).toHaveBeenCalledOnce());
});

test("incomplete users can edit event registration institution fields", () => {
  mockProfile({
    institutionType: "BINUS",
  });
  vi.mocked(useUserRegistrationOptions).mockReturnValue({
    data: {
      universities: [{ id: "binus-id", name: "BINUS University" }],
      studyPrograms: [{ id: "cs-id", name: "Computer Science" }],
      binusRegions: [{ id: "alam-sutera-id", name: "Alam Sutera" }],
    },
    isPending: false,
  } as never);
  renderApp(
    <MemoryRouter initialEntries={["/profile/edit"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("heading", { name: /edit registration profile/i }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "BINUS" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // BINUS is the only university on this path, so it is not asked.
  expect(screen.queryByLabelText("University")).toBeNull();
  expect(screen.getByLabelText("Study program")).toBeInTheDocument();
  expect(screen.getByLabelText("Region")).toBeInTheDocument();
  expect(screen.getByLabelText("NIM")).toBeInTheDocument();
  expect(screen.getByLabelText(/google email/i)).toBeDisabled();
});

test("sends completed users from registration to the dashboard", () => {
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
  });
  renderApp(
    <MemoryRouter initialEntries={["/register"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("heading", { name: "HIMTI Member" }),
  ).toBeInTheDocument();
});

test("sends incomplete users from the dashboard to registration", () => {
  renderApp(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    screen.getByRole("heading", { name: /tell us about yourself/i }),
  ).toBeInTheDocument();
});

test("routes completed Google sign-ins to the dashboard", async () => {
  mockProfile({
    registrationCompleted: true,
    registrationCompletedAt: "2026-07-21T00:00:00.000Z",
  });
  renderApp(
    <MemoryRouter initialEntries={["/auth/callback"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    await screen.findByRole("heading", { name: "HIMTI Member" }),
  ).toBeInTheDocument();
});

test("routes incomplete Google sign-ins to registration", async () => {
  renderApp(
    <MemoryRouter initialEntries={["/auth/callback"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    await screen.findByRole("heading", { name: /tell us about yourself/i }),
  ).toBeInTheDocument();
});

test("sends unauthenticated users to Google login", () => {
  vi.mocked(useCurrentUser).mockReturnValue({
    isPending: false,
    isError: true,
    isSuccess: false,
    error: { isAxiosError: true, response: { status: 401 } },
  } as never);
  renderApp(
    <MemoryRouter initialEntries={["/register"]}>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByText("Continue with Google")).toBeInTheDocument();
});

test("shows Google sign-in failure and enables retry", async () => {
  vi.mocked(signInWithGoogle).mockRejectedValueOnce({
    message: "Google authentication unavailable",
  });
  renderApp(
    <MemoryRouter initialEntries={["/login"]}>
      <App />
    </MemoryRouter>,
  );
  await userEvent.click(
    await screen.findByRole("button", { name: "Continue with Google" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Google authentication unavailable",
  );
  expect(
    screen.getByRole("button", { name: "Continue with Google" }),
  ).toBeEnabled();
});

test("shows a retryable account error instead of logging in on server failure", () => {
  vi.mocked(useCurrentUser).mockReturnValue({
    isPending: false,
    isError: true,
    isSuccess: false,
    error: { isAxiosError: true, response: { status: 500 } },
    refetch: vi.fn(),
  } as never);
  renderApp(
    <MemoryRouter initialEntries={["/register"]}>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByText(/account could not be loaded/i)).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /try again/i }),
  ).toBeInTheDocument();
  expect(screen.queryByText("Continue with Google")).toBeNull();
});

test("does not trust a successful verification status without a token", () => {
  renderApp(
    <MemoryRouter initialEntries={["/verify-outlook?status=success"]}>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByText(/link unavailable/i)).toBeInTheDocument();
});

test("verifies an Outlook token once and shows success", async () => {
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { msg: "success" } });

  renderApp(
    <StrictMode>
      <MemoryRouter
        initialEntries={["/verify-outlook?token=success-token&flow=reregister"]}
      >
        <App />
      </MemoryRouter>
    </StrictMode>,
  );

  expect(await screen.findByText(/email confirmed/i)).toBeInTheDocument();
  expect(apiClient.get).toHaveBeenCalledTimes(1);
  expect(apiClient.get).toHaveBeenCalledWith("/api/user/binus-email/verify", {
    params: { token: "success-token" },
  });
  expect(
    await screen.findByRole("link", { name: /return to profile/i }),
  ).toHaveAttribute("href", "/profile/edit");
});

test.each(["reregister-token", "reregister-expired-token"])(
  "returns %s to the re-registration that asked for it",
  async (token) => {
    if (token.includes("expired"))
      vi.mocked(apiClient.get).mockRejectedValueOnce({
        isAxiosError: true,
        response: { status: 400 },
      });
    writeRegistrationDraft(
      {
        userId: profile.id,
        mode: "reregister",
        membershipPeriodId: "period-2",
      },
      {
        step: 2,
        data: {} as never,
        verificationSentFor: "member@binus.ac.id",
      },
    );
    renderApp(
      <MemoryRouter
        initialEntries={[`/verify-outlook?token=${token}&flow=reregister`]}
      >
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("link", { name: "Return to reregistration" }),
    ).toHaveAttribute("href", "/reregister");
  },
);

test("defaults unknown verification flows to initial registration", async () => {
  vi.mocked(apiClient.get).mockResolvedValueOnce({ data: { msg: "success" } });

  renderApp(
    <MemoryRouter
      initialEntries={[
        "/verify-outlook?token=unknown-flow-token&flow=https://evil.example",
      ]}
    >
      <App />
    </MemoryRouter>,
  );

  expect(await screen.findByText(/email confirmed/i)).toBeInTheDocument();
  expect(
    await screen.findByRole("link", { name: /return to registration/i }),
  ).toHaveAttribute("href", "/register");
});

test("shows an invalid state for a rejected Outlook token", async () => {
  vi.mocked(apiClient.get).mockRejectedValueOnce({
    isAxiosError: true,
    response: { status: 400 },
  });

  renderApp(
    <MemoryRouter
      initialEntries={["/verify-outlook?token=invalid-token&flow=reregister"]}
    >
      <App />
    </MemoryRouter>,
  );

  expect(await screen.findByText(/link unavailable/i)).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: /return to profile/i }),
  ).toHaveAttribute("href", "/profile/edit");
});

test("shows a retry option for a temporary verification failure", async () => {
  vi.mocked(apiClient.get).mockRejectedValueOnce(new Error("Network error"));

  renderApp(
    <MemoryRouter initialEntries={["/verify-outlook?token=network-token"]}>
      <App />
    </MemoryRouter>,
  );

  expect(
    await screen.findByText(/verification unavailable/i),
  ).toBeInTheDocument();
  expect(screen.getByText("Try again")).toBeInTheDocument();
});

test("restores a registration draft and reports an unverified BINUS email", async () => {
  const user = userEvent.setup();
  vi.mocked(apiClient.get).mockResolvedValue({
    data: { ...profile, outlookEmailVerified: false },
  });
  writeRegistrationDraft(
    {
      userId: profile.id,
      mode: "register",
      membershipPeriodId: "period-1",
    },
    {
      step: 2,
      data: {
        userType: "Student",
        institutionType: "BINUS",
        membershipPosition: "Member",
        name: "Draft Member",
        phone: "08123456789",
        personalEmail: profile.email,
        lineId: "draft-member",
        nim: "2600000000",
        batch: "28",
        binusEmail: "member@binus.ac.id",
        region: "",
        major: "",
        university: "",
        institution: "",
        department: "",
        affiliation: "",
      },
      verificationSentFor: "member@binus.ac.id",
    },
  );

  renderApp(
    <MemoryRouter initialEntries={["/register"]}>
      <App />
    </MemoryRouter>,
  );

  expect(await screen.findByLabelText(/^nim/i)).toHaveValue("2600000000");
  await user.click(
    screen.getByRole("button", { name: /check verification status/i }),
  );

  expect(
    await screen.findByText(/has not been verified yet/i),
  ).toBeInTheDocument();
  expect(apiClient.get).toHaveBeenCalledWith("/api/user/me");
});

test("returns a restored review draft to its first invalid step", async () => {
  writeRegistrationDraft(
    { userId: profile.id, mode: "register", membershipPeriodId: "period-1" },
    {
      step: 3,
      data: {
        userType: "Student",
        institutionType: "Non-BINUS",
        membershipPosition: "Member",
        name: "Draft Member",
        phone: "  ",
        personalEmail: profile.email,
        lineId: "",
        nim: "2600000000",
        batch: "",
        binusEmail: "",
        region: "",
        major: "Computer Science",
        university: "Example University",
        institution: "",
        department: "",
        affiliation: "",
      },
      verificationSentFor: null,
    },
  );
  renderApp(
    <MemoryRouter initialEntries={["/register"]}>
      <App />
    </MemoryRouter>,
  );
  expect(
    await screen.findByRole("heading", { name: "Personal information" }),
  ).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /continue/i }));
  expect(screen.getByLabelText(/whatsapp number/i)).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  expect(document.getElementById("phone-error")).toHaveTextContent(
    "WhatsApp number is required",
  );
  expect(
    screen.queryByRole("button", { name: /submit registration/i }),
  ).not.toBeInTheDocument();
});

test("shows BINUS verification and clears institution details when the path changes", async () => {
  const user = userEvent.setup();
  renderApp(
    <MemoryRouter initialEntries={["/register"]}>
      <App />
    </MemoryRouter>,
  );

  await user.click(screen.getByRole("button", { name: "Student" }));
  await user.click(screen.getByRole("button", { name: "BINUS" }));
  await user.click(screen.getByRole("button", { name: /continue/i }));
  await user.clear(screen.getByLabelText(/full name/i));
  await user.type(screen.getByLabelText(/full name/i), "HIMTI Member");
  await user.type(screen.getByLabelText(/whatsapp number/i), "08123456789");
  expect(screen.getByLabelText(/google email/i)).toHaveAttribute("readonly");
  await user.type(screen.getByLabelText(/line id/i), "himti-member");
  await user.click(screen.getByRole("button", { name: /continue/i }));

  expect(screen.getByLabelText(/binus major/i).tagName).toBe("SELECT");
  expect(screen.getByText(/verify your binus email/i)).toBeInTheDocument();
  await user.type(screen.getByLabelText(/^nim/i), "2600000000");
  await user.click(screen.getByRole("button", { name: /back/i }));
  await user.click(screen.getByRole("button", { name: /back/i }));
  await user.click(screen.getByRole("button", { name: "Lecturer" }));
  expect(screen.queryByRole("button", { name: "Staff" })).toBeNull();
  await user.click(screen.getByRole("button", { name: /continue/i }));

  expect(screen.getByLabelText(/full name/i)).toHaveValue("HIMTI Member");
  expect(
    screen.getByText(/institution details were cleared/i),
  ).toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: /back/i }));
  await user.click(screen.getByRole("button", { name: "Student" }));
  expect(screen.getByText(/we brought back/i)).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: /continue/i }));
  await user.click(screen.getByRole("button", { name: /continue/i }));
  expect(screen.getByLabelText(/^nim/i)).toHaveValue("2600000000");
});
