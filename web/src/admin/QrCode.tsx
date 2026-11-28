import qrcode from "qrcode-generator";

/**
 * A QR code drawn as one SVG path. It stays black on white in the dark theme too, because scanners need
 * that contrast. The text alternative points to the key written out below it.
 */
export default function QrCode({ value, label }: { value: string; label: string }) {
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();

  const size = qr.getModuleCount();
  const margin = 2;
  let path = "";

  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (qr.isDark(row, column)) {
        path += `M${column + margin},${row + margin}h1v1h-1z`;
      }
    }
  }

  const total = size + margin * 2;

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      className="size-52 rounded-sm border-[1.5px] border-ink bg-white"
    >
      <path d={path} fill="#111518" />
    </svg>
  );
}
