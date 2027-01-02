import { color, radius, type, touch, elevation } from '../theme'

// App header. Title and actions share the top row, vertically centred.
// The subtitle is optional and is not used on the home screen.
// actions: array of React nodes, each an IconButton (see below).
export function TopAppBar({ icon = null, title, subtitle, actions = [], titleSize = type.headline }) {
  return (
    <div style={{
      background: color.surface,
      borderRadius: radius.lg,
      border: `2px solid ${color.primary}`,
      boxShadow: elevation.level1,
      padding: '10px 12px 10px 16px',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {icon}
        <div style={{
          flex: 1, minWidth: 0,
          fontSize: titleSize, fontWeight: 700, color: color.onSurface, lineHeight: 1.15,
        }}>
          {title}
        </div>
        {actions.map((a, i) => <span key={i} style={{ display: 'flex' }}>{a}</span>)}
      </div>
      {subtitle && (
        <div style={{ fontSize: type.caption + 1, color: color.onSurfaceVariant, lineHeight: 1.4 }}>
          {subtitle}
        </div>
      )}
    </div>
  )
}

// A 48px icon button for the app bar, with an optional caption underneath so
// its purpose is clear at a glance. `badge` shows a small dot.
export function IconButton({ label, onClick, children, badge = false, tone = 'default', caption }) {
  const toneColors = tone === 'warning'
    ? { bg: color.warningContainer, border: color.warningBorder, fg: color.warning }
    : { bg: color.primarySoft, border: color.primaryBorder, fg: color.primary }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        title={label}
        style={{
          position: 'relative',
          width: touch.min, height: touch.min, minWidth: touch.min,
          borderRadius: radius.md,
          border: `2px solid ${toneColors.border}`,
          background: toneColors.bg,
          color: toneColors.fg,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', padding: 0,
        }}
      >
        {children}
        {badge && (
          <span style={{
            position: 'absolute', top: 6, right: 6,
            width: 10, height: 10, borderRadius: '50%',
            background: color.error, border: `2px solid ${color.surface}`,
          }} />
        )}
      </button>
      {caption && (
        <span style={{ fontSize: 11, fontWeight: 600, color: color.onSurfaceVariant, lineHeight: 1 }}>
          {caption}
        </span>
      )}
    </div>
  )
}
