import type { UserRegistrationOptions } from "@/api/users/queries";
import { normalizeRegistration } from "./normalize";

export type UserType = "Student" | "Lecturer" | "Other";
export type InstitutionType = "BINUS" | "Non-BINUS";
export type MembershipPosition = "Officer" | "Staff" | "Member";
export type MembershipPositionValue = "OFFICER" | "STAFF" | "MEMBER";
export type RegistrationData = {
  userType: UserType | "";
  institutionType: InstitutionType | "";
  membershipPosition: MembershipPosition | "";
  name: string;
  phone: string;
  personalEmail: string;
  lineId: string;
  nim: string;
  batch: string;
  binusEmail: string;
  region: string;
  major: string;
  university: string;
  institution: string;
  department: string;
  affiliation: string;
};

export const resolveBinusUniversity = (options: UserRegistrationOptions) =>
  options.universities.find(
    (university) =>
      university.shortName?.toUpperCase() === "BINUS" ||
      university.name.toUpperCase() === "BINUS UNIVERSITY",
  );

export function buildRegistrationPayload(
  input: RegistrationData,
  options: UserRegistrationOptions,
) {
  const data = normalizeRegistration(input);
  const common = {
    memberType: data.userType.toUpperCase(),
    institutionType: data.institutionType === "BINUS" ? "BINUS" : "NON_BINUS",
    membershipPosition:
      data.membershipPosition.toUpperCase() as MembershipPositionValue,
    name: data.name,
    phoneNumber: data.phone,
    lineId: data.lineId,
  };

  if (data.institutionType === "BINUS") {
    const binusUniversityId = resolveBinusUniversity(options)?.id;
    const binus = {
      ...common,
      universityId: binusUniversityId,
      regionId: data.region,
      outlookEmail: data.binusEmail,
    };
    if (data.userType === "Student")
      return {
        ...binus,
        studyProgramId: data.major,
        nim: data.nim,
        graduateBatch: data.nim.slice(0, 2),
      };
    if (data.userType === "Lecturer")
      return { ...binus, department: data.department };
    return { ...binus, affiliation: data.affiliation };
  }

  const universityName =
    data.userType === "Other" ? data.institution : data.university;
  if (data.userType === "Student")
    return {
      ...common,
      universityName,
      studyProgramName: data.major,
      nim: data.nim,
    };
  if (data.userType === "Lecturer")
    return { ...common, universityName, department: data.department };
  return { ...common, universityName, affiliation: data.affiliation };
}

export type RegistrationPayload = ReturnType<typeof buildRegistrationPayload>;
