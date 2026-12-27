import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "@/App";
import apiClient from "@/config/api-client";
import { registrationDraftKey } from "./draft";

// The real page, hooks and guards. Only the network is replaced.
vi.mock("@/config/api-client", () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));

const failWith = (status: number, data: unknown = {}) => ({
  isAxiosError: true,
  response: { status, data },
});
const offline = { isAxiosError: true };

let account: Record<string, unknown>;
let replies: Record<string, () => unknown>;

beforeEach(() => {
  window.localStorage.clear();
  account = {
    id: "user-1",
    name: "Demo Person",
    email: "demo@example.com",
    memberType: null,
    institutionType: null,
    outlookEmail: null,
    outlookEmailVerified: false,
    registrationCompleted: false,
  };
  replies = {
    "/api/user/me": () => account,
    "/api/user/registration-options": () => ({
      data: {
        universities: [{ id: "binus", name: "BINUS University" }],
        binusRegions: [{ id: "region", name: "Alam Sutera" }],
        studyPrograms: [{ id: "major", name: "Computer Science" }],
      },
    }),
    "/api/membership/status": () => ({
      data: {
        currentPeriod: null,
        currentPosition: null,
        availablePeriod: null,
        activePeriod: { id: "period", label: "2026/2027" },
      },
    }),
    "/api/auth/dev-login": () => ({ enabled: false }),
  };
  vi.mocked(apiClient.get).mockImplementation(async (path) => {
    const reply = replies[path];
    if (!reply) throw failWith(404);
    return { data: reply() };
  });
  vi.mocked(apiClient.post).mockReset().mockResolvedValue({ data: {} });
  vi.mocked(apiClient.patch).mockReset().mockResolvedValue({ data: {} });
});
afterEach(cleanup);

const open = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={["/register"]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
const press = (name: string | RegExp) =>
  userEvent.click(screen.getByRole("button", { name }));
const fill = async (label: RegExp, value: string) => {
  const input = screen.getByLabelText(label);
  await userEvent.clear(input);
  if (value) await userEvent.type(input, value);
};
const choosePath = async (person: string, institution: string) => {
  await userEvent.click(await screen.findByRole("button", { name: person }));
  await press(institution);
  await press("Continue");
};
const draftKey = registrationDraftKey({
  userId: "user-1",
  mode: "register",
  membershipPeriodId: "period",
});

test("a pasted number, Enter, a refresh and Back home all keep the sign-up going", async () => {
  const view = open();
  await choosePath("Other", "Non-BINUS");
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "Personal information" }),
    ).toHaveFocus(),
  );

  await userEvent.click(screen.getByLabelText(/whatsapp number/i));
  await userEvent.paste("+62 812-0000-0001");
  await userEvent.tab();
  expect(screen.getByLabelText(/whatsapp number/i)).toHaveValue("081200000001");

  view.unmount();
  open();
  expect(await screen.findByLabelText(/whatsapp number/i)).toHaveValue(
    "081200000001",
  );

  await userEvent.click(screen.getByRole("link", { name: "Back home" }));
  await userEvent.click(
    (await screen.findAllByRole("link", { name: /join himti/i }))[0],
  );
  await userEvent.type(
    await screen.findByLabelText(/whatsapp number/i),
    "{Enter}",
  );
  expect(
    screen.getByRole("heading", { name: "Institution information" }),
  ).toHaveFocus();
});

test("shows what was typed and why it cannot be used", async () => {
  open();
  await choosePath("Student", "BINUS");
  await fill(/whatsapp number/i, "0812 call me");
  await press("Continue");
  expect(screen.getByLabelText(/whatsapp number/i)).toHaveValue("0812callme");
  expect(screen.getByLabelText(/whatsapp number/i)).toHaveAccessibleDescription(
    /digits only/i,
  );
  expect(screen.getByRole("alert")).toHaveFocus();
});

test.each(["/api/user/registration-options", "/api/membership/status"])(
  "a failure of %s offers a retry and keeps the saved answers",
  async (path) => {
    const view = open();
    await choosePath("Student", "Non-BINUS");
    await fill(/whatsapp number/i, "081200000001");
    view.unmount();

    const working = replies[path];
    replies[path] = () => {
      throw failWith(500);
    };
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not load the form's options/i,
    );
    expect(screen.queryByText(/google email/i)).toBeNull();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();

    replies[path] = working;
    await press("Try again");
    expect(await screen.findByLabelText(/whatsapp number/i)).toHaveValue(
      "081200000001",
    );
  },
);

