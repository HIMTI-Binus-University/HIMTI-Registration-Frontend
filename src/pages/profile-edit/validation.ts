import { phoneError } from "./phone";
import type { ProfileFormData } from "./payload";

export type ProfileFormState = Omit<ProfileFormData, "institutionType"> & {
  institutionType: ProfileFormData["institutionType"] | "";
};
export type ProfileFieldErrors = Partial<
  Record<keyof ProfileFormState, string>
>;

export function validateProfile(data: ProfileFormState): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};
  const required = (key: keyof ProfileFormState, label: string) => {
    const value = (data[key] ?? "").trim();
    if (!value) errors[key] = `${label} is required`;
    else if (value.length > 255)
      errors[key] = `${label} must be 255 characters or fewer`;
  };

  required("name", "Full name");
  const phone = phoneError(data.phoneNumber);
  if (phone) errors.phoneNumber = phone;
  if (data.lineId.trim().length > 50)
    errors.lineId = "LINE ID must be 50 characters or fewer";

  const student = data.memberType !== "LECTURER" && data.memberType !== "OTHER";
  if (!data.institutionType)
    errors.institutionType = "Choose BINUS or Non-BINUS";
  else if (data.institutionType === "BINUS") {
    if (student && !data.studyProgramId)
      errors.studyProgramId = "Choose a study program";
    if (!data.regionId) errors.regionId = "Choose a region";
    if (student && !/^[1-9][0-9]{9}$/.test(data.nim.trim()))
      errors.nim = "NIM must be 10 digits and cannot start with zero";
  } else {
    required("universityName", "University or institution");
    if (student) required("studyProgramName", "Study program");
  }
  if (data.memberType === "LECTURER") required("department", "Department");
  if (data.memberType === "OTHER") required("affiliation", "Affiliation");
  return errors;
}
