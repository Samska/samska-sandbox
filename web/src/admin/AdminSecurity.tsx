import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import StatusMessage from "../ui/StatusMessage";
import QrCode from "./QrCode";
import {
  TwoStepApiError,
  beginSetup,
  disableTwoStep,
  enableTwoStep,
  newRecoveryCodes,
  readStatus,
  type TwoStepErrorKind,
  type TwoStepSetup,
  type TwoStepStatus,
} from "./twoStepApi";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

const errorMessages: Record<TwoStepErrorKind, string> = {
  get "invalid-code"() {
    return t("adminSecurity.thatCodeDidNot");
  },
  get locked() {
    return t("adminSecurity.tooManyWrongCodes");
  },
  get unavailable() {
    return t("adminSecurity.unavailable");
  },
  get network() {
    return t("adminSecurity.theServerCouldNot");
  },
  get server() {
    return t("adminSecurity.somethingWentWrongTry");
  },
};

type View =
  | { name: "loading" }
  | { name: "failed"; message: string }
  | { name: "status"; status: TwoStepStatus }
  | { name: "scan"; setup: TwoStepSetup }
  | { name: "confirm"; setup: TwoStepSetup }
  | { name: "recovery"; codes: string[] }
  | { name: "turn-off" }
  | { name: "new-codes" };

function messageFor(caught: unknown): string {
  return errorMessages[caught instanceof TwoStepApiError ? caught.kind : "server"];
}

export default function AdminSecurity() {
  useLanguage();
  const [view, setView] = useState<View>({ name: "loading" });
  const headingRef = useRef<HTMLHeadingElement>(null);

  const showStatus = useCallback(() => {
    setView({ name: "loading" });
    readStatus().then(
      (status) => setView({ name: "status", status }),
      (caught: unknown) => setView({ name: "failed", message: messageFor(caught) }),
    );
  }, []);

  useEffect(showStatus, [showStatus]);

  useEffect(() => {
    if (view.name !== "loading") {
      headingRef.current?.focus();
    }
  }, [view.name]);

  switch (view.name) {
    case "loading":
      return (
        <StatusMessage tone="pending">{t("adminSecurity.loadingSecuritySettings")}</StatusMessage>
      );
    case "failed":
      return (
        <div className="grid max-w-xl gap-4">
          <StatusMessage tone="error">{view.message}</StatusMessage>
          <div>
            <Button onClick={showStatus}>{t("adminSecurity.tryAgain")}</Button>
          </div>
        </div>
      );
    case "status":
      return (
        <StatusView
          status={view.status}
          headingRef={headingRef}
          onSetup={() =>
            beginSetup().then(
              (setup) => setView({ name: "scan", setup }),
              (caught: unknown) => setView({ name: "failed", message: messageFor(caught) }),
            )
          }
          onTurnOff={() => setView({ name: "turn-off" })}
          onNewCodes={() => setView({ name: "new-codes" })}
        />
      );
    case "scan":
      return (
        <ScanView
          setup={view.setup}
          headingRef={headingRef}
          onNext={() => setView({ name: "confirm", setup: view.setup })}
          onCancel={showStatus}
        />
      );
    case "confirm":
      return (
        <CodeStep
          title={t("adminSecurity.confirmTheCode")}
          intro={t("adminSecurity.enterThe6Digit")}
          action={t("adminSecurity.turnOn")}
          headingRef={headingRef}
          steps={2}
          submit={(code) =>
            enableTwoStep(view.setup.setupToken, code).then((codes) =>
              setView({ name: "recovery", codes }),
            )
          }
          onBack={() => setView({ name: "scan", setup: view.setup })}
          backLabel={t("adminSecurity.back")}
        />
      );
    case "recovery":
      return <RecoveryView codes={view.codes} headingRef={headingRef} onDone={showStatus} />;
    case "turn-off":
      return (
        <CodeStep
          title={t("adminSecurity.turnOffTwoStep")}
          intro={t("adminSecurity.yourAccountWillBe")}
          action={t("adminSecurity.turnOff")}
          danger
          headingRef={headingRef}
          submit={(code) => disableTwoStep(code).then(showStatus)}
          onBack={showStatus}
          backLabel={t("adminSecurity.keepItOn")}
        />
      );
    case "new-codes":
      return (
        <CodeStep
          title={t("adminSecurity.makeNewRecoveryCodes")}
          intro={t("adminSecurity.newRecoveryCodesReplace2")}
          action={t("adminSecurity.makeNewCodes")}
          headingRef={headingRef}
          submit={(code) =>
            newRecoveryCodes(code).then((codes) => setView({ name: "recovery", codes }))
          }
          onBack={showStatus}
          backLabel={t("adminSecurity.cancel")}
        />
      );
  }
}

