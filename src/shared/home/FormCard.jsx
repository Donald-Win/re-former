import { ChevronRight } from 'lucide-react'
import { color, radius, type, touch, elevation } from '../theme'

// Form-type colours. `strong` is used for the accent bar, the icon and the
// number badge. `soft` and `border` tint the count pill.
//   prework        pre-work risk assessment (tailgate)
//   asBuilt        as-built records (default)
//   commissioning  commissioning and test certificates
//   testSheet      test and verification sheets
export const CATEGORY = {
  prework:       { strong: '#ea580c', soft: '#fff7ed', border: '#fed7aa' },
  asBuilt:       { strong: color.primary, soft: color.primarySoft, border: color.primaryBorder },
  commissioning: { strong: '#16a34a', soft: '#f0fdf4', border: '#bbf7d0' },
  testSheet:     { strong: '#9333ea', soft: '#faf5ff', border: '#e9d5ff' },
}

// Form IDs are set darker than the secondary text so they stay legible in glare.
const ID_INK = '#1f2937'

// One tappable form row. Rows are white and sit on the recessed panel of an
// open category (see CategoryCard). The `flat` prop is accepted for backward
// compatibility and has no effect.
// number: optional step number badge (used in "Required Forms")
// onClick: omit for a row with no linked form, which shows as disabled
export function FormCard({ category = 'asBuilt', number, title, subtitle, onClick, disabled = false, note, tinted = false }) {
  const cat = CATEGORY[category] || CATEGORY.asBuilt
  const interactive = !!onClick && !disabled
  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? onClick : undefined}
      onKeyDown={interactive ? e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } } : undefined}
      style={{
        position: 'relative',
        minHeight: touch.min,
        padding: '10px 12px',
        background: tinted ? cat.soft : color.surface,
        borderRadius: radius.md,
        border: `1px solid ${tinted ? cat.border : color.outlineVariant}`,
        boxShadow: interactive ? elevation.level1 : 'none',
        opacity: interactive || !onClick ? 1 : 0.6,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        cursor: interactive ? 'pointer' : 'default',
        transition: 'box-shadow 0.15s',
        boxSizing: 'border-box',
      }}
    >
      {number !== undefined && (
        <div style={{
          flexShrink: 0,
          width: 28, height: 28, borderRadius: '50%',
          background: cat.strong, color: color.onPrimary,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 700, fontSize: type.body,
        }}>
          {number}
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: type.body, fontWeight: 700, color: color.onSurface, lineHeight: 1.3 }}>
          {title}
        </div>
        {subtitle && (
          <div style={{
            fontSize: type.caption + 1, fontWeight: 600, color: ID_INK,
            marginTop: 3, lineHeight: 1.4, letterSpacing: '0.02em',
          }}>
            {subtitle}
          </div>
        )}
        {note && (
          <div style={{ fontSize: type.caption, color: color.onSurfaceMuted, marginTop: 4, fontStyle: 'italic' }}>
            {note}
          </div>
        )}
      </div>
      {interactive && (
        <ChevronRight size={18} strokeWidth={1.75} color={color.onSurfaceMuted} style={{ flexShrink: 0 }} />
      )}
    </div>
  )
}

