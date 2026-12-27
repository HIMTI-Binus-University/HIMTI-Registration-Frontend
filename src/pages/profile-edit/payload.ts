import type { UpdateCurrentUserProfilePayload } from "@/api/users/queries";
import { normalizePhone } from "./phone";

export type ProfileFormData = {
  memberType?: "STUDENT" | "LECTURER" | "OTHER" | null;
  institutionType: "BINUS" | "NON_BINUS";
  name: string;
  phoneNumber: string;
  lineId: string;
  universityId: string;
  studyProgramId: string;
  regionId: string;
  nim: string;
  universityName: string;
  studyProgramName: string;
  department?: string;
  affiliation?: string;
};

export function buildProfilePayload(
  data: ProfileFormData,
  binusUniversityId?: string,
): UpdateCurrentUserProfilePayload {
  const contact = {
    name: data.name,
    phoneNumber: normalizePhone(data.phoneNumber),
    lineId: data.lineId,
  };
  const binus = {
    ...contact,
    institutionType: "BINUS" as const,
    universityId: binusUniversityId ?? data.universityId,
    regionId: data.regionId,
  };
  const nonBinus = {
    ...contact,
    institutionType: "NON_BINUS" as const,
    universityName: data.universityName,
  };
  const isBinus = data.institutionType === "BINUS";

  if (data.memberType === "LECTURER") {
    const role = {
      memberType: "LECTURER" as const,
      department: data.department ?? "",
    };
    return isBinus ? { ...binus, ...role } : { ...nonBinus, ...role };
  }
  if (data.memberType === "OTHER") {
    const role = {
      memberType: "OTHER" as const,
      affiliation: data.affiliation ?? "",
    };
    return isBinus ? { ...binus, ...role } : { ...nonBinus, ...role };
  }
  // Student requests carry no memberType, so they also work on a backend that does not know it yet.
  return isBinus
    ? { ...binus, studyProgramId: data.studyProgramId, nim: data.nim }
    : { ...nonBinus, studyProgramName: data.studyProgramName };
}
