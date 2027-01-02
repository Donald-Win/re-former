import { color, radius, type, touch, elevation } from '../theme'

// Two or more mutually exclusive options grouped in one pill container,
// so they read as a paired toggle.
// options: [{ value, label, icon }]
export function SegmentedControl({ options, value, onChange }) {
  return (
    <div
      role="tablist"
      style={{
        display: 'flex',
        gap: 4,
        padding: 4,
        background: color.surface,
        border: `1px solid ${color.outlineVariant}`,
        borderRadius: radius.pill,
        boxShadow: elevation.level1,
      }}
    >
      {options.map(o => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(o.value)}
            style={{
              flex: 1,
              minHeight: touch.min,
              padding: '8px 12px',
              borderRadius: radius.pill,
              border: 'none',
              background: selected ? color.primary : 'transparent',
              color: selected ? color.onPrimary : color.onSurfaceVariant,
              fontFamily: 'inherit',
              fontSize: type.body,
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              cursor: 'pointer',
              transition: 'background 0.15s, color 0.15s',
            }}
          >
            {o.icon}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
