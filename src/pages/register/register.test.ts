import { describe, expect, test } from "vitest";
import {
  buildRegistrationPayload,
  type RegistrationData,
} from "@/pages/register/payload";
import type { UserRegistrationOptions } from "@/api/users/queries";
import { normalizePhone } from "./normalize";
import { validateRegistrationStep } from "./validation";

const options: UserRegistrationOptions = {
  universities: [{ id: "binus-id", name: "BINUS University" }],
  studyPrograms: [{ id: "cs-id", name: "Computer Science" }],
  binusRegions: [{ id: "alam-sutera-id", name: "Alam Sutera" }],
};

const base: RegistrationData = {
  userType: "Student",
  institutionType: "BINUS",
  membershipPosition: "Staff",
  name: "HIMTI Member",
  phone: "08123456789",
  personalEmail: "google@example.com",
  lineId: "himti-member",
  nim: "2600000000",
  batch: "28",
  binusEmail: "member@binus.ac.id",
  region: "alam-sutera-id",
  major: "cs-id",
  university: "Example University",
  institution: "Example Organization",
  department: "Computer Science",
  affiliation: "Community member",
};

const common = {
  name: "HIMTI Member",
  phoneNumber: "08123456789",
  lineId: "himti-member",
  membershipPosition: "STAFF",
};

describe("registration payloads", () => {
  test.each([
    [
      "BINUS student",
      { userType: "Student", institutionType: "BINUS" },
      {
        ...common,
        memberType: "STUDENT",
        institutionType: "BINUS",
        universityId: "binus-id",
        regionId: "alam-sutera-id",
        outlookEmail: "member@binus.ac.id",
        studyProgramId: "cs-id",
        nim: "2600000000",
        graduateBatch: "26",
      },
    ],
    [
      "BINUS lecturer",
      { userType: "Lecturer", institutionType: "BINUS" },
      {
        ...common,
        memberType: "LECTURER",
        institutionType: "BINUS",
        universityId: "binus-id",
        regionId: "alam-sutera-id",
        outlookEmail: "member@binus.ac.id",
        department: "Computer Science",
      },
    ],
    [
      "BINUS other member",
      { userType: "Other", institutionType: "BINUS" },
      {
        ...common,
        memberType: "OTHER",
        institutionType: "BINUS",
        universityId: "binus-id",
        regionId: "alam-sutera-id",
        outlookEmail: "member@binus.ac.id",
        affiliation: "Community member",
      },
    ],
    [
      "non-BINUS student",
      {
        userType: "Student",
        institutionType: "Non-BINUS",
        major: "Computer Science",
      },
      {
        ...common,
        memberType: "STUDENT",
        institutionType: "NON_BINUS",
        universityName: "Example University",
        studyProgramName: "Computer Science",
        nim: "2600000000",
      },
    ],
    [
      "non-BINUS lecturer",
      { userType: "Lecturer", institutionType: "Non-BINUS" },
      {
        ...common,
        memberType: "LECTURER",
        institutionType: "NON_BINUS",
        universityName: "Example University",
        department: "Computer Science",
      },
    ],
    [
      "non-BINUS other member",
      { userType: "Other", institutionType: "Non-BINUS" },
      {
        ...common,
        memberType: "OTHER",
        institutionType: "NON_BINUS",
        universityName: "Example Organization",
        affiliation: "Community member",
      },
    ],
  ])("builds the %s contract", (_, path, expected) => {
    expect(
      buildRegistrationPayload(
        { ...base, ...(path as Partial<RegistrationData>) },
        options,
      ),
    ).toEqual(expected);
  });
});

