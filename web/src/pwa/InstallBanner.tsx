import { useEffect, useState } from "react";
import Button from "../ui/Button";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

// The install affordance of SS-139: shown only when the browser says the store is installable (the
// `beforeinstallprompt` event), hidden for 30 days after "Not now".
export const installDismissedKey = "samska-install-dismissed";
export const dismissalDays = 30;

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function recentlyDismissed(now: number): boolean {
  try {
    const saved = Number(window.localStorage.getItem(installDismissedKey));
    return saved > 0 && now - saved < dismissalDays * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

export default function InstallBanner() {
  useLanguage();
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      if (!recentlyDismissed(Date.now())) setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => setPromptEvent(null);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!promptEvent) return null;

  const install = async () => {
    await promptEvent.prompt();
    await promptEvent.userChoice;
    setPromptEvent(null);
  };
  const notNow = () => {
    try {
      window.localStorage.setItem(installDismissedKey, String(Date.now()));
    } catch {
      // Storage is unavailable; the banner simply returns on the next visit.
    }
    setPromptEvent(null);
  };

  return (
    <section
      aria-label={t("installBanner.installTheApp")}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-ink px-4 py-2.5 font-mono text-[0.78rem] text-canvas print:hidden"
    >
      <p className="m-0">{t("installBanner.installSamskaStoreOn")}</p>
      <div className="flex gap-2">
        <Button size="sm" onClick={() => void install()}>
          {t("installBanner.install")}
        </Button>
        <Button size="sm" variant="quiet" className="text-canvas hover:text-ink" onClick={notNow}>
          {t("installBanner.notNow")}
        </Button>
      </div>
    </section>
  );
}