type HeadingRef = React.RefObject<HTMLHeadingElement | null>;

function Heading({ headingRef, children }: { headingRef: HeadingRef; children: string }) {
  return (
    <h1
      ref={headingRef}
      tabIndex={-1}
      className="text-[clamp(2.2rem,6vw,3.6rem)] font-black uppercase leading-[0.95] [font-stretch:75%]"
    >
      {children}
    </h1>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <section className="grid gap-3 rounded-sm border-[1.5px] border-ink bg-surface p-4">
      {children}
    </section>
  );
}

function StepList({ current }: { current: 1 | 2 | 3 }) {
  useLanguage();
  const names = [
    t("adminSecurity.scan"),
    t("adminSecurity.confirm"),
    t("adminSecurity.saveRecoveryCodes"),
  ];

  return (
    <ol className="flex flex-wrap gap-2 font-mono text-[0.72rem] uppercase tracking-[0.08em] text-muted">
      {names.map((name, index) => (
        <li
          key={name}
          aria-current={index + 1 === current ? "step" : undefined}
          className={index + 1 === current ? "font-bold text-ink" : undefined}
        >
          {index + 1} {name}
        </li>
      ))}
    </ol>
  );
}

function StatusView({
  status,
  headingRef,
  onSetup,
  onTurnOff,
  onNewCodes,
}: {
  status: TwoStepStatus;
  headingRef: HeadingRef;
  onSetup: () => void;
  onTurnOff: () => void;
  onNewCodes: () => void;
}) {
  useLanguage();
  return (
    <div className="grid max-w-xl gap-5">
      <div className="grid gap-1">
        <span className="font-mono text-[0.72rem] uppercase tracking-[0.12em] text-muted">
          {t("adminSecurity.adminSecurity")}
        </span>
        <Heading headingRef={headingRef}>{t("adminSecurity.security")}</Heading>
      </div>
      <Card>
        <h2 className="text-lg font-extrabold uppercase">
          {t("adminSecurity.twoStepHeading")}{" "}
          <span className="rounded-full border-[1.5px] border-current px-2 font-mono text-[0.66rem] font-semibold">
            {status.enabled ? t("adminSecurity.on") : t("adminSecurity.off")}
          </span>
        </h2>
        {status.enabled ? (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="font-mono text-[0.72rem] uppercase tracking-[0.08em] text-muted">
                {t("adminSecurity.turnedOn")}
              </dt>
              <dd>{status.enabledAt === null ? "" : formatDate(status.enabledAt)}</dd>
              <dt className="font-mono text-[0.72rem] uppercase tracking-[0.08em] text-muted">
                {t("adminSecurity.recoveryCodes")}
              </dt>
              <dd>{t("adminSecurity.recoveryLeft", { count: status.recoveryCodesLeft })}</dd>
            </dl>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" onClick={onNewCodes}>
                {t("adminSecurity.makeNewRecoveryCodes")}
              </Button>
              <Button variant="danger" onClick={onTurnOff}>
                {t("adminSecurity.turnOff")}
              </Button>
            </div>
            <p className="text-sm text-muted">{t("adminSecurity.newRecoveryCodesReplace")}</p>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">{t("adminSecurity.yourAccountControlsThe")}</p>
            {status.available ? (
              <div>
                <Button onClick={onSetup}>{t("adminSecurity.setUpTwoStep")}</Button>
              </div>
            ) : (
              <StatusMessage tone="neutral">{errorMessages.unavailable}</StatusMessage>
            )}
          </>
        )}
      </Card>
      {status.enabled ? null : (
        <p className="text-sm text-muted">{t("adminSecurity.optionalYouCanTurn")}</p>
      )}
    </div>
  );
}

