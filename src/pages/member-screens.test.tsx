import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "@/App";
import { CrashPage } from "@/components/crash-page";
import apiClient from "@/config/api-client";

vi.mock("@/config/api-client", () => ({
  default: { get: vi.fn(), patch: vi.fn(), post: vi.fn() },
}));

const binus = { id: "uni-1", name: "BINUS University", shortName: "BINUS" };
const program = { id: "prog-1", name: "Computer Science", shortName: "CS" };
const region = { id: "reg-1", name: "Alam Sutera", shortName: "ALSUT" };
const student = {
  id: "user-1",
  name: "Alya Example",
  email: "alya@example.com",
  memberType: "STUDENT",
  institutionType: "BINUS",
  universityName: null as string | null,
  studyProgramName: null as string | null,
  department: null as string | null,
  affiliation: null as string | null,
  outlookEmail: "alya@binus.ac.id",
  outlookEmailVerified: true,
  nim: "2700000001",
  phoneNumber: "081200000001",
  lineId: "alya",
  universityId: "uni-1",
  studyProgramId: "prog-1",
  regionId: "reg-1",
  university: binus,
  studyProgram: program,
  region,
  registrationCompleted: true,
};
const withoutStudy = { nim: null, studyProgramId: null, studyProgram: null };
const nonBinus = {
  institutionType: "NON_BINUS",
  outlookEmail: null,
  outlookEmailVerified: false,
  universityId: null,
  university: null,
  regionId: null,
  region: null,
  studyProgramId: null,
  studyProgram: null,
  universityName: "Example Institute",
};
const lecturer = {
  ...withoutStudy,
  memberType: "LECTURER",
  department: "Informatics",
};
const other = { ...withoutStudy, memberType: "OTHER", affiliation: "Mentor" };
const period = { id: "p1", label: "2026/2027" };

const httpError = (status: number, message = "Internal server error") =>
  Object.assign(new Error(message), {
    isAxiosError: true,
    response: { status, data: { message, msg: message } },
  });

let replies: Record<string, unknown>;
beforeEach(() => {
  sessionStorage.clear();
  replies = {
    "/api/user/me": student,
    "/api/user/registration-options": {
      data: {
        universities: [binus],
        studyPrograms: [program],
        binusRegions: [region],
      },
    },
    "/api/membership/status": {
      data: { currentPeriod: period, availablePeriod: null },
    },
    "/api/membership/resources": { data: { period, resources: [] } },
    "/api/events": { data: [] },
    "/api/auth/get-session": null,
  };
  vi.mocked(apiClient.get).mockImplementation((path) => {
    const reply = replies[path];
    return reply instanceof Error
      ? Promise.reject(reply)
      : Promise.resolve({ data: reply });
  });
  vi.mocked(apiClient.patch).mockReset().mockResolvedValue({ data: {} });
});
afterEach(cleanup);

function open(path: string) {
  const router = createMemoryRouter(
    [{ path: "*", element: <App />, errorElement: <CrashPage /> }],
    { initialEntries: [path] },
  );
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}
const saveButton = () => screen.findByRole("button", { name: /save profile/i });
const waitUntilReady = async () =>
  waitFor(async () => expect(await saveButton()).toBeEnabled());

const contact = {
  name: "Alya Example",
  phoneNumber: "081200000009",
  lineId: "alya",
};
const binusPath = {
  institutionType: "BINUS",
  universityId: "uni-1",
  regionId: "reg-1",
};
const nonBinusPath = {
  institutionType: "NON_BINUS",
  universityName: "Example Institute",
};

test.each([
  [
    "BINUS student",
    {},
    { ...binusPath, studyProgramId: "prog-1", nim: "2700000001" },
  ],
  [
    "non-BINUS student",
    { ...nonBinus, studyProgramName: "Data Science" },
    { ...nonBinusPath, studyProgramName: "Data Science" },
  ],
  [
    "BINUS lecturer",
    lecturer,
    { ...binusPath, memberType: "LECTURER", department: "Informatics" },
  ],
  [
    "non-BINUS lecturer",
    { ...nonBinus, ...lecturer },
    { ...nonBinusPath, memberType: "LECTURER", department: "Informatics" },
  ],
  [
    "BINUS other member",
    other,
    { ...binusPath, memberType: "OTHER", affiliation: "Mentor" },
  ],
  [
    "non-BINUS other member",
    { ...nonBinus, ...other },
    { ...nonBinusPath, memberType: "OTHER", affiliation: "Mentor" },
  ],
])("%s saves a phone number change", async (_name, profile, expected) => {
  const user = userEvent.setup();
  replies["/api/user/me"] = { ...student, ...profile };
  open("/profile/edit");
  await waitUntilReady();

  const phone = screen.getByLabelText(/phone number/i);
  await user.clear(phone);
  await user.type(phone, "+62 812-0000-0009");
  await user.click(await saveButton());

  expect(
    await screen.findByRole("heading", { name: "Profile updated" }),
  ).toHaveFocus();
  expect(apiClient.patch).toHaveBeenCalledExactlyOnceWith("/api/user/me", {
    ...contact,
    ...expected,
  });
});

test("lecturers and other members are not asked for a study program or NIM", async () => {
  replies["/api/user/me"] = { ...student, ...lecturer };
  open("/profile/edit");
  await waitUntilReady();
  expect(screen.getByLabelText(/department/i)).toHaveValue("Informatics");
  expect(screen.queryByLabelText("Study program")).toBeNull();
  expect(screen.queryByLabelText("NIM")).toBeNull();
});

