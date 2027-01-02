import { ExternalLink } from 'lucide-react'
import { color, radius, type, touch, elevation } from '../theme'

// Form-type colours. Each type has a strong accent (edge, number badge, link icon)
// and a light tint (card background) so the cards stand out from the page.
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

// One tappable form entry, tinted to its category.
// number: optional step number badge (used in "Required Forms")
// onClick: omit for a card with no linked form, which shows as disabled
export function FormCard({ category = 'asBuilt', number, title, subtitle, onClick, disabled = false, note }) {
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
        minHeight: touch.min + 16,
        padding: '14px 16px',
        background: cat.soft,
        borderRadius: radius.md,
        boxShadow: interactive ? elevation.level1 : 'none',
        border: `1px solid ${cat.border}`,
        opacity: interactive || !onClick ? 1 : 0.6,
        display: 'flex',
        alignItems: 'flex-start',
        gap: 12,
        cursor: interactive ? 'pointer' : 'default',
        transition: 'box-shadow 0.15s, transform 0.05s',
      }}
    >
      {number !== undefined && (
        <div style={{
          flexShrink: 0,
          width: 32, height: 32, borderRadius: '50%',
          background: cat.strong, color: color.onPrimary,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontWeight: 700, fontSize: type.body,
        }}>
          {number}
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: type.body + 1, fontWeight: 700, color: color.onSurface, lineHeight: 1.3 }}>
          {title}
        </div>
        {subtitle && (
          <div style={{ fontSize: type.caption + 1, color: color.onSurfaceVariant, marginTop: 4, lineHeight: 1.4 }}>
            {subtitle}
          </div>
        )}
        {note && (
          <div style={{ fontSize: type.caption, color: color.onSurfaceMuted, marginTop: 4, fontStyle: 'italic' }}>
            {note}
          </div>
        )}
      </div>
      {interactive && <ExternalLink size={20} color={cat.strong} style={{ flexShrink: 0, marginTop: 2 }} />}
    </div>
  )
}

