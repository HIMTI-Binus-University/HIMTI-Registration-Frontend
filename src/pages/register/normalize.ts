import type { RegistrationData } from "./payload";

// Spaces, dashes, dots, brackets, and the invisible marks phones add to copied numbers.
const separators = /[\s\p{Pd}\p{Cf}\u2212.()[\]]/gu;

/** Turns "+62 (812) 345-678" into "0812345678". Anything unusable is kept, so the form can say why. */
export const normalizePhone = (value: string) =>
  value.replace(separators, "").replace(/^\+?62(?:0(?=\d))?/, "0");

export const normalizeBinusNim = (value: string) =>
  value.replace(separators, "");

/** The value as it will be sent. Used when leaving a field, checking a step, and submitting. */
export function normalizeField(
  name: keyof RegistrationData,
  value: string,
  institutionType: RegistrationData["institutionType"],
) {
  if (name === "phone") return normalizePhone(value);
  if (name === "nim" && institutionType === "BINUS")
    return normalizeBinusNim(value);
  if (name === "binusEmail") return value.trim().toLowerCase();
  return value.trim();
}

export function normalizeRegistration(
  data: RegistrationData,
): RegistrationData {
  const next = { ...data };
  for (const key of [
    "name",
    "phone",
    "lineId",
    "nim",
    "binusEmail",
    "university",
    "institution",
    "department",
    "affiliation",
    "major",
  ] as const)
    next[key] = normalizeField(key, data[key], data.institutionType);
  next.batch = /^\d{2}/.test(next.nim) ? next.nim.slice(0, 2) : "";
  return next;
}