test("switching accounts removes the draft, a failed switch keeps it", async () => {
  open();
  await choosePath("Student", "Non-BINUS");
  expect(window.localStorage.getItem(draftKey)).not.toBeNull();

  vi.mocked(apiClient.post).mockRejectedValueOnce(offline);
  await press("Switch account");
  expect(await screen.findByText(/you are still signed in/i)).toBeVisible();
  expect(window.localStorage.getItem(draftKey)).not.toBeNull();

  await press("Switch account");
  expect(await screen.findByText("Continue with Google")).toBeInTheDocument();
  expect(window.localStorage.getItem(draftKey)).toBeNull();
});

test("the form removes drafts left by another account", async () => {
  const other = draftKey.replace("user-1", "user-2");
  window.localStorage.setItem(other, "{}");
  open();
  await screen.findByRole("button", { name: "Student" });
  expect(window.localStorage.getItem(other)).toBeNull();
});

test("a failed email check keeps the form and says what to do", async () => {
  open();
  await choosePath("Lecturer", "BINUS");
  await fill(/whatsapp number/i, "081200000001");
  await press("Continue");
  await fill(/binus email/i, "demo@binus.edu");
  await press("Send verification link");
  expect(await screen.findByText(/works for 1 hour/i)).toBeInTheDocument();

  replies["/api/user/me"] = () => {
    throw offline;
  };
  await press("Check verification status");
  expect(await screen.findByText(/connection failed/i)).toBeInTheDocument();
  expect(screen.getByLabelText(/binus email/i)).toHaveValue("demo@binus.edu");

  replies["/api/user/me"] = () => {
    throw failWith(401);
  };
  await press("Check verification status");
  expect(
    await screen.findByRole("link", { name: "Sign in again" }),
  ).toHaveAttribute("href", "/login?returnTo=%2Fregister");
});

describe("finishing the form", () => {
  test.each([
    ["Student", "BINUS", { nim: "2600000001", studyProgramId: "major" }],
    ["Lecturer", "BINUS", { department: "Demo text" }],
    ["Other", "BINUS", { affiliation: "Demo text" }],
    ["Student", "Non-BINUS", { nim: "AB-1", studyProgramName: "Demo text" }],
    ["Lecturer", "Non-BINUS", { department: "Demo text" }],
    ["Other", "Non-BINUS", { affiliation: "Demo text" }],
  ])("%s from %s", async (person, institution, expected) => {
    const binus = institution === "BINUS";
    if (binus)
      Object.assign(account, {
        outlookEmail: "demo@binus.ac.id",
        outlookEmailVerified: true,
      });
    open();
    await choosePath(person, institution);
    await fill(/whatsapp number/i, "+62 812 0000 0001");
    await press("Continue");
    if (binus)
      await userEvent.selectOptions(
        screen.getByLabelText(/region/i),
        "Alam Sutera",
      );
    else await fill(/^(university|institution)/i, "Demo University");
    if (person === "Student") {
      await fill(/nim/i, binus ? "2600 000 001" : "AB-1");
      if (binus)
        await userEvent.selectOptions(
          screen.getByLabelText(/major/i),
          "Computer Science",
        );
      else await fill(/major/i, "Demo text");
    } else await fill(/^(department|affiliation)/i, "Demo text");
    await press("Continue");
    await press("Submit registration");

    expect(
      await screen.findByRole("heading", { name: "Welcome to HIMTI." }),
    ).toHaveFocus();
    expect(apiClient.patch).toHaveBeenCalledWith(
      "/api/user/me/complete-profile",
      expect.objectContaining({ phoneNumber: "081200000001", ...expected }),
    );
    expect(window.localStorage.getItem(draftKey)).toBeNull();
  });

  test.each([
    [
      "a rejected field",
      failWith(400, {
        errors: { _errors: [], phoneNumber: { _errors: ["Server says no"] } },
      }),
      /^server says no$/i,
    ],
    ["no connection", offline, /connection failed/i],
    ["a server problem", failWith(500, { msg: "boom" }), /on our side/i],
    ["too many requests", failWith(429, "Too many"), /wait 10 minutes/i],
    [
      "an account that is already done",
      failWith(403, { msg: "Registration has already been completed" }),
      /already complete/i,
    ],
  ])("%s is explained", async (_, error, message) => {
    vi.mocked(apiClient.patch).mockRejectedValue(error);
    open();
    await choosePath("Other", "Non-BINUS");
    await fill(/whatsapp number/i, "081200000001");
    await press("Continue");
    await fill(/^institution/i, "Independent");
    await fill(/affiliation/i, "Demo text");
    await press("Continue");
    await press("Submit registration");
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(message);
    expect(alert).toHaveFocus();
  });
});
