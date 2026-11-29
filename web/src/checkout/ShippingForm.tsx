import FormField from "../ui/FormField";
import {
  addressLabels,
  noteMaxLength,
  type AddressErrors,
  type AddressField,
  type ShippingAddress,
} from "../order/address";

const fields: { field: AddressField; autoComplete: string }[] = [
  { field: "fullName", autoComplete: "name" },
  { field: "line", autoComplete: "street-address" },
  { field: "city", autoComplete: "address-level2" },
  { field: "postalCode", autoComplete: "postal-code" },
  { field: "country", autoComplete: "country-name" },
];

/** The synthetic shipping address and the optional note; the id of each control is `checkout-<field>`. */
export default function ShippingForm({
  address,
  note,
  errors,
  remembered,
  disabled,
  onAddressChange,
  onNoteChange,
}: {
  address: ShippingAddress;
  note: string;
  errors: AddressErrors;
  /** True while the fields still show the address of the last Order. */
  remembered: boolean;
  disabled: boolean;
  onAddressChange: (address: ShippingAddress) => void;
  onNoteChange: (note: string) => void;
}) {
  return (
    <fieldset className="m-0 grid min-w-0 gap-3 border-0 p-0">
      <legend className="mb-1 text-lg font-bold leading-[1.15] text-ink">Shipping address</legend>
      <p className="m-0 text-sm text-muted">
        {remembered
          ? "Remembered from your last order. Change it any time."
          : "Use a made-up address. Nothing is shipped."}
      </p>
      <div className="grid gap-3 min-[40rem]:grid-cols-2">
        {fields.map(({ field, autoComplete }) => (
          <FormField
            key={field}
            id={`checkout-${field}`}
            label={addressLabels[field]}
            error={errors[field] ?? null}
          >
            {(control) => (
              <input
                {...control}
                name={field}
                autoComplete={autoComplete}
                value={address[field]}
                disabled={disabled}
                required
                onChange={(event) => onAddressChange({ ...address, [field]: event.target.value })}
              />
            )}
          </FormField>
        ))}
      </div>
      <FormField id="checkout-note" label="Order note (optional)" error={errors.note ?? null}>
        {(control) => (
          <textarea
            {...control}
            name="note"
            rows={3}
            value={note}
            disabled={disabled}
            onChange={(event) => onNoteChange(event.target.value)}
          />
        )}
      </FormField>
      <p className="m-0 text-sm text-muted">Up to {noteMaxLength} characters.</p>
    </fieldset>
  );
}
