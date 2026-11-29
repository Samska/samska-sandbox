import { t } from "../i18n/i18n";

/** A synthetic shipping address, as the server stores and returns it. */
export interface ShippingAddress {
  fullName: string;
  line: string;
  city: string;
  postalCode: string;
  country: string;
}

export const emptyAddress: ShippingAddress = {
  fullName: "",
  line: "",
  city: "",
  postalCode: "",
  country: "",
};

export const noteMaxLength = 200;

export type AddressField = keyof ShippingAddress;

/** Limits the server also enforces. */
const limits: Record<AddressField, number> = {
  fullName: 80,
  line: 120,
  city: 60,
  postalCode: 12,
  country: 60,
};

/** Getters, so the label follows the current language each time it is read. */
export const addressLabels: Record<AddressField, string> = {
  get fullName() {
    return t("address.fullName");
  },
  get line() {
    return t("address.line");
  },
  get city() {
    return t("address.city");
  },
  get postalCode() {
    return t("address.postalCode");
  },
  get country() {
    return t("address.country");
  },
};

const postalCodePattern = /^[A-Za-z0-9][A-Za-z0-9 -]{1,10}[A-Za-z0-9]$/;

export type AddressErrors = Partial<Record<AddressField | "note", string>>;

/** Checks the same rules as the server so a mistake is explained next to its field before anything is sent. */
export function validateAddress(address: ShippingAddress, note: string): AddressErrors {
  const errors: AddressErrors = {};

  for (const field of Object.keys(limits) as AddressField[]) {
    const value = address[field].trim();

    if (value === "") {
      errors[field] = t("address.required");
    } else if (value.length > limits[field]) {
      errors[field] = t("address.atMost", { max: limits[field] });
    }
  }

  if (errors.postalCode === undefined && !postalCodePattern.test(address.postalCode.trim())) {
    errors.postalCode = t("address.invalidPostal");
  }

  if (note.trim().length > noteMaxLength) {
    errors.note = t("address.atMost", { max: noteMaxLength });
  }

  return errors;
}

export function trimmedAddress(address: ShippingAddress): ShippingAddress {
  return {
    fullName: address.fullName.trim(),
    line: address.line.trim(),
    city: address.city.trim(),
    postalCode: address.postalCode.trim(),
    country: address.country.trim(),
  };
}

export function isShippingAddress(value: unknown): value is ShippingAddress {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const data = value as Record<string, unknown>;

  return (Object.keys(limits) as AddressField[]).every((field) => typeof data[field] === "string");
}
