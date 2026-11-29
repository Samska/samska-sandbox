/** The words for a code the server refused or stopped honouring; null when the kind is not about a code. */
export function discountProblemMessage(kind: string): string | null {
  switch (kind) {
    case "discount-unknown":
      return "This code does not exist.";
    case "discount-inactive":
      return "This code is not active.";
    case "discount-expired":
      return "This code has expired.";
    case "discount-used-up":
      return "This code has been used up.";
    default:
      return null;
  }
}
