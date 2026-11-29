import { fireEvent, screen } from "@testing-library/react";
import type { ShippingAddress } from "../order/address";

/** A made-up address for tests; it is not a real person or place. */
export const testAddress: ShippingAddress = {
  fullName: "Test Buyer",
  line: "1 Example Street",
  city: "Exampleville",
  postalCode: "12345",
  country: "Testland",
};

/** Types the test address into the checkout form. */
export function fillAddress(address: ShippingAddress = testAddress): void {
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: address.fullName } });
  fireEvent.change(screen.getByLabelText("Address"), { target: { value: address.line } });
  fireEvent.change(screen.getByLabelText("City"), { target: { value: address.city } });
  fireEvent.change(screen.getByLabelText("Postal code"), { target: { value: address.postalCode } });
  fireEvent.change(screen.getByLabelText("Country"), { target: { value: address.country } });
}
