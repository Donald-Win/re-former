import { useState } from 'react'
import { Search } from 'lucide-react'
import { color, radius, type, touch } from '../theme'

export function SearchField({ value, onChange, placeholder }) {
  const [focused, setFocused] = useState(false)
  return (
    <div style={{ position: 'relative' }}>
      <Search
        size={20}
        color={focused ? color.primary : color.onSurfaceMuted}
        style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
      />
      <input
        type="search"
        value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        style={{
          width: '100%',
          minHeight: touch.min,
          padding: '12px 14px 12px 44px',
          borderRadius: radius.md,
          border: `2px solid ${focused ? color.primary : color.outline}`,
          boxShadow: focused ? `0 0 0 3px ${color.primary}25` : 'none',
          background: color.surface,
          color: color.onSurface,
          fontSize: type.input,
          fontFamily: 'inherit',
          outline: 'none',
          boxSizing: 'border-box',
        }}
      />
    </div>
  )
}
