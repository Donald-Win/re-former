/**
 * CrashRecoveryBanner — shown when useCrashRecovery() (see
 * src/shared/useDraft.jsx) finds an autosaved snapshot for the current
 * wizard left over from a previous session that was never explicitly
 * saved as a named draft or submitted (e.g. the app crashed, the tab was
 * closed, or the device lost power mid-fill).
 *
 * Purely presentational — all IndexedDB read/write/restore/discard logic
 * lives in useCrashRecovery(). This component only renders whatever state
 * that hook hands back and forwards taps to its restore()/discard()
 * callbacks. Renders nothing once dismissed either way.
 *
 * Discarding asks for confirmation first, because it permanently deletes
 * the unsaved progress.
 *
 * Usage (see any wizard for a live example):
 *   const crashRecovery = useCrashRecovery({ formKey: FORM_KEY, setD, setStep, setPhotos })
 *   ...
 *   <CrashRecoveryBanner recovery={crashRecovery} accent={ACCENT} />
 *
 * Release: 2.43.0 — 48px touch targets and theme tokens. Logic unchanged.
 */
import { FolderOpen } from 'lucide-react'
import { draftAge } from './draftStore'
import { APP_ACCENT } from './constants'
import { color, radius, type, touch, elevation } from './theme'

export function CrashRecoveryBanner({ recovery, accent = APP_ACCENT }) {
  if (!recovery || !recovery.available) return null

  const photoCount = recovery.photos?.length || 0
  const subline = [
    recovery.step > 0 && `Step ${recovery.step + 1}`,
    photoCount > 0 && `${photoCount} photo${photoCount !== 1 ? 's' : ''}`,
  ].filter(Boolean).join(' · ')

  const handleDiscard = () => {
    if (window.confirm('Delete this unsaved progress? It cannot be recovered.')) {
      recovery.discard()
    }
  }

  return (
    <>
      <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 500 }} />
      <div style={{
        position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
        zIndex: 501, background: color.surface, borderRadius: radius.xl, padding: '1.75rem',
        maxWidth: 380, width: 'calc(100% - 2.5rem)',
        boxShadow: elevation.level3,
        fontFamily: "'Segoe UI', system-ui, sans-serif",
      }}>
        <div style={{
          width: 44, height: 44, borderRadius: radius.md, background: accent + '15',
          display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14,
        }}>
          <FolderOpen size={22} color={accent} />
        </div>

        <div style={{ fontWeight: 800, fontSize: type.title, color: color.onSurface, marginBottom: 6 }}>
          Unsaved progress found
        </div>

        <p style={{ fontSize: type.body, color: color.onSurfaceVariant, lineHeight: 1.5, margin: '0 0 6px' }}>
          This form was left open {draftAge(recovery)} without being saved or submitted.
          Would you like to continue where you left off?
        </p>

        {subline && (
          <p style={{ fontSize: type.caption + 1, color: color.onSurfaceMuted, margin: '0 0 4px' }}>{subline}</p>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button
            onClick={handleDiscard}
            style={{
              flex: 1, minHeight: touch.min, borderRadius: radius.md,
              border: `1.5px solid ${color.outlineVariant}`, background: color.surface, color: color.onSurfaceVariant,
              fontFamily: 'inherit', fontSize: type.body, fontWeight: 600, cursor: 'pointer',
            }}
          >
            Start Fresh
          </button>
          <button
            onClick={recovery.restore}
            style={{
              flex: 1.4, minHeight: touch.min, borderRadius: radius.md,
              border: 'none', background: accent, color: color.onPrimary,
              fontFamily: 'inherit', fontSize: type.body, fontWeight: 700, cursor: 'pointer',
            }}
          >
            Continue Editing
          </button>
        </div>
      </div>
    </>
  )
}
