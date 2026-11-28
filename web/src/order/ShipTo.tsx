import type { ShippingAddress } from "./address";

/** Where an Order goes and the note left with it; renders nothing for an Order placed before addresses existed. */
export default function ShipTo({
  address,
  note,
  headingLevel = "h2",
}: {
  address: ShippingAddress | null | undefined;
  note: string | null | undefined;
  headingLevel?: "h2" | "h3";
}) {
  if (address === null || address === undefined) {
    return null;
  }
  const Heading = headingLevel;

  return (
    <section aria-label="Ship to" className="grid gap-1">
      <Heading className="font-mono text-[0.75rem] font-semibold uppercase tracking-[0.12em] text-muted">
        Ship to
      </Heading>
      <address className="m-0 not-italic">
        {address.fullName}
        <br />
        {address.line}
        <br />
        {address.postalCode} {address.city}
        <br />
        {address.country}
      </address>
      {note !== null && note !== undefined && note !== "" ? (
        <p className="m-0 whitespace-pre-line text-sm">
          <span className="font-semibold">Note:</span> {note}
        </p>
      ) : null}
    </section>
  );
}
