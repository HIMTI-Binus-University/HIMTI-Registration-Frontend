import axios from "axios";
import { ArrowLeft, Check, ChevronDown, Send } from "lucide-react";
import { useId, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { Link, useSearchParams } from "react-router-dom";
import { parseApiError } from "@/api/api-error";
import {
  useCurrentUser,
  useSendUserEmailVerification,
  useUpdateCurrentUserProfile,
  useUserRegistrationOptions,
  type UserOption,
  type UserProfile,
  type UserRegistrationOptions,
} from "@/api/users/queries";
import { Button } from "@/components/ui/button";
import { sanitizeReturnPath } from "@/utils/return-path";
import { buildProfilePayload } from "./payload";
import { normalizePhone } from "./phone";
import {
  validateProfile,
  type ProfileFieldErrors,
  type ProfileFormState,
} from "./validation";

const inputClass =
  "h-11 w-full rounded-xl border border-brand-blue/15 bg-white px-3 text-base outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/15 aria-[invalid=true]:border-red-600 disabled:bg-slate-100 disabled:text-brand-slate sm:text-sm";

/** Until the lists arrive, or when they cannot load, the saved choice still shows by name. */
const optionsOrSaved = (
  options: UserOption[] | undefined,
  saved: UserOption | null,
) => options ?? (saved ? [saved] : []);

const stillOffered = (options: UserOption[] | undefined, id: string) =>
  !options || options.some((option) => option.id === id) ? id : "";

function saveErrorMessage(error: unknown) {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  if (status === 401)
    return "Your session has ended. Sign in again, then save your changes.";
  if (status && status < 500) return parseApiError(error).message;
  return "Your profile could not be saved. Please try again.";
}

export default function ProfileEditPage() {
  const query = useCurrentUser();
  const options = useUserRegistrationOptions();
  const [searchParams] = useSearchParams();
  const returnTo = sanitizeReturnPath(
    searchParams.get("returnTo"),
    "/dashboard",
  );

  if (!query.data) return null;
  return (
    <ProfileEditForm
      profile={query.data}
      options={options.data}
      optionsPending={options.isPending}
      optionsFailed={options.isError && !options.data}
      retryOptions={() => void options.refetch()}
      refetch={query.refetch}
      returnTo={returnTo}
    />
  );
}

function ProfileEditForm({
  profile,
  options,
  optionsPending,
  optionsFailed,
  retryOptions,
  refetch,
  returnTo,
}: {
  profile: UserProfile;
  options?: UserRegistrationOptions;
  optionsPending: boolean;
  optionsFailed: boolean;
  retryOptions: () => void;
  refetch: () => Promise<{ isError: boolean; data?: UserProfile }>;
  returnTo: string;
}) {
  const updateProfile = useUpdateCurrentUserProfile();
  const sendVerification = useSendUserEmailVerification();
  const formRef = useRef<HTMLFormElement>(null);
  const [data, setData] = useState<ProfileFormState>({
    memberType: profile.memberType,
    institutionType: profile.institutionType ?? "",
    name: profile.name,
    phoneNumber: profile.phoneNumber ?? "",
    lineId: profile.lineId ?? "",
    universityId: profile.universityId ?? "",
    studyProgramId: profile.studyProgramId ?? "",
    regionId: profile.regionId ?? "",
    nim: profile.nim ?? "",
    universityName: profile.universityName ?? profile.university?.name ?? "",
    studyProgramName:
      profile.studyProgramName ?? profile.studyProgram?.name ?? "",
    department: profile.department ?? "",
    affiliation: profile.affiliation ?? "",
  });
  const [errors, setErrors] = useState<ProfileFieldErrors>({});
  const [binusEmail, setBinusEmail] = useState(profile.outlookEmail ?? "");
  const [verificationSent, setVerificationSent] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [verificationError, setVerificationError] = useState("");
  const isVerified = (user: UserProfile) =>
    user.outlookEmailVerified &&
    user.outlookEmail?.toLowerCase() === binusEmail.trim().toLowerCase();
  const emailVerified = isVerified(profile);
  const isLecturer = data.memberType === "LECTURER";
  const isOther = data.memberType === "OTHER";
  const isStudent = !isLecturer && !isOther;
  const isBinus = data.institutionType === "BINUS";

  const update = (name: keyof ProfileFormState, value: string) => {
    setData((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };
  /** Shows the messages, then moves to the first one so it cannot be missed on a phone. */
  const showErrors = (next: ProfileFieldErrors) => {
    flushSync(() => setErrors(next));
    formRef.current
      ?.querySelector<HTMLElement>("[aria-invalid=true], [data-invalid=true]")
      ?.focus();
  };
  const field = (name: keyof ProfileFormState) => ({
    name,
    value: data[name] ?? "",
    error: errors[name],
    onChange: (value: string) => update(name, value),
  });

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (updateProfile.isPending) return;
    setError("");
    const phoneNumber = normalizePhone(data.phoneNumber);
    if (phoneNumber !== data.phoneNumber) update("phoneNumber", phoneNumber);
    // A saved study program or region can be retired. The select then shows
    // "Choose one", so the hidden old id must not count as an answer.
    const invalid = validateProfile({
      ...data,
      studyProgramId: stillOffered(options?.studyPrograms, data.studyProgramId),
      regionId: stillOffered(options?.binusRegions, data.regionId),
    });
    if (Object.keys(invalid).length || !data.institutionType) {
      showErrors(invalid);
      return;
    }
    if (isBinus && !emailVerified) {
      setError("Verify your BINUS email before saving");
      return;
    }
    updateProfile.mutate(
      buildProfilePayload(
        { ...data, institutionType: data.institutionType },
        options?.universities.find(
          (university) =>
            university.shortName?.toUpperCase() === "BINUS" ||
            university.name.toUpperCase() === "BINUS UNIVERSITY",
        )?.id,
      ),
      {
        onSuccess: () => setSaved(true),
        onError: (requestError) => {
          setError(saveErrorMessage(requestError));
          const { fieldErrors } = parseApiError(requestError);
          if (Object.keys(fieldErrors).length) showErrors(fieldErrors);
        },
      },
    );
  };

  if (saved)
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-4">
        <section className="w-full max-w-lg rounded-3xl bg-white p-8 text-center shadow-xl">
          <Check
            className="mx-auto size-12 text-brand-blue"
            aria-hidden="true"
          />
          <h1
            ref={(heading) => heading?.focus()}
            tabIndex={-1}
            className="mt-5 text-3xl font-bold text-brand-navy outline-none"
          >
            Profile updated
          </h1>
          <p className="mt-3 text-sm text-brand-slate">
            Your changes have been saved.
          </p>
          <Button asChild className="mt-7">
            <Link to={returnTo}>
              {returnTo === "/dashboard" ? "Return to dashboard" : "Continue"}
            </Link>
          </Button>
        </section>
      </main>
    );

  return (
    <main className="min-h-dvh bg-background px-4 py-5 sm:py-8">
      <div className="mx-auto max-w-2xl">
        <Link
          to={returnTo}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg pr-3 text-sm font-bold text-brand-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Back
        </Link>
        <form
          ref={formRef}
          noValidate
          onSubmit={save}
          className="mt-3 rounded-3xl border border-white/80 bg-white p-5 shadow-xl sm:mt-4 sm:p-9"
        >
          <h1 className="text-3xl font-bold text-brand-navy">
            Edit registration profile
          </h1>
          <p className="mt-3 text-sm leading-6 text-brand-slate">
            Keep the personal and institution details used for event
            registration up to date.
          </p>

          <div className="mt-7 grid gap-5 sm:grid-cols-2">
            <Field
              {...field("name")}
              label="Full name"
              autoComplete="name"
              required
            />
            <Field
              {...field("phoneNumber")}
              label="WhatsApp / phone number"
              type="tel"
              autoComplete="tel"
              onBlur={() =>
                setData((current) => ({
                  ...current,
                  phoneNumber: normalizePhone(current.phoneNumber),
                }))
              }
              required
            />
            <Field {...field("lineId")} label="LINE ID" />
            <Field
              name="email"
              label="Google email"
              value={profile.email}
              disabled
            />
          </div>

          <fieldset className="mt-7">
            <legend className="text-sm font-bold text-brand-navy">
              Institution
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {(["BINUS", "NON_BINUS"] as const).map((institutionType) => (
                <button
                  key={institutionType}
                  type="button"
                  aria-pressed={data.institutionType === institutionType}
                  aria-describedby={
                    errors.institutionType ? "institution-error" : undefined
                  }
                  data-invalid={Boolean(errors.institutionType)}
                  onClick={() => update("institutionType", institutionType)}
                  className={`min-h-12 rounded-2xl border px-4 text-sm font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-ring ${data.institutionType === institutionType ? "border-brand-blue bg-brand-pale text-brand-blue" : "border-brand-blue/15 text-brand-navy"}`}
                >
                  {institutionType === "BINUS" ? "BINUS" : "Non-BINUS"}
                </button>
              ))}
            </div>
            {errors.institutionType && (
              <FieldError id="institution-error">
                {errors.institutionType}
              </FieldError>
            )}
          </fieldset>

          {isBinus && optionsFailed && (
            <div
              role="alert"
              className="mt-6 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm text-red-700">
                {isStudent
                  ? "The study program and region lists could not be loaded."
                  : "The region list could not be loaded."}{" "}
                You can still change your other details.
              </p>
              <Button
                type="button"
                variant="outline"
                className="shrink-0 bg-white"
                onClick={retryOptions}
              >
                Try again
              </Button>
            </div>
          )}

          {data.institutionType && (
            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              {!isBinus && (
                <Field
                  {...field("universityName")}
                  label={
                    isStudent
                      ? "University"
                      : isLecturer
                        ? "University / institution"
                        : "Institution / organization"
                  }
                  autoComplete="organization"
                  required
                />
              )}
              {isBinus && isStudent && (
                <SelectField
                  {...field("studyProgramId")}
                  label="Study program"
                  options={optionsOrSaved(
                    options?.studyPrograms,
                    profile.studyProgram,
                  )}
                  loading={optionsPending}
                />
              )}
              {!isBinus && isStudent && (
                <Field
                  {...field("studyProgramName")}
                  label="Study program"
                  required
                />
              )}
              {isBinus && (
                <SelectField
                  {...field("regionId")}
                  label="Region"
                  options={optionsOrSaved(
                    options?.binusRegions,
                    profile.region,
                  )}
                  loading={optionsPending}
                />
              )}
              {isBinus && isStudent && (
                <Field
                  {...field("nim")}
                  label="NIM"
                  inputMode="numeric"
                  onChange={(value) =>
                    update("nim", value.replace(/[^0-9]/g, "").slice(0, 10))
                  }
                  required
                />
              )}
              {isLecturer && (
                <Field
                  {...field("department")}
                  label="Department / program"
                  required
                />
              )}
              {isOther && (
                <Field
                  {...field("affiliation")}
                  label="Affiliation / role"
                  required
                />
              )}
              {isBinus && (
                <VerificationPanel
                  binusEmail={binusEmail}
                  emailVerified={emailVerified}
                  verificationSent={verificationSent}
                  verificationError={verificationError}
                  pending={sendVerification.isPending}
                  onEmailChange={(value) => {
                    setBinusEmail(value);
                    setVerificationSent(false);
                    setVerificationError("");
                  }}
                  onSend={() => {
                    setVerificationError("");
                    const email = binusEmail.trim();
                    if (!/^[^\s@]+@binus\.(ac\.id|edu)$/i.test(email)) {
                      setVerificationError(
                        "Use your @binus.ac.id or @binus.edu email.",
                      );
                      return;
                    }
                    sendVerification.mutate(email, {
                      onSuccess: () => setVerificationSent(true),
                      onError: () =>
                        setVerificationError(
                          "Verification could not be sent. Please try again.",
                        ),
                    });
                  }}
                  onCheck={() => {
                    setVerificationError("");
                    void refetch().then((result) => {
                      if (result.isError)
                        setVerificationError(
                          "Verification status could not be checked. Please try again.",
                        );
                      else if (result.data && !isVerified(result.data))
                        setVerificationError(
                          "This email is not verified yet. Open the link we sent, then check again.",
                        );
                    });
                  }}
                />
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-5 text-sm font-semibold text-red-700">
              {error}
            </p>
          )}
          <Button
            type="submit"
            className="mt-7 w-full sm:w-auto"
            disabled={updateProfile.isPending || (isBinus && optionsPending)}
          >
            {updateProfile.isPending ? "Saving..." : "Save profile"}
          </Button>
        </form>
      </div>
    </main>
  );
}

function VerificationPanel({
  binusEmail,
  emailVerified,
  verificationSent,
  verificationError,
  pending,
  onEmailChange,
  onSend,
  onCheck,
}: {
  binusEmail: string;
  emailVerified: boolean;
  verificationSent: boolean;
  verificationError: string;
  pending: boolean;
  onEmailChange: (value: string) => void;
  onSend: () => void;
  onCheck: () => void;
}) {
  return (
    <section className="rounded-2xl border border-brand-blue/15 bg-brand-pale/40 p-4 sm:col-span-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-bold text-brand-navy">BINUS Outlook email</h2>
          <p
            id="binus-email-hint"
            className="mt-1 text-xs leading-5 text-brand-slate"
          >
            Your Outlook address must be verified before this profile can be
            saved.
          </p>
        </div>
        {emailVerified && (
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
            Verified
          </span>
        )}
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          aria-label="BINUS Outlook email"
          type="email"
          autoComplete="off"
          aria-describedby="binus-email-hint"
          value={binusEmail}
          required
          onChange={(event) => onEmailChange(event.target.value)}
          className={`${inputClass} min-w-0 shrink-0 sm:flex-1 sm:shrink`}
        />
        {!emailVerified && (
          <Button
            type="button"
            variant="outline"
            disabled={!binusEmail || pending}
            onClick={onSend}
          >
            <Send className="mr-2 size-4" aria-hidden="true" />{" "}
            {pending ? "Sending..." : "Send verification"}
          </Button>
        )}
      </div>
      {verificationSent && (
        <p className="mt-3 text-sm text-brand-slate" role="status">
          Verification sent. After opening the link, return here and{" "}
          <button
            type="button"
            className="rounded font-bold text-brand-blue underline focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={onCheck}
          >
            check status
          </button>
          .
        </p>
      )}
      {verificationError && (
        <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
          {verificationError}
        </p>
      )}
    </section>
  );
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="mt-1.5 text-sm font-medium text-red-700">
      {children}
    </p>
  );
}

function SelectField({
  name,
  label,
  value,
  error,
  options,
  onChange,
  loading,
}: {
  name: string;
  label: string;
  value: string;
  error?: string;
  options: UserOption[];
  onChange: (value: string) => void;
  loading: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold text-brand-ink">
        {label}
      </label>
      <span className="relative mt-2 block">
        <select
          id={id}
          name={name}
          value={options.some((option) => option.id === value) ? value : ""}
          required
          disabled={loading}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          className={`${inputClass} appearance-none pr-9`}
        >
          <option value="">{loading ? "Loading..." : "Choose one"}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-3 size-5 text-brand-slate"
          aria-hidden="true"
        />
      </span>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}

function Field({
  name,
  label,
  value,
  error,
  onChange,
  onBlur,
  type = "text",
  inputMode,
  autoComplete = "off",
  required = false,
  disabled = false,
}: {
  name: string;
  label: string;
  value: string;
  error?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  type?: string;
  inputMode?: "numeric";
  autoComplete?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold text-brand-ink">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        value={value}
        required={required}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange?.(event.target.value)}
        onBlur={onBlur}
        className={`mt-2 ${inputClass}`}
      />
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </div>
  );
}
