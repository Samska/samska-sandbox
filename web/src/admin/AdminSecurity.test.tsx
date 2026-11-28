import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminSecurity from "./AdminSecurity";

afterEach(() => {
  vi.unstubAllGlobals();
});

const off = { available: true, enabled: false, enabledAt: null, recoveryCodesLeft: 0 };
const on = {
  available: true,
  enabled: true,
  enabledAt: "2026-11-28T17:12:00Z",
  recoveryCodesLeft: 8,
};
const setup = {
  secret: "JBSWY3DPEHPK3PXP",
  otpauthUri: "otpauth://totp/Samska%20Store:admin%40samska.test?secret=JBSWY3DPEHPK3PXP",
  setupToken: "sealed-token",
};
const recovery = ["7QK2-M9XD", "H4TR-8WNB", "C6VE-2PLA", "Z9FJ-5SGU", "3MBY-KD7H", "R8NA-4XQE"];

type Reply = { status: number; body?: unknown };
type Routes = Record<string, Reply[] | Reply>;

function json(reply: Reply) {
  return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
    status: reply.status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Each path answers from its list in order (the last answer repeats). */
function stubApi(routes: Routes) {
  const calls: Array<{ path: string; body: unknown }> = [];
  const counters = new Map<string, number>();

  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input);
      calls.push({
        path,
        body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
      });
      const entry = routes[path] ?? { status: 500 };
      const list = Array.isArray(entry) ? entry : [entry];
      const index = Math.min(counters.get(path) ?? 0, list.length - 1);
      counters.set(path, (counters.get(path) ?? 0) + 1);
      return Promise.resolve(json(list[index]));
    }),
  );

  return calls;
}

function typeCode(value: string) {
  fireEvent.change(screen.getByLabelText("6-digit code"), { target: { value } });
}

describe("Security screen", () => {
  it("shows two-step off with a way to set it up", async () => {
    stubApi({ "/api/admin/two-step": { status: 200, body: off } });
    render(<AdminSecurity />);

    expect(await screen.findByRole("heading", { name: "Security", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Off")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set up two-step sign-in" })).toBeEnabled();
  });

  it("explains when the server has no key and offers no setup", async () => {
    stubApi({ "/api/admin/two-step": { status: 200, body: { ...off, available: false } } });
    render(<AdminSecurity />);

    expect(await screen.findByText(/not configured on this server/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Set up two-step sign-in" }),
    ).not.toBeInTheDocument();
  });

  it("walks through scan, confirm and recovery codes, then shows two-step on", async () => {
    const calls = stubApi({
      "/api/admin/two-step": [
        { status: 200, body: off },
        { status: 200, body: on },
      ],
      "/api/admin/two-step/setup": { status: 200, body: setup },
      "/api/admin/two-step/enable": { status: 200, body: { recoveryCodes: recovery } },
    });
    render(<AdminSecurity />);

    fireEvent.click(await screen.findByRole("button", { name: "Set up two-step sign-in" }));
    expect(await screen.findByRole("heading", { name: "Scan the code" })).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /QR code for the authenticator app/ }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Setup key")).toHaveTextContent("JBSW Y3DP EHPK 3PXP");

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByRole("heading", { name: "Confirm the code" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Turn on" })).toBeDisabled();
    typeCode("48x291a3");
    expect(screen.getByLabelText("6-digit code")).toHaveValue("482913");
    fireEvent.click(screen.getByRole("button", { name: "Turn on" }));

    expect(
      await screen.findByRole("heading", { name: "Save your recovery codes" }),
    ).toBeInTheDocument();
    expect(calls.find((call) => call.path.endsWith("/enable"))?.body).toEqual({
      setupToken: "sealed-token",
      code: "482913",
    });
    for (const code of recovery) {
      expect(screen.getByText(code)).toBeInTheDocument();
    }

    const done = screen.getByRole("button", { name: "Done" });
    expect(done).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: /I saved these codes/ }));
    expect(done).toBeEnabled();
    fireEvent.click(done);

    expect(await screen.findByText("On")).toBeInTheDocument();
    expect(screen.getByText("8 of 8 unused")).toBeInTheDocument();
  });

  it("keeps the person on the confirm step with a message when the code is wrong", async () => {
    stubApi({
      "/api/admin/two-step": { status: 200, body: off },
      "/api/admin/two-step/setup": { status: 200, body: setup },
      "/api/admin/two-step/enable": { status: 422, body: { code: "invalid-code" } },
    });
    render(<AdminSecurity />);

    fireEvent.click(await screen.findByRole("button", { name: "Set up two-step sign-in" }));
    fireEvent.click(await screen.findByRole("button", { name: "Next" }));
    await screen.findByRole("heading", { name: "Confirm the code" });
    typeCode("000000");
    fireEvent.click(screen.getByRole("button", { name: "Turn on" }));

    expect(await screen.findByText(/That code did not work/)).toBeInTheDocument();
    expect(screen.getByLabelText("6-digit code")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Turn on" })).toBeEnabled();
  });

  it("tells the person to wait when too many wrong codes were sent", async () => {
    stubApi({
      "/api/admin/two-step": { status: 200, body: on },
      "/api/admin/two-step/disable": { status: 429, body: { code: "two-step-locked" } },
    });
    render(<AdminSecurity />);

    fireEvent.click(await screen.findByRole("button", { name: "Turn off" }));
    await screen.findByRole("heading", { name: "Turn off two-step sign-in" });
    typeCode("123456");
    fireEvent.click(screen.getByRole("button", { name: "Turn off" }));

    expect(await screen.findByText(/Wait 5 minutes/)).toBeInTheDocument();
  });

  it("turns two-step off with a current code and returns to the off state", async () => {
    const calls = stubApi({
      "/api/admin/two-step": [
        { status: 200, body: on },
        { status: 200, body: off },
      ],
      "/api/admin/two-step/disable": { status: 200, body: off },
    });
    render(<AdminSecurity />);

    fireEvent.click(await screen.findByRole("button", { name: "Turn off" }));
    await screen.findByRole("heading", { name: "Turn off two-step sign-in" });
    typeCode("654321");
    fireEvent.click(screen.getByRole("button", { name: "Turn off" }));

    expect(await screen.findByText("Off")).toBeInTheDocument();
    expect(calls.find((call) => call.path.endsWith("/disable"))?.body).toEqual({ code: "654321" });
  });

  it("makes new recovery codes only after a current code", async () => {
    stubApi({
      "/api/admin/two-step": { status: 200, body: on },
      "/api/admin/two-step/recovery-codes": { status: 200, body: { recoveryCodes: recovery } },
    });
    render(<AdminSecurity />);

    fireEvent.click(await screen.findByRole("button", { name: "Make new recovery codes" }));
    await screen.findByRole("heading", { name: "Make new recovery codes" });
    typeCode("111222");
    fireEvent.click(screen.getByRole("button", { name: "Make new codes" }));

    await waitFor(() => expect(screen.getByText("7QK2-M9XD")).toBeInTheDocument());
  });

  it("offers a retry when the status cannot be read", async () => {
    stubApi({ "/api/admin/two-step": [{ status: 500 }, { status: 200, body: off }] });
    render(<AdminSecurity />);

    expect(await screen.findByText("Something went wrong. Try again.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Off")).toBeInTheDocument();
  });
});
