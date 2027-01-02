// Shared design tokens — import into any wizard or shared component.
// Values come from theme.js. These export names are kept so existing imports keep working.
import { color } from './theme'

export const APP_ACCENT = color.primary   // indigo-600 — brand colour for every screen
export const APP_YELLOW = '#FFD700'       // progress bar fill (fallback in WizardShell)

// Standard indigo wizard colour scheme. Every wizard now uses the brand indigo.
// TransformerWizard uses its own green / red / indigo steps from theme.js.
export const WIZARD_COLORS = {
  bg:     color.primarySoft,       // indigo-50
  mid:    color.primaryContainer,  // indigo-100
  border: color.primaryBorder,     // indigo-200
}
