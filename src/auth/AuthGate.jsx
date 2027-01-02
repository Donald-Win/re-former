/**
 * AuthGate — wraps the entire app and controls access.
 *
 * Wraps the whole app. App.jsx renders <AuthGate><AsBuiltFormSelector /></AuthGate>.
 *
 * Release A: styling only. Colours, sizes and radii now come from theme.js.
 * Denial logic, wording, reason handling and the access request flow are unchanged.
 */

import React, { useState, useEffect, useCallback } from 'react'
import {
  getDeviceId,
  getCachedResult,
  checkAccessOnline,
  setRevokedCallback,
  addVisibilityListener,
  addOnlineListener,
} from './auth'
import { isCacheExpired, offlineWindowMs } from './authPolicy'
import { sendAccessRequest } from './accessRequest'
import { getUserPrefs } from '../shared/userPrefs'
import { color, radius, type, touch, elevation } from '../shared/theme'

// ── ACCESS REQUEST FORM ───────────────────────────────────────────────────────
// Shared by the lock screen and the connect-to-verify screen, so every blocking
// screen offers the same request form.

function AccessRequestForm() {
  // Company and name are pre-filled from My Details when they have been set.
  const [company, setCompany] = useState(() => getUserPrefs().contractor || '')
  const [name, setName] = useState(() => getUserPrefs().namePrint || '')
  const [place, setPlace] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null) // null | { kind, seconds? }

  const ready = company.trim() && name.trim() && place.trim()

  const send = async () => {
    if (!ready || busy) return
    setBusy(true)
    const r = await sendAccessRequest({ company, name, location: place })
    setBusy(false)
    setStatus(r.result === 'cooldown'
      ? { kind: 'cooldown', seconds: r.seconds }
      : { kind: r.result })
  }

  const statusText = {
    sent:        { color: '#166534', text: 'Request Sent - If approved, access will be granted automatically.' },
    cooldown:    { color: '#92400e', text: `A request was just sent. You can send another in ${status?.seconds ?? 60} seconds.` },
    offline:     { color: color.error, text: 'No connection. Connect to the internet and try again.' },
    invalid:     { color: color.error, text: 'Please enter your company, name and location.' },
    rateLimited: { color: color.error, text: 'Too many requests. Please wait a minute and try again.' },
    failed:      { color: color.error, text: 'The request could not be sent. Please try again.' },
  }[status?.kind]

  const field = {
    width: '100%', minHeight: touch.min, padding: '12px 14px', borderRadius: radius.md,
    border: `2px solid ${color.outline}`, fontSize: type.input, fontFamily: 'inherit',
    boxSizing: 'border-box', background: color.surfaceInput, color: color.onSurface,
  }
  const label = {
    display: 'block', fontSize: type.label, fontWeight: 700, color: color.onSurfaceVariant,
    marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em',
  }
  const block = { textAlign: 'left', marginBottom: '0.9rem' }

  return (
    <>
      <div style={block}>
        <label style={label}>Company</label>
        <input
          type="text"
          value={company}
          maxLength={100}
          onChange={e => setCompany(e.target.value)}
          placeholder="e.g. Acme Contracting"
          style={field}
        />
      </div>

      <div style={block}>
        <label style={label}>Your name</label>
        <input
          type="text"
          value={name}
          maxLength={60}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Nick Smith"
          style={field}
        />
      </div>

      <div style={{ ...block, marginBottom: '1.1rem' }}>
        <label style={label}>Your location</label>
        <input
          type="text"
          value={place}
          maxLength={100}
          onChange={e => setPlace(e.target.value)}
          placeholder="e.g. Hamilton depot"
          style={field}
        />
      </div>

      <button
        onClick={send}
        disabled={!ready || busy}
        style={{
          width: '100%', minHeight: touch.min,
          background: !ready || busy ? '#a5b4fc' : color.primary,
          color: color.onPrimary, border: 'none', borderRadius: radius.md,
          padding: '12px 16px', fontWeight: 700, fontSize: type.body,
          cursor: !ready || busy ? 'default' : 'pointer',
          boxSizing: 'border-box', marginBottom: '0.75rem',
        }}
      >
        {busy ? 'Sending…' : 'Send Access Request'}
      </button>

      {statusText && (
        <div style={{ fontSize: 14, color: statusText.color, lineHeight: 1.5, marginBottom: '0.75rem' }}>
          {statusText.text}
        </div>
      )}
    </>
  )
}

