import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import InstallBanner, { dismissalDays, installDismissedKey } from "./InstallBanner";

function fireInstallPrompt(outcome: "accepted" | "dismissed" = "accepted") {
  const event = new Event("beforeinstallprompt", { cancelable: true });
  const prompt = vi.fn(async () => undefined);
  Object.assign(event, { prompt, userChoice: Promise.resolve({ outcome }) });
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, prompt };
}

afterEach(() => window.localStorage.clear());

describe("InstallBanner", () => {
  it("shows nothing until the browser says the app is installable", () => {
    render(<InstallBanner />);
    expect(screen.queryByRole("region", { name: "Install the app" })).not.toBeInTheDocument();
  });

  it("offers installation and opens the browser prompt on Install", async () => {
    render(<InstallBanner />);
    const { event, prompt } = fireInstallPrompt();
    expect(event.defaultPrevented).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Install" }));
    expect(prompt).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Install the app" })).not.toBeInTheDocument(),
    );
  });

  it("hides for 30 days after Not now", async () => {
    const { unmount } = render(<InstallBanner />);
    fireInstallPrompt();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByRole("region", { name: "Install the app" })).not.toBeInTheDocument();
    expect(Number(window.localStorage.getItem(installDismissedKey))).toBeGreaterThan(0);
    unmount();

    render(<InstallBanner />);
    fireInstallPrompt();
    expect(screen.queryByRole("region", { name: "Install the app" })).not.toBeInTheDocument();
  });

  it("returns once the dismissal is older than the quiet period", () => {
    const old = Date.now() - (dismissalDays + 1) * 24 * 60 * 60 * 1000;
    window.localStorage.setItem(installDismissedKey, String(old));
    render(<InstallBanner />);
    fireInstallPrompt();
    expect(screen.getByRole("region", { name: "Install the app" })).toBeInTheDocument();
  });

  it("disappears when the app gets installed", () => {
    render(<InstallBanner />);
    fireInstallPrompt();
    act(() => {
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(screen.queryByRole("region", { name: "Install the app" })).not.toBeInTheDocument();
  });
});
