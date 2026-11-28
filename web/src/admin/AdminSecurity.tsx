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

export const adminSecurityPath = "/admin/security";

const errorMessages: Record<TwoStepErrorKind, string> = {
  "invalid-code": "That code did not work. Check the time on your phone and try the newest code.",
  locked: "Too many wrong codes. Wait 5 minutes before trying again.",
  unavailable: "Two-step sign-in is not configured on this server.",
  network: "The server could not be reached. Try again.",
  server: "Something went wrong. Try again.",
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
      return <StatusMessage tone="pending">Loading security settings...</StatusMessage>;
    case "failed":
      return (
        <div className="grid max-w-xl gap-4">
          <StatusMessage tone="error">{view.message}</StatusMessage>
          <div>
            <Button onClick={showStatus}>Try again</Button>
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
          title="Confirm the code"
          intro="Enter the 6-digit code your app shows now. This proves the app is set up correctly."
          action="Turn on"
          headingRef={headingRef}
          steps={2}
          submit={(code) =>
            enableTwoStep(view.setup.setupToken, code).then((codes) =>
              setView({ name: "recovery", codes }),
            )
          }
          onBack={() => setView({ name: "scan", setup: view.setup })}
          backLabel="Back"
        />
      );
    case "recovery":
      return <RecoveryView codes={view.codes} headingRef={headingRef} onDone={showStatus} />;
    case "turn-off":
      return (
        <CodeStep
          title="Turn off two-step sign-in"
          intro="Your account will be protected by the password only. Enter a current code to confirm it is you."
          action="Turn off"
          danger
          headingRef={headingRef}
          submit={(code) => disableTwoStep(code).then(showStatus)}
          onBack={showStatus}
          backLabel="Keep it on"
        />
      );
    case "new-codes":
      return (
        <CodeStep
          title="Make new recovery codes"
          intro="New recovery codes replace the old ones. Enter a current code to confirm it is you."
          action="Make new codes"
          headingRef={headingRef}
          submit={(code) =>
            newRecoveryCodes(code).then((codes) => setView({ name: "recovery", codes }))
          }
          onBack={showStatus}
          backLabel="Cancel"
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
  const names = ["Scan", "Confirm", "Save recovery codes"];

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
  return (
    <div className="grid max-w-xl gap-5">
      <div className="grid gap-1">
        <span className="font-mono text-[0.72rem] uppercase tracking-[0.12em] text-muted">
          Admin · Security
        </span>
        <Heading headingRef={headingRef}>Security</Heading>
      </div>
      <Card>
        <h2 className="text-lg font-extrabold uppercase">
          Two-step sign-in{" "}
          <span className="rounded-full border-[1.5px] border-current px-2 font-mono text-[0.66rem] font-semibold">
            {status.enabled ? "On" : "Off"}
          </span>
        </h2>
        {status.enabled ? (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="font-mono text-[0.72rem] uppercase tracking-[0.08em] text-muted">
                Turned on
              </dt>
              <dd>{status.enabledAt === null ? "" : formatDate(status.enabledAt)}</dd>
              <dt className="font-mono text-[0.72rem] uppercase tracking-[0.08em] text-muted">
                Recovery codes
              </dt>
              <dd>{status.recoveryCodesLeft} of 8 unused</dd>
            </dl>
            <div className="flex flex-wrap gap-2.5">
              <Button variant="secondary" onClick={onNewCodes}>
                Make new recovery codes
              </Button>
              <Button variant="danger" onClick={onTurnOff}>
                Turn off
              </Button>
            </div>
            <p className="text-sm text-muted">
              New recovery codes replace the old ones. Turning off asks for a current code.
            </p>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">
              Your account controls the catalog and every order, and today it is protected by a
              password only. Two-step sign-in asks for a 6-digit code from an authenticator app
              (Google Authenticator, 1Password, Authy and others) each time you sign in.
            </p>
            {status.available ? (
              <div>
                <Button onClick={onSetup}>Set up two-step sign-in</Button>
              </div>
            ) : (
              <StatusMessage tone="neutral">{errorMessages.unavailable}</StatusMessage>
            )}
          </>
        )}
      </Card>
      {status.enabled ? null : (
        <p className="text-sm text-muted">
          Optional. You can turn it off again with a current code.
        </p>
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
      <Heading headingRef={headingRef}>Scan the code</Heading>
      <Card>
        <div className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <QrCode
            value={setup.otpauthUri}
            label="QR code for the authenticator app. The same key is written below as text."
          />
          <div className="grid content-start gap-3">
            <p className="text-sm text-muted">
              Open your authenticator app, add an account and scan this code.
            </p>
            <div className="grid gap-1.5">
              <span className="font-mono text-[0.72rem] font-semibold uppercase tracking-[0.08em] text-muted">
                Can&apos;t scan? Type this key instead
              </span>
              <code
                aria-label="Setup key"
                className="break-all rounded-sm border-[1.5px] border-dashed border-ink bg-surface-muted px-3 py-2.5 font-mono text-base tracking-[0.12em]"
              >
                {spaced}
              </code>
            </div>
            <div>
              <Button variant="secondary" size="sm" onClick={() => void copyKey()}>
                Copy key
              </Button>
            </div>
            {copied === "copied" ? <StatusMessage tone="success">Key copied.</StatusMessage> : null}
            {copied === "failed" ? (
              <StatusMessage tone="error">Could not copy. Type the key by hand.</StatusMessage>
            ) : null}
          </div>
        </div>
      </Card>
      <div className="flex flex-wrap gap-2.5">
        <Button onClick={onNext}>Next</Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <p className="text-sm text-muted">
        The key is shown once and is not stored until you confirm in the next step.
      </p>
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
          <FormField id="two-step-code" label="6-digit code" error={error}>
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
          <p className="-mt-2 text-sm text-muted">Codes change every 30 seconds.</p>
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
      <Heading headingRef={headingRef}>Save your recovery codes</Heading>
      <Card>
        <StatusMessage tone="success">Two-step sign-in is on.</StatusMessage>
        <p className="text-sm text-muted">
          If you lose your phone, each code below signs you in once. They are shown only now. Store
          them somewhere safe, such as a password manager.
        </p>
        <ul
          aria-label="Recovery codes"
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
            Copy all
          </Button>
          <Button variant="secondary" size="sm" onClick={download}>
            Download .txt
          </Button>
        </div>
        {copied === "copied" ? <StatusMessage tone="success">Codes copied.</StatusMessage> : null}
        {copied === "failed" ? (
          <StatusMessage tone="error">Could not copy. Write the codes down.</StatusMessage>
        ) : null}
        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            className="mt-1 size-5 accent-ink"
            checked={saved}
            onChange={(event) => setSaved(event.target.checked)}
          />
          <span>I saved these codes. I understand they will not be shown again.</span>
        </label>
        <div>
          <Button disabled={!saved} onClick={onDone}>
            Done
          </Button>
        </div>
      </Card>
    </div>
  );
}