// ── DEVICE ID DISPLAY ─────────────────────────────────────────────────────────

function DeviceIdBox({ deviceId }) {
  return (
    <div style={{ background: color.surfaceVariant, borderRadius: radius.lg, padding: '1.25rem', marginBottom: '1.25rem' }}>
      <div style={{
        fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
        letterSpacing: '0.1em', color: color.onSurfaceMuted, marginBottom: 8,
      }}>
        Your Device ID
      </div>
      <div style={{
        fontSize: '1.3rem', fontWeight: 900, fontFamily: 'monospace',
        letterSpacing: '0.08em', color: color.onSurface,
        background: color.surface, borderRadius: radius.md, padding: '0.75rem',
        border: `2px solid ${color.outlineVariant}`,
        userSelect: 'all', WebkitUserSelect: 'all', cursor: 'text',
      }}>
        {deviceId}
      </div>
    </div>
  )
}

// Shared full-screen frame for the blocking screens. Solid brand colour, one card on top.
const screenFrame = {
  minHeight: '100dvh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '1.5rem',
  background: color.primary,
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  boxSizing: 'border-box',
}

const screenCard = {
  background: color.surface,
  borderRadius: radius.xl,
  padding: '2.5rem 2rem',
  maxWidth: 420,
  width: '100%',
  boxShadow: elevation.level3,
  textAlign: 'center',
}

// ── LOCK SCREEN ───────────────────────────────────────────────────────────────

function LockScreen({ deviceId, reason }) {
  const isInvalidId = reason === 'invalid_id'

  return (
    <div style={screenFrame}>
      <div style={screenCard}>
        <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🔐</div>

        <h1 style={{ fontSize: '1.6rem', fontWeight: 900, color: color.onSurface, margin: '0 0 0.75rem' }}>
          {isInvalidId ? 'Access ID Problem' : 'Access Restricted'}
        </h1>

        <p style={{ color: color.onSurfaceVariant, lineHeight: 1.6, margin: '0 0 1.5rem', fontSize: '0.95rem' }}>
          {isInvalidId
            ? 'This device has an invalid Access ID. Close the app, reopen it and try again. If it still fails, use the access request form below.'
            : <>This device isn't authorised to use FormWorks.
              Each device needs its own approval, so access on another phone doesn't apply here.
              Enter your details below to request access for this device.</>}
        </p>

        <DeviceIdBox deviceId={deviceId} />

        <AccessRequestForm />

        {/* Retry button */}
        <button
          onClick={() => window.location.reload()}
          style={{
            width: '100%', minHeight: touch.min, background: 'transparent',
            border: `2px solid ${color.outlineVariant}`, borderRadius: radius.md,
            padding: '12px', color: color.onSurfaceVariant,
            fontWeight: 600, cursor: 'pointer', fontSize: type.body,
            boxSizing: 'border-box',
          }}
        >
          Check Again
        </button>
      </div>
    </div>
  )
}

// ── VERIFY SCREEN ─────────────────────────────────────────────────────────────
// Shown when a device that WAS allowed hasn't been able to confirm that for
// longer than its offline window. Not a block — one successful connection clears it.

function VerifyScreen({ deviceId, onCheck, checking }) {
  const days = Math.round(offlineWindowMs(getCachedResult()) / 86_400_000)
  return (
    <div style={screenFrame}>
      <div style={screenCard}>
        <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>📶</div>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 900, color: color.onSurface, margin: '0 0 0.75rem' }}>
          Connect to Verify
        </h1>
        <p style={{ color: color.onSurfaceVariant, lineHeight: 1.6, margin: '0 0 1.25rem', fontSize: '0.95rem' }}>
          This device hasn't been able to check in for over {days} days.
          Connect to the internet once and FormWorks will carry on as normal.
          Your saved details and drafts are safe.
        </p>

        <button
          onClick={onCheck}
          disabled={checking}
          style={{
            width: '100%', minHeight: touch.min,
            background: checking ? '#a5b4fc' : color.primary, color: color.onPrimary,
            border: 'none', borderRadius: radius.md,
            padding: '12px 16px', fontWeight: 700, fontSize: type.body,
            cursor: checking ? 'default' : 'pointer', boxSizing: 'border-box',
            marginBottom: '1.25rem',
          }}
        >
          {checking ? 'Checking…' : 'Check Now'}
        </button>

        <DeviceIdBox deviceId={deviceId} />

        <AccessRequestForm />
      </div>
    </div>
  )
}

