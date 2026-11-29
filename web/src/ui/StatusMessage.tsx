import type { ReactNode } from "react";

type StatusTone = "neutral" | "pending" | "success" | "error";

const toneClassName: Record<StatusTone, string> = {
  neutral: "border-ink bg-surface text-muted",
  pending: "border-ink bg-pending-surface text-ink",
  success: "border-success-border bg-success-surface text-success",
  error: "border-danger bg-surface text-danger",
};

export default function StatusMessage({
  tone,
  children,
  announce = true,
}: {
  tone: StatusTone;
  children: ReactNode;
  /** Set to false when a persistent live region around the message announces it instead. */
  announce?: boolean;
}) {
  const isError = tone === "error";

  return (
    <p
      role={announce ? (isError ? "alert" : "status") : undefined}
      aria-live={announce && !isError ? "polite" : undefined}
      className={`rounded-sm border-[1.5px] px-4 py-3.5 font-bold ${toneClassName[tone]}`}
    >
      {children}
    </p>
  );
}
