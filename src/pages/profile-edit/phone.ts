/** Turns common ways of writing a phone number into the digits the backend accepts: "+62 (812) 000-0001" becomes "08120000001". */
export const normalizePhone = (value: string) =>
  value
    // Spaces, dashes, dots, brackets, and the invisible characters that come along when pasting.
    .replace(/[\s\p{Pd}\p{Cf}\u2212.()[\]]/gu, "")
    // Some people keep the local zero after the country code: +62 0812...
    .replace(/^\+?62(?:0(?=\d))?/, "0");

export function phoneError(value: string): string | undefined {
  const digits = normalizePhone(value);
  if (!digits) return "Phone number is required";
  if (!/^[0-9]+$/.test(digits))
    return "Use digits only, such as 081234567890 or +62 812 3456 7890";
  if (!/[1-9]/.test(digits)) return "Phone number cannot be all zeros";
  if (digits.length > 20) return "Phone number must be 20 digits or fewer";
}
