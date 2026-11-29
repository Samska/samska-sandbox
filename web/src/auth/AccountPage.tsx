import { useEffect, useRef, useState, type FormEvent } from "react";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import StatusMessage from "../ui/StatusMessage";
import { navigateTo } from "../journey/routes";
import { AuthApiError, signIn } from "./authApi";
import { useAuth } from "./AuthContext";
import { t, tCount } from "../i18n/i18n";
import { tRich } from "../i18n/rich";
import { useLanguage } from "../i18n/useLanguage";

/** Getters, so each message follows the current language when it is read. */
const errorMessages = {
  get invalid() {
    return t("accountPage.err.invalid");
  },
  get credentials() {
    return t("accountPage.err.credentials");
  },
  get "two-step-required"() {
    return t("accountPage.err.twoStepRequired");
  },
  get "invalid-code"() {
    return t("accountPage.err.invalidCode");
  },
  get locked() {
    return t("accountPage.err.locked");
  },
  get network() {
    return t("accountPage.err.network");
  },
  get server() {
    return t("accountPage.err.server");
  },
};

/** "30 seconds", "1 minute", "5 minutes": the wait the server asked for, rounded up to whole minutes. */
export function describeWait(seconds: number): string {
  if (seconds < 60) {
    return tCount("accountPage.second", seconds);
  }

  const minutes = Math.ceil(seconds / 60);

  return tCount("accountPage.minute", minutes);
}

export default function AccountPage({ notice }: { notice?: string }) {
  useLanguage();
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
            ? t("accountPage.lockedFor", { wait: describeWait(waitSeconds) })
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
          {t("accountPage.signedIn")}
        </h1>
        <p>
          {tRich("accountPage.signedInAs", {
            name: <strong>{state.account.displayName}</strong>,
            email: state.account.email,
          })}
        </p>
        <p>
          <a className="font-bold underline" href="/">
            {t("accountPage.backToTheMarket")}
          </a>
        </p>
      </section>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1.25fr_1fr]">
      <section className="grid content-start gap-4 rounded-sm bg-ink p-[clamp(1.4rem,4vw,2.75rem)] text-canvas">
        <span className="font-mono text-base tracking-[0.06em] text-brand-text">
          {t("accountPage.memberAREA")}
        </span>
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-[clamp(2.4rem,6vw,4.4rem)] font-black uppercase leading-none"
        >
          {t("accountPage.signIn")}
        </h1>
        <p>{t("accountPage.thisStoreIsPrivate")}</p>
      </section>
      <section className="grid content-start gap-4 rounded-sm border-[1.5px] border-ink bg-surface p-5">
        {notice !== undefined ? <StatusMessage tone="neutral">{notice}</StatusMessage> : null}
        <h2 className="text-2xl font-black uppercase">
          {secondStep === "none" ? t("accountPage.welcomeBack") : t("accountPage.enterYourCode")}
        </h2>
        {secondStep !== "none" ? (
          <p>
            {secondStep === "code"
              ? t("accountPage.passwordCorrect")
              : t("accountPage.recoveryHint")}
          </p>
        ) : null}
        <form className="grid gap-4" onSubmit={handleSubmit} noValidate>
          {secondStep === "none" ? (
            <>
              <FormField id="account-email" label={t("accountPage.email")} error={null}>
                {(control) => (
                  <input
                    {...control}
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder={t("accountPage.youExampleTest")}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    disabled={pending}
                    required
                  />
                )}
              </FormField>
              <FormField id="account-password" label={t("accountPage.password")} error={null}>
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
                label={
                  secondStep === "recovery"
                    ? t("accountPage.recoveryCode")
                    : t("accountPage.sixDigitCode")
                }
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
            {pending ? t("accountPage.working") : t("accountPage.signInButton")}
          </Button>
          {secondStep !== "none" ? (
            <div className="flex flex-wrap gap-2.5">
              <Button
                variant="quiet"
                onClick={() => switchMethod(secondStep === "code" ? "recovery" : "code")}
                disabled={pending}
              >
                {secondStep === "code"
                  ? t("accountPage.useRecovery")
                  : t("accountPage.useAuthenticator")}
              </Button>
              <Button variant="quiet" onClick={startOver} disabled={pending}>
                {t("accountPage.startOver")}
              </Button>
            </div>
          ) : null}
        </form>
      </section>
    </div>
  );
}
