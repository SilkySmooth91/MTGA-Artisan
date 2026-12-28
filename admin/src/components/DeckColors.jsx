export const COLOR_INFO = {
  W: { label: 'White', className: 'bg-white' },
  U: { label: 'Blue', className: 'bg-sky-500' },
  B: { label: 'Black', className: 'bg-neutral-900' },
  R: { label: 'Red', className: 'bg-red-500' },
  G: { label: 'Green', className: 'bg-green-600' },
};

export function colorNames(colors) {
  return colors.length ? colors.map((color) => COLOR_INFO[color].label).join(', ') : 'Colorless';
}

export function ColorDot({ color }) {
  const className = COLOR_INFO[color]?.className ?? 'bg-neutral-500';
  return <span className={`inline-block size-3 rounded-full border border-white/40 ${className}`} />;
}

// Same look as the color bar of the public /decks page (.deck-color-bar in src/styles/decks.css).
export function ColorBar({ colors }) {
  const label = colorNames(colors);

  return (
    <div
      role="img"
      aria-label={`Deck colors: ${label}`}
      title={label}
      className="flex h-3 w-21 shrink-0 overflow-hidden rounded-full border border-white/35 bg-background"
    >
      {colors.length ? (
        colors.map((color) => <span key={color} className={`flex-1 ${COLOR_INFO[color].className}`} />)
      ) : (
        <span className="flex-1 bg-neutral-500" />
      )}
    </div>
  );
}
