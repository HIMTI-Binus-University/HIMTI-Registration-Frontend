import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  LogOut,
  Pencil,
  Send,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
  type ReactNode,
  type Ref,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { signOut } from "@/api/auth";
import { Button } from "@/components/ui/button";
import {
  useCompleteCurrentUserProfile,
  useCurrentUser,
  useSendUserEmailVerification,
  useUserRegistrationOptions,
} from "@/api/users/queries";
import {
  useMembershipStatus,
  useReregisterCurrentUser,
} from "@/api/membership/queries";
import type { UserProfile, UserRegistrationOptions } from "@/api/users/queries";
import apiClient from "@/config/api-client";
import { apiPaths } from "@/constants/api";
import { queryKeys } from "@/constants/query-keys";
import {
  buildRegistrationPayload,
  type InstitutionType,
  type MembershipPosition,
  type MembershipPositionValue,
  type RegistrationData,
  type UserType,
} from "@/pages/register/payload";
import {
  clearElectionReturn,
  getElectionReturn,
  rememberElectionReturn,
  registrationContinueLabel,
  sanitizeReturnPath,
} from "@/utils/return-path";
import {
  clearRegistrationDraft,
  clearRegistrationDrafts,
  readRegistrationDraft,
  writeRegistrationDraft,
} from "@/pages/register/draft";
import { describeFailure, type RegistrationFailure } from "./failure";
import { normalizeField, normalizeRegistration } from "./normalize";
import {
  validateRegistrationStep,
  validBinusEmail,
  type RegistrationErrors,
} from "./validation";

const initialData: RegistrationData = {
  userType: "",
  institutionType: "",
  membershipPosition: "Member",
  name: "",
  phone: "",
  personalEmail: "",
  lineId: "",
  nim: "",
  batch: "",
  binusEmail: "",
  region: "",
  major: "",
  university: "",
  institution: "",
  department: "",
  affiliation: "",
};

