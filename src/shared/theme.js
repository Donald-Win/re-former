// Shared design tokens. Import from here instead of writing hex values, radii or font sizes inline.
// Brand colour is indigo. The Transformer record keeps its green (new / issued) and red (old / removed) roles.

export const color = {
  primary:            '#4f46e5', // indigo-600, brand
  onPrimary:          '#ffffff',
  primaryContainer:   '#e0e7ff', // indigo-100
  primarySoft:        '#eef2ff', // indigo-50
  primaryBorder:      '#c7d2fe', // indigo-200
  onPrimaryContainer: '#312e81', // indigo-900

  surface:            '#ffffff',
  surfaceVariant:     '#f4f4f8', // app background
  surfaceInput:       '#fafafa',
  outline:            '#d1d5db',
  outlineVariant:     '#e5e7eb',

  onSurface:          '#111827',
  onSurfaceVariant:   '#6b7280',
  onSurfaceMuted:     '#9ca3af',

  error:              '#dc2626',
  errorContainer:     '#fef2f2',
  errorBorder:        '#fca5a5',

  warning:            '#b45309',
  warningContainer:   '#fef3c7',
  warningBorder:      '#f59e0b',

  success:            '#16a34a',
  successContainer:   '#f0fdf4',
  successBorder:      '#86efac',
}

// Transformer record only: green marks the new (issued) section, red the old (removed) section.
export const transformer = {
  issued:  { accent: '#15803d', bg: '#f0fdf4', mid: '#dcfce7', border: '#86efac' },
  removed: { accent: '#dc2626', bg: '#fef2f2', mid: '#fee2e2', border: '#fca5a5' },
}

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
}

// Light elevation only (no dark theme). Use level1 for cards at rest, level2 for raised or floating surfaces.
export const elevation = {
  level0: 'none',
  level1: '0 1px 2px rgba(17, 24, 39, 0.08), 0 1px 3px rgba(17, 24, 39, 0.06)',
  level2: '0 2px 6px rgba(17, 24, 39, 0.10), 0 4px 12px rgba(17, 24, 39, 0.08)',
  level3: '0 8px 24px rgba(17, 24, 39, 0.18)',
}

// Font sizes in px. Inputs use 16px so iOS Safari does not zoom on focus.
export const type = {
  label:    12,
  caption:  12,
  body:     15,
  input:    16,
  title:    17,
  headline: 20,
}

// Material minimum touch target (48dp, about 48px on a phone).
export const touch = {
  min: 48,
}
