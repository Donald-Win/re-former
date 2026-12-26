/**
 * AnnouncementModal — shows the live notice from the access control admin page.
 *
 * Checks when the app opens and whenever the connection returns. A notice shows
 * once per device: tapping "Got it" records its id, and a new notice (new id)
 * shows again. Renders nothing when there is no live notice.
 *
 * Mounted inside AuthGate, so it never runs behind the lock screen.
 */
import { useEffect, useState } from 'react'
import { Megaphone } from 'lucide-react'
import { fetchAnnouncement, isDismissed, dismissAnnouncement } from './announcement'
import { APP_ACCENT } from './constants'

const WARNING = '#b45309'

export function AnnouncementModal() {
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    let cancelled = false

    const check = async () => {
      const a = await fetchAnnouncement()
      if (cancelled || !a || isDismissed(a.id)) return
      setNotice(a)
    }

    check()
    window.addEventListener('online', check)
    return () => {
      cancelled = true
      window.removeEventListener('online', check)
    }
  }, [])

  if (!notice) return null

  const isWarning = notice.severity === 'warning'
  const accent = isWarning ? WARNING : APP_ACCENT
  const gotIt = () => {
    dismissAnnouncement(notice.id)
    setNotice(null)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="announcement-title"
      style={{
        position: 'fixed', inset: 0, zIndex: 2100,
        background: 'rgba(0,0,0,0.6)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: '1.5rem',
      }}
    >
      <div style={{
        background: 'white', borderRadius: 20, padding: '1.75rem',
        maxWidth: 420, width: '100%',
        boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
        maxHeight: '80dvh', overflowY: 'auto',
        fontFamily: "'Segoe UI', system-ui, sans-serif",
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: '1rem' }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10, flexShrink: 0,
            background: accent + '18',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Megaphone size={20} color={accent} />
          </div>
          <h2 id="announcement-title" style={{ fontWeight: 800, fontSize: '1.15rem', color: '#111827', margin: 0 }}>
            {notice.title || 'Notice'}
          </h2>
        </div>

        <p style={{
          fontSize: '0.95rem', color: '#374151', lineHeight: 1.55,
          margin: '0 0 1.5rem', whiteSpace: 'pre-wrap', wordBreak: 'break-word',
        }}>
          {notice.body}
        </p>

        <button
          onClick={gotIt}
          style={{
            width: '100%', background: accent, color: 'white',
            border: 'none', borderRadius: 12, padding: '0.875rem',
            fontWeight: 700, fontSize: '1rem', cursor: 'pointer', fontFamily: 'inherit',
          }}
        >
          Got it
        </button>
      </div>
    </div>
  )
}
