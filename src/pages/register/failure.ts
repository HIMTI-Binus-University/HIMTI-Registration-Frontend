import axios from "axios";
import { parseApiError } from "@/api/api-error";
import type { RegistrationData } from "./payload";
import type { RegistrationErrors } from "./validation";

export type RegistrationFailure = {
  message: string;
  fields: RegistrationErrors;
  /** A link that gets the person moving again when retrying cannot help. */
  action?: "sign-in" | "dashboard";
};

const fieldNames: Record<string, keyof RegistrationData> = {
  memberType: "userType",
  institutionType: "institutionType",
  membershipPosition: "membershipPosition",
  name: "name",
  phoneNumber: "phone",
  lineId: "lineId",
  outlookEmail: "binusEmail",
  email: "binusEmail",
  regionId: "region",
  studyProgramId: "major",
  studyProgramName: "major",
  graduateBatch: "nim",
  nim: "nim",
  department: "department",
  affiliation: "affiliation",
};

const knownMessages: Record<
  string,
  Partial<RegistrationFailure> & { message: string }
> = {
  "The Outlook email must be verified for the current user": {
    message:
      "Verify your BINUS email again. Send a new link, open it, then check the status.",
    fields: {
      binusEmail:
        "Verify your BINUS email again. Send a new link, open it, then check the status.",
    },
  },
  "Active BINUS region is required": {
    message: "That BINUS region is no longer available. Choose another one.",
    fields: {
      region: "That BINUS region is no longer available. Choose another one.",
    },
  },
  "Active study program is required": {
    message: "That BINUS major is no longer available. Choose another one.",
    fields: {
      major: "That BINUS major is no longer available. Choose another one.",
    },
  },
  "Active BINUS university is required": {
    message:
      "BINUS sign-ups are unavailable right now. Try again later or contact HIMTI.",
  },
  "Registration has already been completed": {
    message: "Your registration is already complete. Open your dashboard.",
    action: "dashboard",
  },
  "No active membership period is available": {
    message:
      "Registration is closed because no membership period is active. Your answers are kept for 24 hours. Try again later or contact HIMTI.",
  },
  "Re-registration is not currently available": {
    message:
      "Reregistration is closed for now. Go to your dashboard to see your membership.",
    action: "dashboard",
  },
  "The active membership period changed": {
    message: "The membership period just changed. Submit again to continue.",
  },
};

// The profile endpoints answer with { errors: { phoneNumber: { _errors: ["..."] } } }.
function nestedFieldErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error)) return {};
  const errors: unknown = error.response?.data?.errors;
  if (!errors || typeof errors !== "object") return {};
  return Object.fromEntries(
    Object.entries(errors).flatMap(([key, value]) => {
      const message: unknown = value?._errors?.[0];
      return typeof message === "string" ? [[key, message]] : [];
    }),
  );
}

/** Says what went wrong and what to do next. `couldNot` completes "We could not ...". */
export function describeFailure(
  error: unknown,
  couldNot: string,
  userType: RegistrationData["userType"] = "",
): RegistrationFailure {
  const response = axios.isAxiosError(error) ? error.response : undefined;
  const body = parseApiError(error);
  const known = knownMessages[body.message];
  if (known) return { fields: {}, ...known };
  if (axios.isAxiosError(error) && !response)
    return {
      message: `We could not ${couldNot} because the connection failed. Check your internet, then try again.`,
      fields: {},
    };
  if (response?.status === 401)
    return {
      message:
        "You have been signed out. Sign in again with the same account to continue. Your answers are kept on this device.",
      fields: {},
      action: "sign-in",
    };
  if (body.code === "ACCOUNT_INACTIVE")
    return {
      message: "This account is not active. Contact HIMTI for help.",
      fields: {},
    };
  if (response?.status === 429)
    return {
      message: `We could not ${couldNot} because there were too many attempts. Wait 10 minutes, then try again.`,
      fields: {},
    };

  const serverFields = { ...nestedFieldErrors(error), ...body.fieldErrors };
  const fields: RegistrationErrors = {};
  for (const [key, message] of Object.entries(serverFields)) {
    const name =
      key === "universityName" || key === "universityId"
        ? userType === "Other"
          ? "institution"
          : "university"
        : fieldNames[key];
    if (name) fields[name] ??= message;
  }
  const first = Object.values(fields)[0] ?? Object.values(serverFields)[0];
  return {
    message:
      first ??
      `We could not ${couldNot} because of a problem on our side. Try again in a few minutes. If it keeps happening, contact HIMTI.`,
    fields,
  };
}
