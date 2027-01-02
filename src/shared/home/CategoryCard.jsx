import React from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { CATEGORY } from './FormCard'
import { color, radius, type, touch, elevation } from '../theme'

// Accordion card for a category on the "Browse All Forms" page.
// The card is white with a thin outer border. The accent bar is a straight
// child element clipped by the card, so it does not curve around the corners.
// The count is a pill beside the chevron, not part of the title.
// When open, a divider separates the header from a recessed panel that holds the rows.
export function CategoryCard({ category = 'asBuilt', icon, title, count, expanded, onToggle, children }) {
  const cat = CATEGORY[category] || CATEGORY.asBuilt
  return (
    <div style={{
      position: 'relative',
      overflow: 'hidden',
      background: color.surface,
      borderRadius: radius.lg,
      border: `1px solid ${color.outlineVariant}`,
      boxShadow: elevation.level1,
      marginBottom: 12,
    }}>
      <span aria-hidden="true" style={{
        position: 'absolute', left: 0, top: 0, bottom: 0, width: 4,
        background: cat.strong,
      }} />
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        style={{
          width: '100%',
          minHeight: touch.min + 8,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '14px 14px 14px 20px',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          textAlign: 'left',
          fontFamily: 'inherit',
        }}
      >
        {icon && React.cloneElement(icon, { color: cat.strong, style: { flexShrink: 0 } })}
        <span style={{
          flex: 1, minWidth: 0,
          fontSize: type.title, fontWeight: 700, color: color.onSurface, lineHeight: 1.3,
        }}>
          {title}
        </span>
        {count !== undefined && (
          <span style={{
            flexShrink: 0,
            minWidth: 28,
            padding: '2px 10px',
            borderRadius: radius.pill,
            background: cat.soft,
            border: `1px solid ${cat.border}`,
            color: cat.strong,
            fontSize: type.caption,
            fontWeight: 700,
            textAlign: 'center',
            lineHeight: '18px',
          }}>
            {count}
          </span>
        )}
        {expanded
          ? <ChevronUp size={20} color={color.onSurfaceVariant} style={{ flexShrink: 0 }} />
          : <ChevronDown size={20} color={color.onSurfaceVariant} style={{ flexShrink: 0 }} />}
      </button>
      {expanded && (
        <div style={{
          borderTop: `1px solid ${color.outlineVariant}`,
          background: color.surfaceVariant,
          padding: '12px 12px 14px',
        }}>
          {children}
        </div>
      )}
    </div>
  )
}
