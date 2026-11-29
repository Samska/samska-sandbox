import { Fragment, type ReactNode } from "react";
import { t } from "./i18n";
import type { MessageKey } from "./messages.en";

/** Like `t`, but a placeholder can be a React element, for example `<strong>{name}</strong>` inside a sentence. */
export function tRich(key: MessageKey, parts: Record<string, ReactNode>): ReactNode {
  const pieces = t(key).split(/\{(\w+)\}/);
  return pieces.map((piece, index) =>
    index % 2 === 1 ? <Fragment key={index}>{parts[piece] ?? `{${piece}}`}</Fragment> : piece,
  );
}
