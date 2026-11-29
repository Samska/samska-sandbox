import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatAmount } from "../formatAmount";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import StatusMessage from "../ui/StatusMessage";
import {
  createDiscountCode,
  DiscountApiError,
  listDiscountCodes,
  updateDiscountCode,
  type DiscountCode,
  type DiscountCodeInput,
  type DiscountKind,
} from "./discountApi";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

type Load = { state: "loading" } | { state: "error" } | { state: "ready"; codes: DiscountCode[] };
type Draft = {
  code: string;
  kind: DiscountKind;
  value: string;
  expiresOn: string;
  usageLimit: string;
  editing: boolean;
};

const emptyDraft: Draft = {
  code: "",
  kind: "PERCENT",
  value: "",
  expiresOn: "",
  usageLimit: "",
  editing: false,
};

export default function AdminDiscountCodes() {
  useLanguage();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
    let active = true;

    listDiscountCodes().then(
      (codes) => active && setLoad({ state: "ready", codes }),
      () => active && setLoad({ state: "error" }),
    );

    return () => {
      active = false;
    };
  }, []);

  function replace(saved: DiscountCode) {
    setLoad((current) => {
      if (current.state !== "ready") {
        return current;
      }

      const exists = current.codes.some((code) => code.code === saved.code);

      return {
        state: "ready",
        codes: exists
          ? current.codes.map((code) => (code.code === saved.code ? saved : code))
          : [saved, ...current.codes],
      };
    });
  }

  async function toggle(code: DiscountCode) {
    setNotice(null);
    setFailure(null);

    try {
      replace(await updateDiscountCode({ ...inputOf(code), active: !code.active }));
      setNotice(`${code.code} ${code.active ? "deactivated" : "activated"}.`);
    } catch {
      setFailure(t("adminDiscountCodes.changeFailed"));
    }
  }

  return (
    <section className="grid gap-5" aria-labelledby="discount-codes-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1
          id="discount-codes-heading"
          ref={headingRef}
          tabIndex={-1}
          className="text-[clamp(1.5rem,3vw,2.125rem)] tracking-[-0.025em] text-ink"
        >
          {t("adminDiscountCodes.discountCodes")}
        </h1>
        <Button onClick={() => setDraft({ ...emptyDraft })} disabled={draft !== null}>
          {t("adminDiscountCodes.newCode")}
        </Button>
      </div>
      {notice !== null ? <StatusMessage tone="success">{notice}</StatusMessage> : null}
      {failure !== null ? <StatusMessage tone="error">{failure}</StatusMessage> : null}
      {draft !== null ? (
        <CodeForm
          draft={draft}
          onCancel={() => setDraft(null)}
          onSaved={(saved) => {
            replace(saved);
            setDraft(null);
            setNotice(draft.editing ? `${saved.code} saved.` : `${saved.code} created.`);
          }}
        />
      ) : null}
      {load.state === "loading" ? (
        <StatusMessage tone="neutral">{t("adminDiscountCodes.loadingCodes")}</StatusMessage>
      ) : null}
      {load.state === "error" ? (
        <StatusMessage tone="error">{t("adminDiscountCodes.theDiscountCodesCould")}</StatusMessage>
      ) : null}
      {load.state === "ready" && load.codes.length === 0 ? (
        <p className="text-muted">{t("adminDiscountCodes.noCodesYetCreate")}</p>
      ) : null}
      {load.state === "ready" && load.codes.length > 0 ? (
        <ul
          className="m-0 grid list-none gap-3 p-0"
          aria-label={t("adminDiscountCodes.discountCodes")}
        >
          {load.codes.map((code) => (
            <li
              key={code.code}
              className="flex flex-wrap items-center justify-between gap-3 rounded-sm border-[1.5px] border-ink bg-surface px-4 py-3"
            >
              <div>
                <p className="font-mono text-lg font-semibold">{code.code}</p>
                <p className="text-sm text-muted">
                  {t("adminDiscountCodes.summary", {
                    discount: code.kind === "PERCENT" ? `${code.value}%` : formatAmount(code.value),
                    used: code.used,
                    limit: code.usageLimit ?? "∞",
                    expires: code.expiresOn ?? t("adminDiscountCodes.never"),
                  })}
                </p>
              </div>
              <span className="rounded-[3px] border-[1.5px] border-ink px-2 font-mono text-xs font-semibold uppercase">
                {status(code)}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={draft !== null}
                  onClick={() => setDraft(draftOf(code))}
                  aria-label={t("adminDiscountCodes.edit", { code: code.code })}
                >
                  {t("adminDiscountCodes.editShort")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void toggle(code)}
                  aria-label={t("adminDiscountCodes.toggleLabel", {
                    action: code.active
                      ? t("adminDiscountCodes.deactivate")
                      : t("adminDiscountCodes.activate"),
                    code: code.code,
                  })}
                >
                  {code.active
                    ? t("adminDiscountCodes.deactivate")
                    : t("adminDiscountCodes.activate")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function status(code: DiscountCode): string {
  if (!code.active) {
    return t("adminDiscountCodes.inactive");
  }

  if (code.expiresOn !== null && code.expiresOn < new Date().toISOString().slice(0, 10)) {
    return t("adminDiscountCodes.expired");
  }

  if (code.usageLimit !== null && code.used >= code.usageLimit) {
    return t("adminDiscountCodes.usedUp");
  }

  return t("adminDiscountCodes.active");
}

function inputOf(code: DiscountCode): DiscountCodeInput {
  return {
    code: code.code,
    kind: code.kind,
    value: code.value,
    expiresOn: code.expiresOn,
    usageLimit: code.usageLimit,
    active: code.active,
  };
}

function draftOf(code: DiscountCode): Draft {
  return {
    code: code.code,
    kind: code.kind,
    value: String(code.value),
    expiresOn: code.expiresOn ?? "",
    usageLimit: code.usageLimit === null ? "" : String(code.usageLimit),
    editing: true,
  };
}

function CodeForm({
  draft,
  onCancel,
  onSaved,
}: {
  draft: Draft;
  onCancel: () => void;
  onSaved: (saved: DiscountCode) => void;
}) {
  useLanguage();
  const [fields, setFields] = useState(draft);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [valueError, setValueError] = useState<string | null>(null);
  const [expiryError, setExpiryError] = useState<string | null>(null);
  const [limitError, setLimitError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    codeRef.current?.focus();
  }, []);

  function set(change: Partial<Draft>) {
    setFields((current) => ({ ...current, ...change }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFailure(null);
    const code = fields.code.trim().toUpperCase();
    const value = Number(fields.value);
    const limit = fields.usageLimit.trim();
    const expires = fields.expiresOn.trim();
    const nextCodeError = /^[A-Z0-9]{3,20}$/.test(code) ? null : t("adminDiscountCodes.codeFormat");
    const nextValueError =
      fields.value.trim() !== "" &&
      Number.isFinite(value) &&
      value > 0 &&
      (fields.kind !== "PERCENT" || value <= 100)
        ? null
        : fields.kind === "PERCENT"
          ? t("adminDiscountCodes.percentRange")
          : t("adminDiscountCodes.amountRange");
    const nextExpiryError =
      expires === "" || /^\d{4}-\d{2}-\d{2}$/.test(expires)
        ? null
        : t("adminDiscountCodes.dateFormat");
    const nextLimitError =
      limit === "" || (Number.isInteger(Number(limit)) && Number(limit) > 0)
        ? null
        : t("adminDiscountCodes.limitFormat");
    setCodeError(nextCodeError);
    setValueError(nextValueError);
    setExpiryError(nextExpiryError);
    setLimitError(nextLimitError);

    if (nextCodeError || nextValueError || nextExpiryError || nextLimitError) {
      return;
    }

    const input: DiscountCodeInput = {
      code,
      kind: fields.kind,
      value,
      expiresOn: expires === "" ? null : expires,
      usageLimit: limit === "" ? null : Number(limit),
      active: true,
    };
    setPending(true);

    try {
      onSaved(fields.editing ? await updateDiscountCode(input) : await createDiscountCode(input));
    } catch (caught) {
      if (caught instanceof DiscountApiError && caught.kind === "exists") {
        setCodeError(t("adminDiscountCodes.exists"));
      } else if (caught instanceof DiscountApiError && caught.kind === "invalid") {
        setFailure(caught.detail ?? t("adminDiscountCodes.invalid"));
      } else {
        setFailure(t("adminDiscountCodes.saveFailed"));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      noValidate
      className="grid gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5 shadow-card"
      onSubmit={(event) => void submit(event)}
      aria-label={
        fields.editing
          ? t("adminDiscountCodes.edit", { code: fields.code })
          : t("adminDiscountCodes.newCode")
      }
    >
      <h2 className="text-lg text-ink">
        {fields.editing
          ? t("adminDiscountCodes.edit", { code: fields.code })
          : t("adminDiscountCodes.newCode")}
      </h2>
      {failure !== null ? <StatusMessage tone="error">{failure}</StatusMessage> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="code-code" label={t("adminDiscountCodes.code")} error={codeError}>
          {(control) => (
            <input
              {...control}
              ref={codeRef}
              type="text"
              maxLength={20}
              value={fields.code}
              readOnly={fields.editing}
              onChange={(event) => set({ code: event.target.value })}
            />
          )}
        </FormField>
        <FormField id="code-kind" label={t("adminDiscountCodes.type")} error={null}>
          {(control) => (
            <select
              {...control}
              value={fields.kind}
              onChange={(event) => set({ kind: event.target.value as DiscountKind })}
            >
              <option value="PERCENT">{t("adminDiscountCodes.percent")}</option>
              <option value="FIXED">{t("adminDiscountCodes.fixedAmount")}</option>
            </select>
          )}
        </FormField>
        <FormField id="code-value" label={t("adminDiscountCodes.value")} error={valueError}>
          {(control) => (
            <input
              {...control}
              type="text"
              inputMode="decimal"
              value={fields.value}
              onChange={(event) => set({ value: event.target.value })}
            />
          )}
        </FormField>
        <FormField
          id="code-expires"
          label={t("adminDiscountCodes.expiresOptional")}
          error={expiryError}
        >
          {(control) => (
            <input
              {...control}
              type="text"
              placeholder="2027-03-31"
              value={fields.expiresOn}
              onChange={(event) => set({ expiresOn: event.target.value })}
            />
          )}
        </FormField>
        <FormField
          id="code-limit"
          label={t("adminDiscountCodes.usageLimitOptional")}
          error={limitError}
        >
          {(control) => (
            <input
              {...control}
              type="text"
              inputMode="numeric"
              value={fields.usageLimit}
              onChange={(event) => set({ usageLimit: event.target.value })}
            />
          )}
        </FormField>
      </div>
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {fields.editing ? t("adminDiscountCodes.saveCode") : t("adminDiscountCodes.createCode")}
        </Button>
        <Button variant="quiet" onClick={onCancel} disabled={pending}>
          {t("adminDiscountCodes.cancel")}
        </Button>
      </div>
    </form>
  );
}
