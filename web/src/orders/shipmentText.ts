import { t, locale } from "../i18n/i18n";
import type { ShipmentStatus } from "./ordersApi";

export const statusLabel: Record<ShipmentStatus, string> = {
  get PLACED() {
    return t("shipment.status.placed");
  },
  get PACKED() {
    return t("shipment.status.packed");
  },
  get SHIPPED() {
    return t("shipment.status.shipped");
  },
  get DELIVERED() {
    return t("shipment.status.delivered");
  },
  get CANCELLED() {
    return t("shipment.status.cancelled");
  },
};

export const statusHeadline: Record<ShipmentStatus, string> = {
  get PLACED() {
    return t("shipment.headline.placed");
  },
  get PACKED() {
    return t("shipment.status.packed");
  },
  get SHIPPED() {
    return t("shipment.headline.shipped");
  },
  get DELIVERED() {
    return t("shipment.status.delivered");
  },
  get CANCELLED() {
    return t("shipment.status.cancelled");
  },
};

/** The timeline names each step the way the store reports it. */
export const stepLabel: Record<ShipmentStatus, string> = {
  get PLACED() {
    return t("shipment.step.placed");
  },
  get PACKED() {
    return t("shipment.status.packed");
  },
  get SHIPPED() {
    return t("shipment.status.shipped");
  },
  get DELIVERED() {
    return t("shipment.status.delivered");
  },
  get CANCELLED() {
    return t("shipment.status.cancelled");
  },
};

export function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const formatter = new Intl.DateTimeFormat(locale(), {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return formatter.format(date).replace(",", " ·");
}

export type StatusTone = "success" | "pending" | "error";

export function statusTone(status: ShipmentStatus): StatusTone {
  if (status === "DELIVERED") return "success";
  if (status === "CANCELLED") return "error";
  return "pending";
}