// ── LOADING SCREEN ────────────────────────────────────────────────────────────

function LoadingScreen() {
  return (
    <div style={{
      minHeight: '100dvh', display: 'flex',
      alignItems: 'center', justifyContent: 'center',
      background: color.surfaceVariant,
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    }}>
      <div style={{ textAlign: 'center', color: color.onSurfaceMuted }}>
        <div style={{ fontSize: 36, marginBottom: 12 }}>⚙️</div>
        <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Checking access…</div>
      </div>
    </div>
  )
}

// ── AUTH GATE ─────────────────────────────────────────────────────────────────

export function AuthGate({ children }) {
  const [status, setStatus]       = useState('loading') // loading | allowed | denied | verify
  const [deviceId, setDeviceId]   = useState('')
  const [reason, setReason]       = useState('')        // denial reason from the Worker, if any
  const [verifying, setVerifying] = useState(false)

  // Records a definite allow/deny answer, keeping the reason so the lock
  // screen can tell an invalid ID apart from a plain denial.
  const applyResult = useCallback((result) => {
    setReason(result?.reason || '')
    setStatus(result.allowed ? 'allowed' : 'denied')
  }, [])

  // Live check behind the "Connect to Verify" screen (button + auto-retry
  // when the network returns).
  const verifyNow = useCallback(async () => {
    setVerifying(true)
    try {
      const result = await checkAccessOnline()
      applyResult(result)
    } catch {
      setStatus('verify') // still can't reach the service
    } finally {
      setVerifying(false)
    }
  }, [applyResult])

  useEffect(() => {
    const id = getDeviceId()
    setDeviceId(id)

    // Called by the re-check triggers (resume, online, form open) when
    // access is revoked mid-session
    setRevokedCallback((revokedId, result) => {
      console.warn('[re-former auth] Access revoked — showing lock screen')
      setDeviceId(revokedId)
      setReason(result?.reason || '')
      setStatus('denied')
    })

    addVisibilityListener()
    addOnlineListener()

    const cached  = getCachedResult()
    const expired = isCacheExpired(cached) // "allowed" but not verified within its offline window

    if (navigator.onLine) {
      // Show the cached result immediately while the live check runs, to
      // avoid a loading flash on repeat visits. An EXPIRED allow is not
      // shown — the screen stays on "Checking access…" until the live check
      // answers. The live check below always runs and overrides the cache.
      if (cached !== null && !expired) {
        applyResult(cached)
      }

      checkAccessOnline()
        .then(result => applyResult(result))
        .catch(() => {
          if (cached === null) {
            // No cache and the check failed — fail open
            console.warn('[re-former auth] No cache and network failed — failing open')
            setStatus('allowed')
          } else if (expired) {
            // Couldn't re-verify and the last verification is too old
            setStatus('verify')
          }
          // Otherwise the cache was already shown — leave it as-is
        })

    } else {
      // Offline — use cache only
      if (cached !== null) {
        console.log('[re-former auth] Offline — using cached result:', cached.allowed ? 'allowed' : 'denied', expired ? '(expired)' : '')
        if (expired) setStatus('verify')
        else applyResult(cached)
      } else {
        // No cache, no network (fresh install offline) — fail open
        console.warn('[re-former auth] Offline with no cache — failing open')
        setStatus('allowed')
      }
      // The online listener re-checks as soon as connectivity returns
    }
  }, [applyResult])

  // While on the "Connect to Verify" screen, retry automatically the moment
  // the network comes back.
  useEffect(() => {
    if (status !== 'verify') return
    window.addEventListener('online', verifyNow)
    return () => window.removeEventListener('online', verifyNow)
  }, [status, verifyNow])

  if (status === 'loading') return <LoadingScreen />
  if (status === 'denied')  return <LockScreen deviceId={deviceId} reason={reason} />
  if (status === 'verify')  return <VerifyScreen deviceId={deviceId} onCheck={verifyNow} checking={verifying} />
  return children
}

