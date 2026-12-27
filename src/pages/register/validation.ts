import type { UserRegistrationOptions } from "@/api/users/queries";
import { normalizeRegistration } from "./normalize";
import { resolveBinusUniversity, type RegistrationData } from "./payload";

export type RegistrationErrors = Partial<
  Record<keyof RegistrationData, string>
>;
export type RegistrationValidation = {
  fields: RegistrationErrors;
  form?: string;
};
export type RegistrationContext = {
  options?: UserRegistrationOptions;
  membershipPeriodAvailable: boolean;
  reregister: boolean;
  emailVerified: boolean;
};

function phoneError(phone: string) {
  if (!phone) return "WhatsApp number is required";
  if (phone.startsWith("+"))
    return "Use a +62 number. For another country, type the digits without the +";
  if (/[^0-9]/.test(phone)) return "Use digits only, for example 081234567890";
  if (/^0*$/.test(phone))
    return "Enter your full WhatsApp number, for example 081234567890";
  if (phone.length > 20)
    return `This number has ${phone.length} digits. Use 20 or fewer`;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const validBinusEmail = (email: string) =>
  email.length <= 100 &&
  emailPattern.test(email) &&
  /@(?:binus\.ac\.id|binus\.edu)$/i.test(email);

export function validateRegistrationStep(
  input: RegistrationData,
  step: number,
  context: RegistrationContext,
): RegistrationValidation {
  const data = normalizeRegistration(input);
  const fields: RegistrationErrors = {};
  let form: string | undefined;
  const required = (
    key: keyof RegistrationData,
    label: string,
    max: number,
  ) => {
    const value = data[key].trim();
    if (!value) fields[key] = `${label} is required`;
    else if (value.length > max)
      fields[key] = `${label} must be ${max} characters or fewer`;
  };
  if (step === 0) {
    if (!["Student", "Lecturer", "Other"].includes(data.userType))
      fields.userType = "Choose a user type";
    if (!["BINUS", "Non-BINUS"].includes(data.institutionType))
      fields.institutionType = "Choose an institution type";
    if (
      context.reregister &&
      !["Officer", "Staff", "Member"].includes(data.membershipPosition)
    )
      fields.membershipPosition = "Choose a HIMTI position";
    if (!context.membershipPeriodAvailable)
      form =
        "Registration is closed because no membership period is active. Try again later or contact HIMTI";
  }
  if (step === 1) {
    required("name", "Full name", 255);
    const phone = phoneError(data.phone);
    if (phone) fields.phone = phone;
    if (
      !emailPattern.test(data.personalEmail.trim()) ||
      data.personalEmail.trim().length > 100
    )
      fields.personalEmail =
        "Your Google email is invalid. Sign in with another account";
    if (data.lineId.trim().length > 50)
      fields.lineId = "LINE ID must be 50 characters or fewer";
  }
  if (step === 2) {
    if (!data.userType || !data.institutionType) {
      form = "Choose your registration path first";
    } else if (data.institutionType === "BINUS") {
      required("binusEmail", "BINUS email", 100);
      if (!fields.binusEmail && !validBinusEmail(data.binusEmail.trim()))
        fields.binusEmail = "Use a valid @binus.ac.id or @binus.edu email";
      else if (!fields.binusEmail && !context.emailVerified)
        fields.binusEmail =
          "Verify your BINUS email first. Send the link, open it, then check the status";
      if (!context.options)
        form = "The form's options could not be loaded. Refresh the page";
      else {
        if (!resolveBinusUniversity(context.options))
          form =
            "BINUS sign-ups are unavailable right now. Try again later or contact HIMTI";
        if (
          !context.options.binusRegions.some(
            (region) => region.id === data.region,
          )
        )
          fields.region = "Choose an available BINUS region";
        if (
          data.userType === "Student" &&
          !context.options.studyPrograms.some(
            (program) => program.id === data.major,
          )
        )
          fields.major = "Choose an available BINUS major";
      }
      if (data.userType === "Student") {
        required("nim", "NIM", 50);
        if (!fields.nim && !/^[1-9][0-9]{9}$/.test(data.nim.trim()))
          fields.nim = /[^0-9]/.test(data.nim)
            ? "Use digits only for your BINUS NIM"
            : data.nim.length !== 10
              ? `A BINUS NIM has 10 digits. This one has ${data.nim.length}`
              : "A BINUS NIM cannot start with zero";
      }
    } else {
      required(
        data.userType === "Other" ? "institution" : "university",
        data.userType === "Other"
          ? "Institution / organization"
          : data.userType === "Lecturer"
            ? "University / institution"
            : "University",
        255,
      );
      if (data.userType === "Student") {
        required("nim", "Student ID / NIM", 50);
        if (!fields.nim && /^0+$/.test(data.nim.trim()))
          fields.nim = "Student ID cannot be all zeros";
        required("major", "Major", 255);
      }
    }
    if (data.userType === "Lecturer")
      required("department", "Department / program", 255);
    if (data.userType === "Other")
      required("affiliation", "Affiliation / role", 255);
  }
  return { fields, form };
}