const steps = ["Your path", "About you", "Your institution", "Review"];
const institutionKeys: Array<keyof RegistrationData> = [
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

const pathKey = (data: RegistrationData) =>
  `${data.userType}/${data.institutionType}`;

const membershipPositions: Array<{
  display: MembershipPosition;
  value: MembershipPositionValue;
}> = [
  { display: "Officer", value: "OFFICER" },
  { display: "Staff", value: "STAFF" },
  { display: "Member", value: "MEMBER" },
];

const displayMembershipPosition = (
  value: MembershipPositionValue | null | undefined,
): MembershipPosition | "" =>
  membershipPositions.find((position) => position.value === value)?.display ??
  "";

type VerificationNotice = {
  type: "success" | "info" | "error";
  message: string;
  action?: RegistrationFailure["action"];
} | null;

const focusRing =
  "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2";
// 16px on phones, because iOS zooms the page in on anything smaller.
const controlClass = "h-11 w-full rounded-xl border px-3 text-base sm:text-sm";

function FieldLabel({
  name,
  label,
  required,
}: {
  name: string;
  label: string;
  required: boolean;
}) {
  return (
    <label
      htmlFor={name}
      className="block text-sm font-semibold text-brand-ink"
    >
      {label}
      {required && (
        <span className="ml-1 text-brand-blue" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

function FieldError({ name, error }: { name: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={`${name}-error`} className="mt-1 text-xs text-red-700">
      {error}
    </p>
  );
}

function StepHeading({
  headingRef,
  children,
}: {
  headingRef: Ref<HTMLHeadingElement>;
  children: ReactNode;
}) {
  return (
    <h2
      ref={headingRef}
      tabIndex={-1}
      className="text-lg font-bold text-brand-navy outline-none"
    >
      {children}
    </h2>
  );
}

function FailureLink({
  action,
  returnTo,
}: {
  action: RegistrationFailure["action"];
  returnTo: string;
}) {
  if (!action) return null;
  // A full page load, so nothing remembered about the account is out of date.
  return (
    <a
      href={
        action === "dashboard"
          ? "/dashboard"
          : `/login?returnTo=${encodeURIComponent(returnTo)}`
      }
      className={`mt-1 inline-flex min-h-11 items-center rounded-lg font-bold underline underline-offset-4 ${focusRing}`}
    >
      {action === "dashboard" ? "Open dashboard" : "Sign in again"}
    </a>
  );
}

function Field({
  label,
  name,
  value,
  onChange,
  onBlur,
  required = true,
  type = "text",
  inputMode,
  autoComplete = "off",
  plainText = false,
  placeholder,
  readOnly = false,
  error,
}: {
  label: string;
  name: keyof RegistrationData;
  value: string;
  onChange: (name: keyof RegistrationData, value: string) => void;
  onBlur?: (name: keyof RegistrationData) => void;
  required?: boolean;
  type?: string;
  inputMode?: "numeric" | "tel";
  autoComplete?: string;
  /** Turns off capital letters and spelling fixes, for IDs and addresses. */
  plainText?: boolean;
  placeholder?: string;
  readOnly?: boolean;
  error?: string;
}) {
  return (
    <div>
      <FieldLabel name={name} label={label} required={required} />
      <input
        id={name}
        name={name}
        type={type}
        value={value}
        inputMode={inputMode}
        autoComplete={autoComplete}
        enterKeyHint="next"
        {...(plainText && {
          autoCapitalize: "none",
          autoCorrect: "off",
          spellCheck: false,
        })}
        required={required}
        readOnly={readOnly}
        placeholder={placeholder}
        aria-invalid={!!error}
        aria-describedby={error ? `${name}-error` : undefined}
        onChange={(event) => onChange(name, event.target.value)}
        onBlur={() => onBlur?.(name)}
        className={`mt-2 ${controlClass} bg-white font-medium text-brand-ink outline-none transition focus:ring-2 read-only:bg-slate-100 read-only:text-brand-slate ${error ? "border-red-500 focus:ring-red-200" : "border-brand-blue/15 focus:border-brand-blue focus:ring-brand-blue/15"}`}
      />
      <FieldError name={name} error={error} />
    </div>
  );
}

function SelectField({
  label,
  name,
  value,
  options,
  onChange,
  error,
}: {
  label: string;
  name: keyof RegistrationData;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (name: keyof RegistrationData, value: string) => void;
  error?: string;
}) {
  return (
    <div>
      <FieldLabel name={name} label={label} required />
      <span className="relative mt-2 block">
        <select
          id={name}
          name={name}
          value={value}
          required
          onChange={(event) => onChange(name, event.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${name}-error` : undefined}
          className={`${controlClass} appearance-none bg-white pr-9 font-medium text-brand-ink outline-none focus:ring-2 ${error ? "border-red-500 focus:ring-red-200" : "border-brand-blue/15 focus:border-brand-blue focus:ring-brand-blue/15"}`}
        >
          <option value="">Choose one</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-3 size-5 text-brand-slate" />
      </span>
      <FieldError name={name} error={error} />
    </div>
  );
}

function ChoiceGroup({
  id,
  error,
  className,
  children,
}: {
  /** The heading above the group must have the id `${id}-label`. */
  id: string;
  error?: string;
  className: string;
  children: ReactNode;
}) {
  return (
    <>
      {error && (
        <p id={`${id}-error`} className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
      <div
        role="group"
        aria-labelledby={`${id}-label`}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`mt-4 grid gap-3 ${className}`}
      >
        {children}
      </div>
    </>
  );
}

function Choice({
  label,
  selected,
  onClick,
  invalid,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  invalid: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-2xl border p-4 text-left transition ${focusRing} ${invalid ? "border-red-500" : selected ? "border-brand-blue bg-brand-pale text-brand-blue shadow-sm" : "border-brand-blue/15 bg-white hover:border-brand-blue/40"}`}
    >
      <span className="flex items-center justify-between font-bold">
        {label}
        <span
          className={`grid size-5 place-items-center rounded-full border ${selected ? "border-brand-blue bg-brand-blue text-white" : "border-brand-blue/25"}`}
        >
          {selected && <Check className="size-3" />}
        </span>
      </span>
    </button>
  );
}

export default function RegisterPage({
  reregister = false,
}: {
  reregister?: boolean;
}) {
  const [searchParams] = useSearchParams();
  const returnTo = sanitizeReturnPath(
    searchParams.get("returnTo"),
    "/dashboard",
  );
  const electionReturnTo = !reregister
    ? (rememberElectionReturn(searchParams.get("returnTo")) ??
      getElectionReturn())
    : null;
  const [step, setStep] = useState(0);
  const [data, setData] = useState(initialData);
  const [errors, setErrors] = useState<string[]>([]);
  const [errorAction, setErrorAction] =
    useState<RegistrationFailure["action"]>();
  const [fieldErrors, setFieldErrors] = useState<RegistrationErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [pathNotice, setPathNotice] = useState("");
  const [unavailableChoices, setUnavailableChoices] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationChecking, setVerificationChecking] = useState(false);
  const [verificationNotice, setVerificationNotice] =
    useState<VerificationNotice>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [switchAccountError, setSwitchAccountError] = useState("");
  const hydratedProfile = useRef(false);
  const firstError = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const completeHeading = useRef<HTMLHeadingElement>(null);
  const movedStep = useRef(false);
  const movedAt = useRef(0);
  // What was typed for each path, so choosing a path again brings it back.
  const pathDetails = useRef<Record<string, Partial<RegistrationData>>>({});
  const verificationGeneration = useRef(0);
  const emailRef = useRef("");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profile = useCurrentUser();
  const options = useUserRegistrationOptions();
  const membershipStatus = useMembershipStatus();
  const completeProfile = useCompleteCurrentUserProfile();
  const reregisterProfile = useReregisterCurrentUser();
  const sendVerification = useSendUserEmailVerification();
  const saveProfile = reregister ? reregisterProfile : completeProfile;
  const membershipPeriod = reregister
    ? membershipStatus.data?.availablePeriod
    : membershipStatus.data?.activePeriod;
  const draftContext = useMemo(
    () =>
      profile.data
        ? {
            userId: profile.data.id,
            mode: reregister ? ("reregister" as const) : ("register" as const),
            membershipPeriodId: membershipPeriod?.id ?? null,
          }
        : null,
    [membershipPeriod?.id, profile.data, reregister],
  );

  const formPath = reregister ? "/reregister" : "/register";
  const emailVerified = Boolean(
    profile.data?.outlookEmailVerified &&
    profile.data.outlookEmail?.toLowerCase() ===
      data.binusEmail.trim().toLowerCase(),
  );
  const loadFailed =
    (!options.data && options.isError) ||
    (!membershipStatus.data && membershipStatus.isError);
  const retryLoad = () => {
    if (!options.data) void options.refetch();
    if (!membershipStatus.data) void membershipStatus.refetch();
  };

  const switchAccount = async () => {
    setSwitchingAccount(true);
    setSwitchAccountError("");

    try {
      await signOut();
      queryClient.clear();
      navigate("/login", { replace: true });
    } catch {
      setSwitchAccountError(
        "Could not switch accounts. You are still signed in. Check your internet, then try again.",
      );
      setSwitchingAccount(false);
    }
  };

  useEffect(() => {
    const user = profile.data;
    // Drafts are stored per period, so wait for the period before reading one.
    if (!user || !draftContext || !membershipStatus.data || !options.data)
      return;
    if (!hydratedProfile.current) {
      hydratedProfile.current = true;
      clearRegistrationDrafts(user.id);
      const profileData: RegistrationData = {
        userType:
          user.memberType === "STUDENT"
            ? "Student"
            : user.memberType === "LECTURER"
              ? "Lecturer"
              : user.memberType === "OTHER"
                ? "Other"
                : "",
        institutionType:
          user.institutionType === "BINUS"
            ? "BINUS"
            : user.institutionType === "NON_BINUS"
              ? "Non-BINUS"
              : "",
        membershipPosition: reregister
          ? displayMembershipPosition(membershipStatus.data?.currentPosition)
          : "Member",
        name: user.name,
        personalEmail: user.email,
        phone: user.phoneNumber ?? "",
        lineId: user.lineId ?? "",
        nim: user.nim ?? "",
        batch: (user.nim ?? "").slice(0, 2),
        binusEmail: user.outlookEmail ?? "",
        region:
          !reregister ||
          options.data?.binusRegions.some(
            (region) => region.id === user.regionId,
          )
            ? (user.regionId ?? "")
            : "",
        major:
          user.institutionType === "BINUS"
            ? !reregister ||
              options.data?.studyPrograms.some(
                (program) => program.id === user.studyProgramId,
              )
              ? (user.studyProgramId ?? "")
              : ""
            : (user.studyProgramName ?? ""),
        university: user.university?.name ?? user.universityName ?? "",
        institution: user.universityName ?? user.university?.name ?? "",
        department: user.department ?? "",
        affiliation: user.affiliation ?? "",
      };
      const draft = readRegistrationDraft(draftContext);
      const restoredData = draft
        ? { ...profileData, ...draft.data, personalEmail: user.email }
        : profileData;
      restoredData.batch = restoredData.nim.slice(0, 2);
      if (!reregister) restoredData.membershipPosition = "Member";

      const unavailable: string[] = [];
      if (draft && restoredData.institutionType === "BINUS") {
        if (
          restoredData.region &&
          !options.data.binusRegions.some(
            (region) => region.id === restoredData.region,
          )
        ) {
          restoredData.region = "";
          unavailable.push("BINUS region");
        }
        if (
          restoredData.userType === "Student" &&
          restoredData.major &&
          !options.data.studyPrograms.some(
            (program) => program.id === restoredData.major,
          )
        ) {
          restoredData.major = "";
          unavailable.push("BINUS major");
        }
      }
      const verified = Boolean(
        user.outlookEmailVerified &&
        user.outlookEmail?.toLowerCase() ===
          restoredData.binusEmail.trim().toLowerCase(),
      );
      setData(restoredData);
      setUnavailableChoices(unavailable.join(" and "));
      emailRef.current = restoredData.binusEmail.trim().toLowerCase();
      const context = {
        options: options.data,
        membershipPeriodAvailable: !!membershipPeriod,
        reregister,
        emailVerified: verified,
      };
      const restoredStep = draft?.step ?? 0;
      const firstInvalid = Array.from(
        { length: Math.min(restoredStep, 3) },
        (_, index) => index,
      ).find((index) => {
        const result = validateRegistrationStep(restoredData, index, context);
        return !!result.form || !!Object.keys(result.fields).length;
      });
      setStep(firstInvalid ?? restoredStep);
      setVerificationSent(
        Boolean(
          draft?.verificationSentFor &&
          draft.verificationSentFor.toLowerCase() ===
            restoredData.binusEmail.toLowerCase(),
        ),
      );
      setDraftReady(true);
    }
  }, [
    draftContext,
    membershipStatus.data,
    membershipPeriod,
    options.data,
    profile.data,
    reregister,
  ]);

  useEffect(() => {
    if (
      !draftReady ||
      !draftContext ||
      submitted ||
      switchingAccount ||
      saveProfile.isPending
    )
      return;
    writeRegistrationDraft(draftContext, {
      step,
      data,
      verificationSentFor:
        verificationSent && !emailVerified ? data.binusEmail : null,
    });
  }, [
    data,
    draftContext,
    draftReady,
    emailVerified,
    saveProfile.isPending,
    step,
    submitted,
    switchingAccount,
    verificationSent,
  ]);

  useEffect(() => {
    if (!movedStep.current) return;
    movedStep.current = false;
    card.current?.scrollIntoView?.({ block: "start" });
    stepHeading.current?.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => {
    if (errors.length) firstError.current?.focus();
  }, [errors]);
  useEffect(() => {
    if (submitted) completeHeading.current?.focus();
  }, [submitted]);

  const goToStep = (target: number) => {
    movedStep.current = target !== step;
    movedAt.current = Date.now();
    setStep(target);
  };
  const clearErrors = () => {
    setErrors([]);
    setErrorAction(undefined);
  };
  const resetVerification = () => {
    verificationGeneration.current++;
    setVerificationSent(false);
    setVerificationNotice(null);
    setVerificationChecking(false);
  };
  const update = (name: keyof RegistrationData, value: string) => {
    setData((current) => ({
      ...current,
      [name]: value,
      ...(name === "nim"
        ? { batch: /^\d{2}/.test(value) ? value.slice(0, 2) : "" }
        : {}),
    }));
    if (
      name === "binusEmail" &&
      value.trim().toLowerCase() !== emailRef.current
    ) {
      emailRef.current = value.trim().toLowerCase();
      resetVerification();
    }
    if (name === "region" || name === "major") setUnavailableChoices("");
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
    clearErrors();
  };
  const tidy = (name: keyof RegistrationData) =>
    setData((current) => ({
      ...current,
      [name]: normalizeField(name, current[name], current.institutionType),
    }));

  const sendVerificationLink = () => {
    const email = data.binusEmail.trim().toLowerCase();
    if (!validBinusEmail(email)) {
      setFieldErrors((current) => ({
        ...current,
        binusEmail: "Use a valid @binus.ac.id or @binus.edu email",
      }));
      setVerificationNotice({
        type: "error",
        message: "Enter a valid BINUS email before sending a link.",
      });
      return;
    }
    const generation = ++verificationGeneration.current;
    setVerificationNotice(null);
    sendVerification.mutate(email, {
      onSuccess: () => {
        if (
          generation !== verificationGeneration.current ||
          emailRef.current !== email
        )
          return;
        setVerificationSent(true);
        setVerificationNotice({
          type: "info",
          message:
            "Link sent. It works for 1 hour. If you cannot find it, check your junk folder.",
        });
      },
      onError: (error) => {
        if (
          generation !== verificationGeneration.current ||
          emailRef.current !== email
        )
          return;
        setVerificationNotice({
          type: "error",
          ...describeFailure(error, "send the link"),
        });
      },
    });
  };

  const checkVerificationStatus = async () => {
    const email = data.binusEmail.trim().toLowerCase();
    const generation = ++verificationGeneration.current;
    setVerificationChecking(true);
    setVerificationNotice(null);
    try {
      // Not profile.refetch(): when that fails, RequireAuth replaces the form.
      const { data: user } = await apiClient.get<UserProfile>(
        apiPaths.currentUser,
      );
      if (
        generation !== verificationGeneration.current ||
        emailRef.current !== email
      )
        return;
      const verified = Boolean(
        user.outlookEmailVerified && user.outlookEmail?.toLowerCase() === email,
      );
      queryClient.setQueryData(queryKeys.currentUser, user);
      if (verified) {
        setFieldErrors((current) => ({ ...current, binusEmail: undefined }));
        clearErrors();
      }
      setVerificationNotice({
        type: verified ? "success" : "info",
        message: verified
          ? "Your BINUS email has been verified."
          : "Your BINUS email has not been verified yet. Open the latest verification link, then check again.",
      });
    } catch (error) {
      if (
        generation === verificationGeneration.current &&
        emailRef.current === email
      )
        setVerificationNotice({
          type: "error",
          ...describeFailure(error, "check your email status"),
        });
    } finally {
      if (generation === verificationGeneration.current)
        setVerificationChecking(false);
    }
  };
  const changePath = (
    name: "userType" | "institutionType",
    value: UserType | InstitutionType,
  ) => {
    const changed = Boolean(data[name]) && data[name] !== value;
    let next: RegistrationData = { ...data, [name]: value };
    if (changed) {
      const typed = Object.fromEntries(
        institutionKeys.map((key) => [key, data[key]]),
      );
      const hadDetails = Object.values(typed).some(Boolean);
      if (hadDetails) pathDetails.current[pathKey(data)] = typed;
      const earlier = pathDetails.current[pathKey(next)];
      next = {
        ...next,
        ...Object.fromEntries(institutionKeys.map((key) => [key, ""])),
        ...earlier,
      };
      emailRef.current = next.binusEmail.trim().toLowerCase();
      resetVerification();
      setPathNotice(
        earlier
          ? "We brought back the institution details you entered for this path."
          : hadDetails
            ? "Your institution details were cleared because your registration path changed. Choose the earlier path again to bring them back."
            : "",
      );
    }
    setData(next);
    setFieldErrors((current) =>
      changed ? {} : { ...current, [name]: undefined },
    );
    clearErrors();
  };

  const verificationPanel = () => (
    <div
      className={`rounded-2xl border p-4 md:col-span-2 ${fieldErrors.binusEmail ? "border-red-500 bg-red-50/40" : "border-brand-blue/15 bg-brand-pale/40"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-brand-navy">
            Verify your BINUS email
          </p>
          <p className="mt-1 text-xs leading-5 text-brand-slate">
            We use this to confirm your BINUS affiliation.
          </p>
        </div>
        {emailVerified && (
          <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
            <Check className="size-3" /> Verified
          </span>
        )}
      </div>
      {!emailVerified && (
        <>
          {!verificationSent ? (
            <Button
              type="button"
              variant="outline"
              className="mt-4 min-h-11 w-full bg-white sm:w-auto"
              disabled={!data.binusEmail || sendVerification.isPending}
              onClick={sendVerificationLink}
            >
              {sendVerification.isPending
                ? "Sending..."
                : "Send verification link"}
            </Button>
          ) : (
            <div className="mt-4">
              <p className="break-words text-xs leading-5 text-brand-slate">
                A verification link was sent to{" "}
                <strong>{data.binusEmail}</strong>. Open the email and click the
                link, then return here.
              </p>
              <p className="mt-2 text-xs text-brand-slate">
                After opening the link, check the verification status here.
              </p>
              <Button
                type="button"
                className="mt-4 min-h-11 w-full sm:w-auto"
                disabled={verificationChecking}
                onClick={() => void checkVerificationStatus()}
              >
                {verificationChecking
                  ? "Checking..."
                  : "Check verification status"}
              </Button>
              <button
                type="button"
                className="mt-3 block min-h-11 w-full rounded-lg text-sm font-semibold text-brand-blue focus:outline-none focus:ring-2 focus:ring-ring sm:w-auto sm:px-2"
                disabled={sendVerification.isPending}
                onClick={sendVerificationLink}
              >
                {sendVerification.isPending
                  ? "Sending..."
                  : "Resend verification link"}
              </button>
            </div>
          )}
        </>
      )}
      <div aria-live="polite">
        {verificationNotice && (
          <div
            className={`mt-3 text-xs leading-5 ${
              verificationNotice.type === "success"
                ? "text-emerald-700"
                : verificationNotice.type === "error"
                  ? "text-red-700"
                  : "text-brand-slate"
            }`}
          >
            <p>{verificationNotice.message}</p>
            <FailureLink
              action={verificationNotice.action}
              returnTo={formPath}
            />
          </div>
        )}
      </div>
    </div>
  );

  const institutionFields = () => {
    if (data.userType === "Student" && data.institutionType === "BINUS")
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="NIM"
            name="nim"
            inputMode="numeric"
            plainText
            value={data.nim}
            onChange={update}
            onBlur={tidy}
            error={fieldErrors.nim}
          />
          <Field
            label="BINUS email"
            name="binusEmail"
            value={data.binusEmail}
            error={fieldErrors.binusEmail}
            onChange={update}
            onBlur={tidy}
            type="email"
            autoComplete="email"
            plainText
            placeholder="name@binus.ac.id"
          />
          {verificationPanel()}
          <SelectField
            label="BINUS region"
            name="region"
            value={data.region}
            error={fieldErrors.region}
            options={(options.data?.binusRegions ?? []).map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            onChange={update}
          />
          <SelectField
            label="BINUS major"
            name="major"
            value={data.major}
            error={fieldErrors.major}
            options={(options.data?.studyPrograms ?? []).map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            onChange={update}
          />
        </div>
      );
    if (data.userType === "Student")
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="University"
            name="university"
            autoComplete="organization"
            value={data.university}
            error={fieldErrors.university}
            onChange={update}
          />
          <Field
            label="Student ID / NIM"
            name="nim"
            plainText
            value={data.nim}
            error={fieldErrors.nim}
            onChange={update}
          />
          <Field
            label="Major"
            name="major"
            value={data.major}
            error={fieldErrors.major}
            onChange={update}
          />
        </div>
      );
    if (data.institutionType === "BINUS")
      return (
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="BINUS email"
            name="binusEmail"
            value={data.binusEmail}
            error={fieldErrors.binusEmail}
            onChange={update}
            onBlur={tidy}
            type="email"
            autoComplete="email"
            plainText
            placeholder="name@binus.ac.id"
          />
          {verificationPanel()}
          <SelectField
            label="BINUS region"
            name="region"
            value={data.region}
            error={fieldErrors.region}
            options={(options.data?.binusRegions ?? []).map((item) => ({
              value: item.id,
              label: item.name,
            }))}
            onChange={update}
          />
          <Field
            label={
              data.userType === "Lecturer"
                ? "Department / program"
                : "Affiliation / role"
            }
            name={data.userType === "Lecturer" ? "department" : "affiliation"}
            error={
              fieldErrors[
                data.userType === "Lecturer" ? "department" : "affiliation"
              ]
            }
            value={
              data.userType === "Lecturer" ? data.department : data.affiliation
            }
            onChange={update}
          />
        </div>
      );
    return (
      <div className="grid gap-4">
        <Field
          label={
            data.userType === "Lecturer"
              ? "University / institution"
              : "Institution / organization"
          }
          name={data.userType === "Lecturer" ? "university" : "institution"}
          error={
            fieldErrors[
              data.userType === "Lecturer" ? "university" : "institution"
            ]
          }
          value={
            data.userType === "Lecturer" ? data.university : data.institution
          }
          onChange={update}
          autoComplete="organization"
          placeholder="Enter Independent if needed"
        />
        <Field
          label={
            data.userType === "Lecturer"
              ? "Department / program"
              : "Affiliation / role"
          }
          name={data.userType === "Lecturer" ? "department" : "affiliation"}
          error={
            fieldErrors[
              data.userType === "Lecturer" ? "department" : "affiliation"
            ]
          }
          value={
            data.userType === "Lecturer" ? data.department : data.affiliation
          }
          onChange={update}
        />
      </div>
    );
  };

  const validationContext = () => ({
    options: options.data,
    membershipPeriodAvailable: !!membershipPeriod,
    reregister,
    emailVerified,
  });
  const validateStep = (index: number) => {
    const result = validateRegistrationStep(data, index, validationContext());
    setFieldErrors(result.fields);
    setErrorAction(undefined);
    setErrors(result.form ? [result.form] : Object.values(result.fields));
    return !result.form && !Object.keys(result.fields).length;
  };
  const next = () => {
    setData(normalizeRegistration);
    for (let index = 0; index <= step; index++) {
      if (!validateStep(index)) {
        goToStep(index);
        return;
      }
    }
    clearErrors();
    setFieldErrors({});
    goToStep(Math.min(step + 1, 3));
  };
  const submit = () => {
    for (let index = 0; index < 3; index++) {
      if (!validateStep(index)) {
        goToStep(index);
        return;
      }
    }
    if (!options.data) return;
    clearErrors();
    setFieldErrors({});
    saveProfile.mutate(buildRegistrationPayload(data, options.data), {
      onSuccess: () => {
        if (draftContext) clearRegistrationDraft(draftContext);
        if (!electionReturnTo) clearElectionReturn();
        setSubmitted(true);
      },
      onError: (error) => {
        const failure = describeFailure(
          error,
          `submit your ${reregister ? "reregistration" : "registration"}`,
          data.userType,
        );
        setFieldErrors(failure.fields);
        const first = Object.keys(failure.fields)[0] as
          keyof RegistrationData | undefined;
        if (first)
          goToStep(
            ["userType", "institutionType", "membershipPosition"].includes(
              first,
            )
              ? 0
              : ["name", "phone", "personalEmail", "lineId"].includes(first)
                ? 1
                : 2,
          );
        setErrors([failure.message]);
        setErrorAction(failure.action);
        if (failure.action === "dashboard" && draftContext)
          clearRegistrationDraft(draftContext);
        // The period closed or changed while the form was open.
        if (axios.isAxiosError(error) && error.response?.status === 409)
          void membershipStatus.refetch();
      },
    });
  };
  // The second half of a double tap on Continue would land on the next step.
  const ignoreSecondTap = (event: MouseEvent) => {
    if (event.detail < 2 || Date.now() - movedAt.current > 500) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (step < 3) next();
    else if (!saveProfile.isPending) submit();
  };
  if (submitted)
    return (
      <main className="min-h-screen bg-background px-4 py-12">
        <div className="registration-complete mx-auto max-w-xl rounded-3xl border border-white bg-white p-8 text-center shadow-xl sm:p-12">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-pale text-brand-blue">
            <Send />
          </span>
          <p className="section-label mt-6">
            {reregister ? "Reregistration complete" : "Registration complete"}
          </p>
          <h1
            ref={completeHeading}
            tabIndex={-1}
            className="mt-3 text-3xl font-bold tracking-tight text-brand-navy outline-none"
          >
            {reregister ? "Membership renewed." : "Welcome to HIMTI."}
          </h1>
          <p className="mt-4 text-sm leading-6 text-brand-slate">
            {reregister
              ? "Your membership details have been submitted for the new member period."
              : "Your registration is complete. You can now access your member information and community contacts."}
          </p>
          <Button asChild className="mt-8">
            {electionReturnTo ? (
              <a href={electionReturnTo}>
                {registrationContinueLabel(electionReturnTo)}
              </a>
            ) : (
              <Link to={returnTo}>
                {returnTo === "/dashboard" ? "Open dashboard" : "Continue"}
              </Link>
            )}
          </Button>
        </div>
      </main>
    );

  return (
    <main className="min-h-screen bg-background px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-5 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="flex min-h-11 min-w-0 items-center gap-2 rounded-lg text-sm font-bold text-brand-navy focus:outline-none focus:ring-2 focus:ring-ring"
          >
            <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-brand-navy p-1">
              <img src="/himti-icon.svg" alt="" />
            </span>
            <span className="truncate">
              HIMTI {reregister ? "reregistration" : "registration"}
            </span>
          </Link>
          <Link
            to={reregister ? "/dashboard" : "/"}
            className="flex min-h-11 shrink-0 items-center rounded-lg px-2 text-xs font-semibold text-brand-blue focus:outline-none focus:ring-2 focus:ring-ring sm:text-sm"
          >
            {reregister ? "Dashboard" : "Back home"}
          </Link>
        </div>
        <section
          ref={card}
          className="scroll-mt-3 rounded-2xl border border-white/80 bg-white/95 p-4 shadow-[0_24px_70px_-35px_rgba(0,33,79,0.45)] sm:rounded-3xl sm:p-8"
        >
          <div>
            <p className="section-label">
              {reregister ? "Renew your membership" : "Join the community"}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-[-0.04em] text-brand-navy sm:text-3xl">
              {reregister
                ? "Confirm your member details"
                : "Tell us about yourself"}
            </h1>
            {reregister ? (
              <p className="mt-3 text-sm text-brand-slate">
                Review the information prefilled from your current profile.
              </p>
            ) : (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-brand-slate">
                <span>Signed in with the wrong account?</span>
                <button
                  type="button"
                  disabled={switchingAccount}
                  onClick={() => void switchAccount()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded font-bold text-brand-blue underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LogOut className="size-3.5" aria-hidden="true" />
                  {switchingAccount ? "Switching account..." : "Switch account"}
                </button>
              </div>
            )}
            {switchAccountError && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {switchAccountError}
              </p>
            )}
            <p className="mt-2 text-sm font-bold text-brand-blue sm:hidden">
              Step {step + 1} of 4{" "}
              <span className="text-brand-slate">· {steps[step]}</span>
            </p>
          </div>
          <div
            role="group"
            className="mt-5"
            aria-label={`Registration progress, step ${step + 1} of 4: ${steps[step]}`}
          >
            <div className="flex gap-1.5">
              {steps.map((label, index) => (
                <div
                  key={label}
                  className="flex-1"
                  aria-current={index === step ? "step" : undefined}
                >
                  <div
                    className={`h-1.5 rounded-full transition-colors ${index <= step ? "bg-brand-blue" : "bg-brand-blue/10"}`}
                  />
                  <span
                    className={`mt-2 hidden text-[11px] font-semibold sm:block ${index === step ? "text-brand-blue" : "text-brand-slate"}`}
                  >
                    {label}
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 hidden text-right text-xs font-bold text-brand-blue sm:block">
              Step {step + 1} of 4
            </p>
          </div>
          {(pathNotice || unavailableChoices) && (
            <div
              role="status"
              className="mt-6 rounded-xl border border-brand-blue/15 bg-brand-pale px-4 py-3 text-sm font-medium text-brand-navy"
            >
              {pathNotice ||
                `Some earlier choices are no longer available (${unavailableChoices}). Choose again in the institution step.`}
            </div>
          )}
          {errors.length > 0 && (
            <div
              ref={firstError}
              tabIndex={-1}
              role="alert"
              className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
            >
              {errors.length === 1 ? (
                <p>{errors[0]}</p>
              ) : (
                <ul className="list-disc space-y-1 pl-4">
                  {errors.map((error) => (
                    <li key={error}>{error}</li>
                  ))}
                </ul>
              )}
              <FailureLink action={errorAction} returnTo={formPath} />
            </div>
          )}
          {!draftReady && loadFailed && (
            <div
              role="alert"
              className="mt-7 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-800"
            >
              <p>
                We could not load the form's options. This is not a problem with
                your account. Check your internet, then try again.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-4 min-h-11 w-full bg-white sm:w-auto"
                onClick={retryLoad}
              >
                Try again
              </Button>
            </div>
          )}
          {!draftReady && !loadFailed && (
            <p role="status" className="mt-7 text-sm text-brand-slate">
              Loading the form...
            </p>
          )}
          {draftReady && (
            <form
              noValidate
              onSubmit={handleSubmit}
              onClickCapture={ignoreSecondTap}
            >
              <div className="mt-7">
                {step === 0 && (
                  <div>
                    <StepHeading headingRef={stepHeading}>
                      <span id="userType-label">Choose your path</span>
                    </StepHeading>
                    <p className="mt-1 text-sm text-brand-slate">
                      This helps us ask only for details that apply to you.
                    </p>
                    <ChoiceGroup
                      id="userType"
                      error={fieldErrors.userType}
                      className="sm:grid-cols-3"
                    >
                      {(["Student", "Lecturer", "Other"] as UserType[]).map(
                        (value) => (
                          <Choice
                            key={value}
                            label={value}
                            invalid={!!fieldErrors.userType}
                            selected={data.userType === value}
                            onClick={() => changePath("userType", value)}
                          />
                        ),
                      )}
                    </ChoiceGroup>
                    <h2
                      id="institutionType-label"
                      className="mt-8 text-lg font-bold text-brand-navy"
                    >
                      Your institution
                    </h2>
                    <ChoiceGroup
                      id="institutionType"
                      error={fieldErrors.institutionType}
                      className="sm:grid-cols-2"
                    >
                      <Choice
                        label="BINUS"
                        invalid={!!fieldErrors.institutionType}
                        selected={data.institutionType === "BINUS"}
                        onClick={() => changePath("institutionType", "BINUS")}
                      />
                      <Choice
                        label="Non-BINUS"
                        invalid={!!fieldErrors.institutionType}
                        selected={data.institutionType === "Non-BINUS"}
                        onClick={() =>
                          changePath("institutionType", "Non-BINUS")
                        }
                      />
                    </ChoiceGroup>
                    <label className="mt-5 block text-sm font-semibold text-brand-ink">
                      <span>Membership period</span>
                      <input
                        value={membershipPeriod?.label ?? "No active period"}
                        readOnly
                        aria-describedby="membership-period-help"
                        className="mt-2 block h-11 w-full rounded-xl border border-brand-blue/15 bg-slate-100 px-3 text-base font-medium sm:text-sm text-brand-slate outline-none sm:max-w-sm"
                      />
                    </label>
                    <p
                      id="membership-period-help"
                      className="mt-2 text-xs leading-5 text-brand-slate"
                    >
                      {membershipPeriod
                        ? "Assigned automatically and cannot be changed here."
                        : "Registration is closed because no membership period is active. Check again later or contact HIMTI."}
                    </p>
                    {!membershipPeriod && (
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-3 min-h-11"
                        disabled={membershipStatus.isFetching}
                        onClick={() => void membershipStatus.refetch()}
                      >
                        {membershipStatus.isFetching
                          ? "Checking..."
                          : "Check again"}
                      </Button>
                    )}
                    {reregister && (
                      <div className="mt-7">
                        <h2
                          id="membershipPosition-label"
                          className="text-lg font-bold text-brand-navy"
                        >
                          HIMTI position
                          <span
                            className="ml-1 text-brand-blue"
                            aria-hidden="true"
                          >
                            *
                          </span>
                        </h2>
                        <p className="mt-1 text-sm leading-6 text-brand-slate">
                          Choose the position you will hold during this
                          membership period.
                        </p>
                        <ChoiceGroup
                          id="membershipPosition"
                          error={fieldErrors.membershipPosition}
                          className="sm:grid-cols-3"
                        >
                          {membershipPositions.map(({ display }) => (
                            <Choice
                              key={display}
                              label={display}
                              invalid={!!fieldErrors.membershipPosition}
                              selected={data.membershipPosition === display}
                              onClick={() =>
                                update("membershipPosition", display)
                              }
                            />
                          ))}
                        </ChoiceGroup>
                      </div>
                    )}
                  </div>
                )}
                {step === 1 && (
                  <div>
                    <StepHeading headingRef={stepHeading}>
                      Personal information
                    </StepHeading>
                    <p className="mt-1 text-sm text-brand-slate">
                      Use details you can access regularly.
                    </p>
                    <div className="mt-5 grid gap-4 md:grid-cols-2">
                      <Field
                        label="Full name"
                        name="name"
                        value={data.name}
                        error={fieldErrors.name}
                        onChange={update}
                        autoComplete="name"
                      />
                      <Field
                        label="WhatsApp number"
                        name="phone"
                        value={data.phone}
                        error={fieldErrors.phone}
                        onChange={update}
                        onBlur={tidy}
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                      />
                      <Field
                        label="Google email"
                        name="personalEmail"
                        value={data.personalEmail}
                        error={fieldErrors.personalEmail}
                        onChange={update}
                        type="email"
                        required={false}
                        readOnly
                      />
                      <Field
                        label="LINE ID (optional)"
                        name="lineId"
                        required={false}
                        plainText
                        error={fieldErrors.lineId}
                        value={data.lineId}
                        onChange={update}
                      />
                    </div>
                  </div>
                )}
                {step === 2 && (
                  <div>
                    <StepHeading headingRef={stepHeading}>
                      Institution information
                    </StepHeading>
                    <p className="mt-1 text-sm text-brand-slate">
                      Based on your path: {data.userType},{" "}
                      {data.institutionType}.
                    </p>
                    <div className="mt-5">{institutionFields()}</div>
                  </div>
                )}
                {step === 3 && (
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <StepHeading headingRef={stepHeading}>
                          Review your registration
                        </StepHeading>
                        <p className="mt-1 text-sm text-brand-slate">
                          Everything look right? You can still edit any section.
                        </p>
                      </div>
                    </div>
                    <ReviewSection
                      title="Your path"
                      items={[
                        ["User type", data.userType],
                        ["Institution", data.institutionType],
                        ...(reregister
                          ? ([
                              ["HIMTI position", data.membershipPosition],
                            ] as Array<[string, string]>)
                          : []),
                        [
                          "Membership period",
                          membershipPeriod?.label ?? "Unavailable",
                        ],
                      ]}
                      onEdit={() => goToStep(0)}
                    />
                    <ReviewSection
                      title="About you"
                      items={[
                        ["Full name", data.name],
                        ["WhatsApp number", data.phone],
                        ["Google email", data.personalEmail],
                        ["LINE ID", data.lineId || "Not provided"],
                      ]}
                      onEdit={() => goToStep(1)}
                    />
                    <ReviewSection
                      title="Institution"
                      items={institutionReviewItems(data, options.data)}
                      onEdit={() => goToStep(2)}
                    />
                  </div>
                )}
              </div>
              <div className="mt-8 flex items-center gap-2 border-t border-brand-blue/10 pt-5">
                <Button
                  type="button"
                  variant="outline"
                  className={`min-h-11 px-3 sm:px-5 ${step === 0 ? "invisible" : ""}`}
                  onClick={() => {
                    clearErrors();
                    goToStep(step - 1);
                  }}
                >
                  <ArrowLeft className="mr-1 size-4 sm:mr-2" /> Back
                </Button>
                {step < 3 ? (
                  <Button
                    key="continue"
                    type="submit"
                    className="min-h-11 flex-1 sm:ml-auto sm:flex-none"
                  >
                    Continue <ArrowRight className="ml-2 size-4" />
                  </Button>
                ) : (
                  <Button
                    key="submit"
                    type="submit"
                    className="min-h-11 flex-1 sm:ml-auto sm:flex-none"
                    disabled={saveProfile.isPending}
                  >
                    {saveProfile.isPending
                      ? "Saving..."
                      : reregister
                        ? "Submit reregistration"
                        : "Submit registration"}{" "}
                    <Send className="ml-2 size-4" />
                  </Button>
                )}
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}

function institutionReviewItems(
  data: RegistrationData,
  options?: UserRegistrationOptions,
): [string, string][] {
  const optionName = (
    items: UserRegistrationOptions["universities"],
    id: string,
  ) => items.find((item) => item.id === id)?.name ?? "Unavailable";

  if (data.institutionType === "BINUS") {
    const items: [string, string][] = [
      [
        "University",
        options?.universities.find((item) =>
          item.name.toLowerCase().includes("binus"),
        )?.name ?? "BINUS",
      ],
      ["BINUS region", optionName(options?.binusRegions ?? [], data.region)],
      ["BINUS email", data.binusEmail],
    ];
    if (data.userType === "Student")
      return [
        ...items,
        ["NIM", data.nim],
        ["BINUSian batch", data.batch],
        ["BINUS major", optionName(options?.studyPrograms ?? [], data.major)],
      ];
    return [
      ...items,
      data.userType === "Lecturer"
        ? ["Department / program", data.department]
        : ["Affiliation / role", data.affiliation],
    ];
  }

  if (data.userType === "Student")
    return [
      ["University", data.university],
      ["Student ID / NIM", data.nim],
      ["Major", data.major],
    ];
  if (data.userType === "Lecturer")
    return [
      ["University / institution", data.university],
      ["Department / program", data.department],
    ];
  return [
    ["Institution / organization", data.institution],
    ["Affiliation / role", data.affiliation],
  ];
}

function ReviewSection({
  title,
  items,
  onEdit,
}: {
  title: string;
  items: [string, string][];
  onEdit: () => void;
}) {
  return (
    <section className="mt-5 rounded-2xl border border-brand-blue/10 bg-brand-pale/40 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-brand-navy">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${title.toLowerCase()}`}
          className="-my-2 -mr-2 flex min-h-11 items-center gap-1 rounded-lg px-3 text-xs font-bold text-brand-blue focus:outline-none focus:ring-2 focus:ring-ring"
        >
          <Pencil className="size-3" /> Edit
        </button>
      </div>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        {items.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-brand-slate">{label}</dt>
            <dd className="break-words font-semibold text-brand-ink">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
