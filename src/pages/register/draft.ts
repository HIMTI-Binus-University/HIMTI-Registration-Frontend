import type { RegistrationData } from "@/pages/register/payload";

const DRAFT_VERSION = 2;
const DRAFT_PREFIX = "himti:registration-draft:";
export const REGISTRATION_DRAFT_TTL_MS = 24 * 60 * 60 * 1000;

const registrationDataKeys: Array<keyof RegistrationData> = [
  "userType",
  "institutionType",
  "membershipPosition",
  "name",
  "phone",
  "personalEmail",
  "lineId",
  "nim",
  "batch",
  "binusEmail",
  "region",
  "major",
  "university",
  "institution",
  "department",
  "affiliation",
];

export interface RegistrationDraftContext {
  userId: string;
  mode: "register" | "reregister";
  membershipPeriodId: string | null;
}

export interface RegistrationDraft {
  step: number;
  data: RegistrationData;
  verificationSentFor: string | null;
}

interface StoredRegistrationDraft extends RegistrationDraft {
  version: number;
  context: RegistrationDraftContext;
  expiresAt: number;
}

export const registrationDraftKey = ({
  userId,
  mode,
  membershipPeriodId,
}: RegistrationDraftContext) =>
  [
    `${DRAFT_PREFIX}v2`,
    encodeURIComponent(userId),
    mode,
    encodeURIComponent(membershipPeriodId ?? "none"),
  ].join(":");

const isRegistrationData = (value: unknown): value is RegistrationData => {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    registrationDataKeys.every((key) => typeof record[key] === "string") &&
    ["", "Officer", "Staff", "Member"].includes(
      record.membershipPosition as string,
    )
  );
};

// Browsers can refuse storage (private mode, blocked site data, no space left).
// The form must keep working without a draft, so no function here throws.
const browserStorage = () => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const matchesContext = (
  stored: RegistrationDraftContext,
  expected: RegistrationDraftContext,
) =>
  stored.userId === expected.userId &&
  stored.mode === expected.mode &&
  stored.membershipPeriodId === expected.membershipPeriodId;

export const readRegistrationDraft = (
  context: RegistrationDraftContext,
  storage: Storage | null = browserStorage(),
  now = Date.now(),
): RegistrationDraft | null => {
  if (!storage) return null;
  const key = registrationDraftKey(context);
  const serialized = storage.getItem(key);
  if (!serialized) return null;

  try {
    const stored = JSON.parse(serialized) as Partial<StoredRegistrationDraft>;
    if (
      stored.version !== DRAFT_VERSION ||
      !stored.context ||
      !matchesContext(stored.context, context) ||
      typeof stored.expiresAt !== "number" ||
      stored.expiresAt <= now ||
      typeof stored.step !== "number" ||
      !Number.isInteger(stored.step) ||
      stored.step < 0 ||
      stored.step > 3 ||
      !isRegistrationData(stored.data) ||
      !(
        stored.verificationSentFor === null ||
        typeof stored.verificationSentFor === "string"
      )
    ) {
      storage.removeItem(key);
      return null;
    }

    return {
      step: stored.step,
      data: stored.data,
      verificationSentFor: stored.verificationSentFor,
    };
  } catch {
    storage.removeItem(key);
    return null;
  }
};

export const writeRegistrationDraft = (
  context: RegistrationDraftContext,
  draft: RegistrationDraft,
  storage: Storage | null = browserStorage(),
  now = Date.now(),
) => {
  const stored: StoredRegistrationDraft = {
    version: DRAFT_VERSION,
    context,
    expiresAt: now + REGISTRATION_DRAFT_TTL_MS,
    step: draft.step,
    data: draft.data,
    verificationSentFor: draft.verificationSentFor,
  };
  try {
    storage?.setItem(registrationDraftKey(context), JSON.stringify(stored));
  } catch {
    // Without space for a draft the answers still live in the open form.
  }
};

export const clearRegistrationDraft = (
  context: RegistrationDraftContext,
  storage: Storage | null = browserStorage(),
) => storage?.removeItem(registrationDraftKey(context));

const draftKeys = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, index) =>
    storage.key(index),
  ).filter((key): key is string => !!key?.startsWith(DRAFT_PREFIX));

/** Removes every saved draft on this device, except those of `keepUserId`. */
export const clearRegistrationDrafts = (
  keepUserId?: string,
  storage: Storage | null = browserStorage(),
) => {
  if (!storage) return;
  const kept =
    keepUserId && `${DRAFT_PREFIX}v2:${encodeURIComponent(keepUserId)}:`;
  for (const key of draftKeys(storage))
    if (!kept || !key.startsWith(kept)) storage.removeItem(key);
};

/** Whether a re-registration on this device is still waiting for its email link. */
export const isReregistrationAwaitingEmail = (
  storage: Storage | null = browserStorage(),
  now = Date.now(),
) =>
  !!storage &&
  draftKeys(storage).some((key) => {
    try {
      const draft = JSON.parse(
        storage.getItem(key)!,
      ) as StoredRegistrationDraft;
      return (
        draft.context.mode === "reregister" &&
        !!draft.verificationSentFor &&
        draft.expiresAt > now
      );
    } catch {
      return false;
    }
  });