test("explains invalid fields and moves to the first one", async () => {
  const user = userEvent.setup();
  open("/profile/edit");
  await waitUntilReady();
  await user.clear(screen.getByLabelText("Full name"));
  await user.clear(screen.getByLabelText(/phone number/i));
  await user.type(screen.getByLabelText(/phone number/i), "+65 8123 4567");
  await user.click(await saveButton());

  expect(screen.getByLabelText("Full name")).toHaveFocus();
  expect(screen.getByText("Full name is required")).toBeInTheDocument();
  expect(screen.getByLabelText(/phone number/i)).toHaveAccessibleDescription(
    /digits only/i,
  );
  expect(apiClient.patch).not.toHaveBeenCalled();
});

test("a retired region has to be chosen again", async () => {
  const user = userEvent.setup();
  replies["/api/user/me"] = {
    ...student,
    ...lecturer,
    regionId: "old",
    region: { id: "old", name: "Old campus" },
  };
  open("/profile/edit");
  await waitUntilReady();
  await user.click(await saveButton());
  expect(screen.getByLabelText("Region")).toHaveFocus();
  expect(screen.getByText("Choose a region")).toBeInTheDocument();
  expect(apiClient.patch).not.toHaveBeenCalled();
});

test("a phone number can still be saved when the lists cannot load", async () => {
  const user = userEvent.setup();
  replies["/api/user/registration-options"] = httpError(500);
  open("/profile/edit");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    /lists could not be loaded/i,
  );
  expect(screen.getByLabelText("Region")).toHaveDisplayValue("Alam Sutera");
  await user.click(await saveButton());
  await screen.findByRole("heading", { name: "Profile updated" });
  expect(apiClient.patch).toHaveBeenCalledWith(
    "/api/user/me",
    expect.objectContaining({ universityId: "uni-1", regionId: "reg-1" }),
  );
});

test("a failed save keeps the form and says so in plain words", async () => {
  const user = userEvent.setup();
  vi.mocked(apiClient.patch).mockRejectedValue(httpError(500));
  open("/profile/edit");
  await waitUntilReady();
  await user.click(await saveButton());
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Your profile could not be saved. Please try again.",
  );
  expect(screen.getByLabelText("Full name")).toHaveValue("Alya Example");
});

test("a failed verification check keeps unsaved changes", async () => {
  const user = userEvent.setup();
  vi.mocked(apiClient.post).mockResolvedValue({ data: {} });
  replies["/api/user/me"] = { ...student, outlookEmailVerified: false };
  open("/profile/edit");
  await waitUntilReady();
  await user.type(screen.getByLabelText("Full name"), " Updated");
  await user.click(screen.getByRole("button", { name: /send verification/i }));
  await user.click(
    await screen.findByRole("button", { name: /check status/i }),
  );
  expect(await screen.findByText(/not verified yet/i)).toBeInTheDocument();

  replies["/api/user/me"] = httpError(500);
  await user.click(screen.getByRole("button", { name: /check status/i }));
  expect(
    await screen.findByText(/status could not be checked/i),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Full name")).toHaveValue(
    "Alya Example Updated",
  );
});

test.each([
  ["student", {}, "Study program", "Computer Science"],
  [
    "non-BINUS student",
    { ...nonBinus, studyProgramName: "Data Science" },
    "Study program",
    "Data Science",
  ],
  ["lecturer", lecturer, "Department", "Informatics"],
  ["other member", other, "Affiliation", "Mentor"],
])("dashboard describes a %s", async (_name, profile, label, value) => {
  replies["/api/user/me"] = { ...student, ...profile };
  open("/dashboard");
  expect(
    await screen.findByText(`HIMTI member · ${value}`),
  ).toBeInTheDocument();
  expect(screen.getByText(label).nextElementSibling).toHaveTextContent(value);
});

test("a member without a period sees a calm note instead of an error", async () => {
  replies["/api/membership/resources"] = httpError(
    404,
    "membership_period_not_assigned",
  );
  open("/dashboard");
  expect(
    await screen.findByText(/not in a member period yet/i),
  ).toBeInTheDocument();
  expect(screen.queryByRole("alert")).toBeNull();
});

test("failed dashboard loads can be retried", async () => {
  const user = userEvent.setup();
  replies["/api/membership/resources"] = httpError(500);
  replies["/api/membership/status"] = httpError(500);
  open("/dashboard");
  await screen.findByText(/membership status could not be loaded/i);
  await screen.findByText(/member resources could not be loaded/i);
  replies["/api/membership/resources"] = { data: { period, resources: [] } };
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(
    await screen.findByText(/no member resources have been published/i),
  ).toBeInTheDocument();
});

test("an unexpected error shows a page with a way back", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  replies["/api/user/me"] = { ...student, name: null };
  open("/dashboard");
  expect(
    await screen.findByRole("heading", { name: "This page stopped working" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Back to home" })).toHaveAttribute(
    "href",
    "/",
  );
  log.mockRestore();
});

test("the home page shows its content while photos are still loading", async () => {
  replies["/api/user/me"] = httpError(401);
  open("/");
  expect(
    await screen.findByRole("heading", { name: /join once/i }),
  ).toBeInTheDocument();
  expect(screen.queryByText(/preparing/i)).toBeNull();
  expect(document.querySelector("[aria-busy=true]")).toBeNull();
});

test("the sign-in error page offers a retry and explains a failed one", async () => {
  const user = userEvent.setup();
  vi.mocked(apiClient.post).mockRejectedValue(httpError(500));
  open("/auth/error");
  expect(
    screen.getByRole("link", { name: /himti binus registrations home/i }),
  ).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not start sign-in",
  );
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
});
