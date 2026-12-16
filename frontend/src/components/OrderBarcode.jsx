// Renders a deterministic linear barcode SVG for an order number (T04)
export default function OrderBarcode({ value, compact = false }) {
  const text = String(value || 'WLG-000');
  const bars = [];
  let x = 4;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    for (let bit = 0; bit < 5; bit += 1) {
      const wide = ((code >> bit) & 1) === 1;
      const w = wide ? 3 : 1.5;
      if (bit % 2 === 0) {
        bars.push(<rect key={`${i}-${bit}`} x={x} y={4} width={w} height={34} fill="#102a33" />);
      }
      x += w + 1.5;
    }
  }

  return (
    <div className={compact ? 'd-flex flex-column align-items-center w-100' : 'd-inline-flex flex-column align-items-center'}>
      <svg
        width={compact ? '100%' : Math.max(120, Math.ceil(x + 4))}
        height={compact ? undefined : 42}
        viewBox={`0 0 ${Math.max(120, Math.ceil(x + 4))} 42`}
        style={compact ? { height: 'auto', display: 'block' } : undefined}
        role="img"
        aria-label={`Barcode nomor order ${text}`}
      >
        {bars}
      </svg>
      <span className="small fw-semibold" style={{ letterSpacing: '0.08em', fontSize: '0.72rem' }}>
        {text}
      </span>
    </div>
  );
}
