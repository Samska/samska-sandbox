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

export const addressLabels: Record<AddressField, string> = {
  fullName: "Full name",
  line: "Address",
  city: "City",
  postalCode: "Postal code",
  country: "Country",
};

const postalCodePattern = /^[A-Za-z0-9][A-Za-z0-9 -]{1,10}[A-Za-z0-9]$/;

export type AddressErrors = Partial<Record<AddressField | "note", string>>;

/** Checks the same rules as the server so a mistake is explained next to its field before anything is sent. */
export function validateAddress(address: ShippingAddress, note: string): AddressErrors {
  const errors: AddressErrors = {};

  for (const field of Object.keys(limits) as AddressField[]) {
    const value = address[field].trim();

    if (value === "") {
      errors[field] = "This field is required.";
    } else if (value.length > limits[field]) {
      errors[field] = `Use at most ${limits[field]} characters.`;
    }
  }

  if (errors.postalCode === undefined && !postalCodePattern.test(address.postalCode.trim())) {
    errors.postalCode = "Enter a valid postal code.";
  }

  if (note.trim().length > noteMaxLength) {
    errors.note = `Use at most ${noteMaxLength} characters.`;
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
