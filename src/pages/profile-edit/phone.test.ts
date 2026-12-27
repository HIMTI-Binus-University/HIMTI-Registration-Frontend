import { expect, test } from "vitest";
import { normalizePhone, phoneError } from "./phone";

test.each([
  ["081200000001", "081200000001"],
  ["+62 812-0000-0001", "081200000001"],
  ["62 (812) 0000.0001", "081200000001"],
  ["\u202a+62\u00a0812\u20110000\u20110001\u202c", "081200000001"],
  ["+62 (0)812 0000 0001", "081200000001"],
  ["0812 [0000] 0001", "081200000001"],
  ["+65 8123 4567", "+6581234567"],
])("normalizes %s", (value, expected) => {
  expect(normalizePhone(value)).toBe(expected);
});

test("explains why a phone number cannot be used", () => {
  expect(phoneError("+62 812-0000-0001")).toBeUndefined();
  expect(phoneError("1".repeat(20))).toBeUndefined();
  expect(phoneError(" - ")).toMatch(/required/);
  expect(phoneError("call me")).toMatch(/digits only/);
  expect(phoneError("0000")).toMatch(/all zeros/);
  expect(phoneError("1".repeat(21))).toMatch(/20 digits/);
});
