import { useEffect, useRef, useState, type FormEvent } from "react";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import StatusMessage from "../ui/StatusMessage";
import { navigateTo } from "../journey/routes";
import { AuthApiError, signIn } from "./authApi";
import { useAuth } from "./AuthContext";

const errorMessages = {
  invalid: "Check the details: use a valid email and a password.",
  credentials: "The email or password is not right.",
  "two-step-required": "Enter the code from your authenticator app.",
  "invalid-code": "That code did not work. Try the newest code, or use a recovery code.",
  locked: "Too many attempts. Wait a little before trying again.",
  network: "The server could not be reached. Try again.",
  server: "Something went wrong. Try again.",
} as const;

/** "30 seconds", "1 minute", "5 minutes": the wait the server asked for, rounded up to whole minutes. */
export function describeWait(seconds: number): string {
  if (seconds < 60) {
    return `${seconds} ${seconds === 1 ? "second" : "seconds"}`;
  }

  const minutes = Math.ceil(seconds / 60);

  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

export default function AccountPage({ notice }: { notice?: string }) {
  const { state, setAccount } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [secondStep, setSecondStep] = useState<"none" | "code" | "recovery">("none");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Arriving on this screen puts focus on its heading, as on every other screen, once the auth state is known.
  useEffect(() => {
    if (state.status !== "loading") headingRef.current?.focus();
  }, [state.status]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const account = await signIn(
        email,
        password,
        secondStep === "code" ? { code } : secondStep === "recovery" ? { recoveryCode: code } : {},
      );
      setAccount(account);
      navigateTo(account.role === "ADMIN" ? "/admin/products" : "/");
    } catch (caught) {
      const kind = caught instanceof AuthApiError ? caught.kind : "server";
      const waitSeconds = caught instanceof AuthApiError ? caught.retryAfterSeconds : null;

      if (kind === "two-step-required") {
        setSecondStep("code");
        setCode("");
      } else {
        setError(
          kind === "locked" && waitSeconds !== null
            ? `Too many attempts. Wait ${describeWait(waitSeconds)} before trying again.`
            : errorMessages[kind],
        );
        if (secondStep !== "none" && kind === "credentials") {
          startOver();
        }
      }
    } finally {
      setPending(false);
    }
  }

  function startOver() {
    setSecondStep("none");
    setCode("");
    setPassword("");
    setError(null);
  }

  function switchMethod(next: "code" | "recovery") {
    setSecondStep(next);
    setCode("");
    setError(null);
  }

  if (state.status === "signed-in") {
    return (
      <section className="grid gap-4">
        <h1 ref={headingRef} tabIndex={-1} className="text-4xl font-black uppercase">
          Signed in
        </h1>
        <p>
          You are signed in as <strong>{state.account.displayName}</strong> ({state.account.email}).
        </p>
        <p>
          <a className="font-bold underline" href="/">
            Back to the market
          </a>
        </p>
      </section>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1.25fr_1fr]">
      <section className="grid content-start gap-4 rounded-sm bg-ink p-[clamp(1.4rem,4vw,2.75rem)] text-canvas">
        <span className="font-mono text-base tracking-[0.06em] text-brand-text">MEMBER AREA</span>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-[clamp(2.4rem,6vw,4.4rem)] font-black uppercase leading-none"
        >
          Sign in
        </h1>
        <p>This store is private. Sign in to manage the catalog or to check out.</p>
      </section>
      <section className="grid content-start gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5">
        {notice !== undefined ? <StatusMessage tone="neutral">{notice}</StatusMessage> : null}
        <h2 className="text-2xl font-black uppercase">
          {secondStep === "none" ? "Welcome back" : "Enter your code"}
        </h2>
        {secondStep !== "none" ? (
          <p>
            {secondStep === "code"
              ? "Your password was correct. Open your authenticator app and enter the 6-digit code for Samska Store."
              : "Enter one of the recovery codes you saved. Each code works once."}
          </p>
        ) : null}
        <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
          {secondStep === "none" ? (
            <>
              <FormField id="account-email" label="Email" error={null}>
                {(control) => (
                  <input
                    {...control}
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="you@example.test"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={pending}
                    required
                  />
                )}
              </FormField>
              <FormField id="account-password" label="Password" error={null}>
                {(control) => (
                  <input
                    {...control}
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    disabled={pending}
                    required
                  />
                )}
              </FormField>
            </>
          ) : (
            <>
              <FormField
                id="account-code"
                label={secondStep === "recovery" ? "Recovery code" : "6-digit code"}
                error={null}
              >
                {(control) => (
                  <input
                    {...control}
                    className={
                      secondStep === "recovery"
                        ? `${control.className} font-mono tracking-[0.1em]`
                        : `${control.className} min-h-14 text-center font-mono text-2xl tracking-[0.35em]`
                    }
                    type="text"
                    name="code"
                    inputMode={secondStep === "recovery" ? "text" : "numeric"}
                    autoComplete={secondStep === "recovery" ? "off" : "one-time-code"}
                    maxLength={secondStep === "recovery" ? 9 : 6}
                    placeholder={secondStep === "recovery" ? "XXXX-XXXX" : "000000"}
                    value={code}
                    onChange={(event) =>
                      setCode(
                        secondStep === "recovery"
                          ? event.target.value
                          : event.target.value.replace(/\D/g, ""),
                      )
                    }
                    disabled={pending}
                    autoFocus
                    required
                  />
                )}
              </FormField>
            </>
          )}
          {error !== null ? <StatusMessage tone="error">{error}</StatusMessage> : null}
          <Button type="submit" disabled={pending}>
            {pending ? "Working..." : "Sign in"}
          </Button>
          {secondStep !== "none" ? (
            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="quiet"
                onClick={() => switchMethod(secondStep === "code" ? "recovery" : "code")}
                disabled={pending}
              >
                {secondStep === "code" ? "Use a recovery code" : "Use my authenticator app"}
              </Button>
              <Button variant="quiet" onClick={startOver} disabled={pending}>
                Start over
              </Button>
            </div>
          ) : null}
        </form>
      </section>
    </div>
  );
}