describe("phone numbers", () => {
  test.each([
    ["+62 812-0000-0001", "081200000001"],
    ["62812.0000.0001", "081200000001"],
    ["+62 (0)812 0000 0001", "081200000001"],
    ["(0812) 0000\u20110001", "081200000001"],
    ["\u202a+62\u00a0812\u20130000\u20130001\u202c", "081200000001"],
    ["081200000001", "081200000001"],
    ["+65 8123 4567", "+6581234567"],
    ["0812 abc", "0812abc"],
  ])("reads %s as %s", (typed, expected) => {
    expect(normalizePhone(typed)).toBe(expected);
  });

  test("sends the cleaned number", () => {
    expect(
      buildRegistrationPayload(
        { ...base, phone: "+62 812-0000-0001", nim: "2600 000 000" },
        options,
      ),
    ).toMatchObject({
      phoneNumber: "081200000001",
      nim: "2600000000",
      graduateBatch: "26",
    });
  });

  test.each([
    ["", /required/],
    ["+65 8123 4567", /without the \+/],
    ["0812 abc", /digits only/],
    ["000", /full WhatsApp number/],
    ["0".repeat(20) + "1", /21 digits/],
  ])("explains why %j cannot be used", (phone, reason) => {
    expect(
      validateRegistrationStep({ ...base, phone }, 1, {
        options,
        membershipPeriodAvailable: true,
        reregister: false,
        emailVerified: true,
      }).fields.phone,
    ).toMatch(reason);
  });
});

describe("registration validation", () => {
  const context = {
    options,
    membershipPeriodAvailable: true,
    reregister: false,
    emailVerified: true,
  };
  test("rejects whitespace and invalid phone on the personal step", () => {
    for (const nim of [
      "0",
      "0000000000",
      "0123456789",
      "26letters",
      "26000000000",
    ]) {
      expect(
        validateRegistrationStep({ ...base, nim }, 2, context).fields.nim,
      ).toBeTruthy();
    }
    expect(
      validateRegistrationStep({ ...base, phone: "00000" }, 1, context).fields
        .phone,
    ).toBeTruthy();
    const invalid = validateRegistrationStep(
      { ...base, name: "   ", phone: "abc" },
      1,
      context,
    );
    expect(invalid.fields.name).toBeTruthy();
    expect(invalid.fields.phone).toBeTruthy();
    expect(
      validateRegistrationStep(
        { ...base, phone: "+62 (812) 345-678" },
        1,
        context,
      ).fields.phone,
    ).toBeUndefined();
    expect(
      validateRegistrationStep(base, 1, context).fields.phone,
    ).toBeUndefined();
    expect(
      validateRegistrationStep({ ...base, nim: "AB123" }, 2, context).fields
        .nim,
    ).toBeTruthy();
  });
  test("requires verified BINUS address and current option IDs", () => {
    const invalid = validateRegistrationStep(
      {
        ...base,
        binusEmail: "member@binus.ac.id.attacker.test",
        region: "missing",
        major: "missing",
      },
      2,
      context,
    );
    expect(invalid.fields).toMatchObject({
      region: expect.any(String),
      major: expect.any(String),
      binusEmail: expect.any(String),
    });
    expect(
      validateRegistrationStep(base, 2, { ...context, emailVerified: false })
        .fields.binusEmail,
    ).toMatch(/Verify/);
    expect(validateRegistrationStep(base, 2, context).fields).toEqual({});
  });
  test("validates non-BINUS lecturer and other path fields", () => {
    expect(
      validateRegistrationStep(
        {
          ...base,
          userType: "Lecturer",
          institutionType: "Non-BINUS",
          department: " ",
        },
        2,
        context,
      ).fields.department,
    ).toBeTruthy();
    expect(
      validateRegistrationStep(
        {
          ...base,
          userType: "Other",
          institutionType: "Non-BINUS",
          affiliation: " ",
        },
        2,
        context,
      ).fields.affiliation,
    ).toBeTruthy();
    expect(
      validateRegistrationStep(
        {
          ...base,
          userType: "Student",
          institutionType: "Non-BINUS",
          major: " ",
        },
        2,
        context,
      ).fields.major,
    ).toBeTruthy();
  });
  test("rejects overlong values, missing period and unresolved BINUS university", () => {
    expect(
      validateRegistrationStep({ ...base, nim: "x".repeat(51) }, 2, context)
        .fields.nim,
    ).toBeTruthy();
    expect(
      validateRegistrationStep(base, 0, {
        ...context,
        membershipPeriodAvailable: false,
      }).form,
    ).toMatch(/period/);
    expect(
      validateRegistrationStep(base, 2, {
        ...context,
        options: { ...options, universities: [] },
      }).form,
    ).toMatch(/unavailable/);
  });
});