function formatDate(iso: string): string {
  const date = new Date(iso);

  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

function ScanView({
  setup,
  headingRef,
  onNext,
  onCancel,
}: {
  setup: TwoStepSetup;
  headingRef: HeadingRef;
  onNext: () => void;
  onCancel: () => void;
}) {
  useLanguage();
  const [copied, setCopied] = useState<"copied" | "failed" | null>(null);
  const spaced = setup.secret.replace(/(.{4})/g, "$1 ").trim();

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(setup.secret);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  }

  return (
    <div className="grid max-w-xl gap-5">
      <StepList current={1} />
      <Heading headingRef={headingRef}>{t("adminSecurity.scanTheCode")}</Heading>
      <Card>
        <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <QrCode value={setup.otpauthUri} label={t("adminSecurity.qrCodeForThe")} />
          <div className="grid content-start gap-3">
            <p className="text-sm text-muted">{t("adminSecurity.openYourAuthenticatorApp")}</p>
            <div className="grid gap-1.5">
              <span className="font-mono text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-muted">
                {t("adminSecurity.canTScanType")}
              </span>
              <code
                aria-label={t("adminSecurity.setupKey")}
                className="break-all rounded-sm border-[1.5px] border-dashed border-ink bg-surface-muted px-3 py-2.5 font-mono text-base tracking-[0.12em]"
              >
                {spaced}
              </code>
            </div>
            <div>
              <Button variant="secondary" size="sm" onClick={() => void copyKey()}>
                {t("adminSecurity.copyKey")}
              </Button>
            </div>
            {copied === "copied" ? (
              <StatusMessage tone="success">{t("adminSecurity.keyCopied")}</StatusMessage>
            ) : null}
            {copied === "failed" ? (
              <StatusMessage tone="error">{t("adminSecurity.couldNotCopyType")}</StatusMessage>
            ) : null}
          </div>
        </div>
      </Card>
      <div className="flex flex-wrap gap-2.5">
        <Button onClick={onNext}>{t("adminSecurity.next")}</Button>
        <Button variant="quiet" onClick={onCancel}>
          {t("adminSecurity.cancel")}
        </Button>
      </div>
      <p className="text-sm text-muted">{t("adminSecurity.theKeyIsShown")}</p>
    </div>
  );
}

function CodeStep({
  title,
  intro,
  action,
  danger = false,
  steps,
  headingRef,
  submit,
  onBack,
  backLabel,
}: {
  title: string;
  intro: string;
  action: string;
  danger?: boolean;
  steps?: 2;
  headingRef: HeadingRef;
  submit: (code: string) => Promise<unknown>;
  onBack: () => void;
  backLabel: string;
}) {
  useLanguage();
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      await submit(code);
    } catch (caught) {
      setError(messageFor(caught));
      setPending(false);
    }
  }

  return (
    <div className="grid max-w-xl gap-5">
      {steps === undefined ? null : <StepList current={steps} />}
      <Heading headingRef={headingRef}>{title}</Heading>
      <Card>
        <p className="text-sm text-muted">{intro}</p>
        <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
          <FormField id="two-step-code" label={t("adminSecurity.6DigitCode")} error={error}>
            {(control) => (
              <input
                {...control}
                className={`${control.className} min-h-14 text-center font-mono text-2xl tracking-[0.35em]`}
                type="text"
                name="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                disabled={pending}
              />
            )}
          </FormField>
          <p className="-mt-2 text-sm text-muted">{t("adminSecurity.codesChangeEvery30")}</p>
          <div className="flex flex-wrap gap-2.5">
            <Button
              type="submit"
              variant={danger ? "danger" : "primary"}
              disabled={pending || code.length !== 6}
            >
              {pending ? "Working..." : action}
            </Button>
            <Button variant="quiet" onClick={onBack} disabled={pending}>
              {backLabel}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function RecoveryView({
  codes,
  headingRef,
  onDone,
}: {
  codes: string[];
  headingRef: HeadingRef;
  onDone: () => void;
}) {
  useLanguage();
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState<"copied" | "failed" | null>(null);
  const text = codes.join("\n");

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("copied");
    } catch {
      setCopied("failed");
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([`${text}\n`], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "samska-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="grid max-w-xl gap-5">
      <StepList current={3} />
      <Heading headingRef={headingRef}>{t("adminSecurity.saveYourRecoveryCodes")}</Heading>
      <Card>
        <StatusMessage tone="success">{t("adminSecurity.twoStepSignIn")}</StatusMessage>
        <p className="text-sm text-muted">{t("adminSecurity.ifYouLoseYour")}</p>
        <ul
          aria-label={t("adminSecurity.recoveryCodes")}
          className="grid grid-cols-2 gap-2 font-mono text-base tracking-[0.08em]"
        >
          {codes.map((code) => (
            <li
              key={code}
              className="rounded-sm border-[1.5px] border-ink bg-surface px-2.5 py-2 text-center"
            >
              {code}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" size="sm" onClick={() => void copyAll()}>
            {t("adminSecurity.copyAll")}
          </Button>
          <Button variant="secondary" size="sm" onClick={download}>
            {t("adminSecurity.downloadTxt")}
          </Button>
        </div>
        {copied === "copied" ? (
          <StatusMessage tone="success">{t("adminSecurity.codesCopied")}</StatusMessage>
        ) : null}
        {copied === "failed" ? (
          <StatusMessage tone="error">{t("adminSecurity.couldNotCopyWrite")}</StatusMessage>
        ) : null}
        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            className="mt-1 size-5 accent-ink"
            checked={saved}
            onChange={(event) => setSaved(event.target.checked)}
          />
          <span>{t("adminSecurity.iSavedTheseCodes")}</span>
        </label>
        <div>
          <Button disabled={!saved} onClick={onDone}>
            {t("adminSecurity.done")}
          </Button>
        </div>
      </Card>
    </div>
  );
}
