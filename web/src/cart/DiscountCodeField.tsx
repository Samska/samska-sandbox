import { useState, type FormEvent } from "react";
import Button from "../ui/Button";
import FormField from "../ui/FormField";
import StatusMessage from "../ui/StatusMessage";
import type { CartResponse } from "./cartApi";
import { discountProblemMessage } from "./discountMessages";
import { t } from "../i18n/i18n";
import { useLanguage } from "../i18n/useLanguage";

/**
 * The one optional discount code field (SS-134). The server owns the arithmetic; this only sends the
 * code, shows the answer and lets the visitor remove an applied code. `onApply` resolves to an error
 * message, or null when the code was applied.
 */
export default function DiscountCodeField({
  idPrefix,
  cart,
  disabled,
  onApply,
  onRemove,
}: {
  idPrefix: string;
  cart: CartResponse;
  disabled: boolean;
  onApply: (code: string) => Promise<string | null>;
  onRemove: () => Promise<void>;
}) {
  useLanguage();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const applied = cart.discountCode ?? null;
  const problem = cart.discountProblem === undefined ? null : cart.discountProblem;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (code.trim() === "") {
      setError(t("discountCodeField.enterCode"));
      return;
    }

    const message = await onApply(code.trim());
    setError(message);

    if (message === null) {
      setCode("");
    }
  }

  if (applied !== null) {
    return (
      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-sm font-semibold uppercase tracking-[0.06em] text-ink">
            {t("discountCodeField.codePrefix")} <span data-testid="applied-code">{applied}</span>
          </p>
          <Button variant="secondary" size="sm" disabled={disabled} onClick={() => void onRemove()}>
            {t("discountCodeField.remove")}
          </Button>
        </div>
        {problem === null ? (
          <StatusMessage tone="success">{t("discountCodeField.codeApplied")}</StatusMessage>
        ) : (
          <StatusMessage tone="error">
            {discountProblemMessage(problem) ?? t("discountCodeField.cannotUse")}
          </StatusMessage>
        )}
      </div>
    );
  }

  return (
    <form noValidate className="grid gap-2" onSubmit={(event) => void handleSubmit(event)}>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <FormField
            id={`${idPrefix}-discount-code`}
            label={t("discountCodeField.discountCode")}
            error={error}
          >
            {(control) => (
              <input
                {...control}
                type="text"
                autoComplete="off"
                autoCapitalize="characters"
                maxLength={20}
                value={code}
                disabled={disabled}
                onChange={(event) => {
                  setCode(event.target.value);
                  setError(null);
                }}
              />
            )}
          </FormField>
        </div>
        <Button type="submit" variant="secondary" disabled={disabled}>
          {t("discountCodeField.apply")}
        </Button>
      </div>
    </form>
  );
}
