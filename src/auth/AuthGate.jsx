/**
 * AuthGate — wraps the entire app and controls access.
 *
 * Drop into App.jsx:
 *   import { AuthGate } from './auth/AuthGate'
 *   return <AuthGate> ... rest of app JSX ... </AuthGate>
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
import { isCacheExpired, MAX_OFFLINE_MS } from './authPolicy'
import { sendAccessRequest } from './accessRequest'
import { getUserPrefs } from '../shared/userPrefs'

// ── SHARED STYLES ─────────────────────────────────────────────────────────────

const fieldStyle = {
  width: '100%', padding: '11px 13px', borderRadius: 10,
  border: '2px solid #ddd', fontSize: 16, fontFamily: 'inherit',
  boxSizing: 'border-box', background: '#fafafa', color: '#222',
}
const labelStyle = {
  display: 'block', fontSize: 12, fontWeight: 700, color: '#555',
  marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em',
}
const blockStyle = { textAlign: 'left', marginBottom: '0.9rem' }

// Maps a check result to the denial reason to remember, or null when allowed.
const reasonOf = r => (r.allowed ? null : (r.reason ?? null))

// ── ACCESS REQUEST FORM ───────────────────────────────────────────────────────
// Shared by the lock screen, the Access ID Problem screen and the verify
// screen. Shows the device ID so the request and the screen always agree.

function AccessRequestForm({ deviceId }) {
  // Company and name are pre-filled from My Details when they have been set.
  const [company, setCompany] = useState(() => getUserPrefs().contractor || '')
  const [name, setName] = useState(() => getUserPrefs().namePrint || '')
  const [location, setLocation] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(null) // null | { kind, seconds? }

  const ready = company.trim() && name.trim() && location.trim()

  const send = async () => {
    if (!ready || busy) return
    setBusy(true)
    const r = await sendAccessRequest({ company, name, location })
    setBusy(false)
    setStatus(r.result === 'cooldown'
      ? { kind: 'cooldown', seconds: r.seconds }
      : { kind: r.result })
  }

  const statusText = {
    sent:     { color: '#166534', text: 'Request sent. Access is approved by an administrator, so this can take a while. Tap Check Again to see whether it has been approved.' },
    cooldown: { color: '#92400e', text: `A request was just sent. You can send another in ${status?.seconds ?? 60} seconds.` },
    offline:  { color: '#b91c1c', text: 'No connection. Connect to the internet and try again.' },
    invalid:  { color: '#b91c1c', text: 'Please enter your company, name and location.' },
    failed:   { color: '#b91c1c', text: 'The request could not be sent. Please try again.' },
  }[status?.kind]

  return (
    <>
      {/* Device ID display */}
      <div style={{ background: '#f3f4f6', borderRadius: 14, padding: '1.25rem', marginBottom: '1.25rem' }}>
        <div style={{
          fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
          letterSpacing: '0.1em', color: '#9ca3af', marginBottom: 8,
        }}>
          Your Device ID
        </div>
        <div style={{
          fontSize: '1.3rem', fontWeight: 900, fontFamily: 'monospace',
          letterSpacing: '0.08em', color: '#111827',
          background: 'white', borderRadius: 10, padding: '0.75rem',
          border: '2px solid #e5e7eb',
          userSelect: 'all', WebkitUserSelect: 'all', cursor: 'text',
        }}>
          {deviceId}
        </div>
      </div>

      <div style={blockStyle}>
        <label style={labelStyle}>Company</label>
        <input
          type="text"
          value={company}
          maxLength={100}
          onChange={e => setCompany(e.target.value)}
          placeholder="e.g. Acme Contracting"
          style={fieldStyle}
        />
      </div>

      <div style={blockStyle}>
        <label style={labelStyle}>Your name</label>
        <input
          type="text"
          value={name}
          maxLength={60}
          onChange={e => setName(e.target.value)}
          placeholder="e.g. Nick Smith"
          style={fieldStyle}
        />
      </div>

      <div style={{ ...blockStyle, marginBottom: '1.1rem' }}>
        <label style={labelStyle}>Your location</label>
        <input
          type="text"
          value={location}
          maxLength={100}
          onChange={e => setLocation(e.target.value)}
          placeholder="e.g. Hamilton depot"
          style={fieldStyle}
        />
      </div>

      <button
        onClick={send}
        disabled={!ready || busy}
        style={{
          width: '100%',
          background: !ready || busy ? '#a5b4fc' : '#4f46e5',
          color: 'white', border: 'none', borderRadius: 12,
          padding: '0.875rem 1rem', fontWeight: 700, fontSize: '0.95rem',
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

// ── LOCK SCREEN ───────────────────────────────────────────────────────────────
// Also used for the Access ID Problem screen (reason === 'invalid_id').

function LockScreen({ deviceId, reason }) {
  const invalidId = reason === 'invalid_id'

  return (
    <div style={{
      minHeight: '100dvh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem',
      background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      boxSizing: 'border-box',
    }}>
      <div style={{
        background: 'white',
        borderRadius: 24,
        padding: '2.5rem 2rem',
        maxWidth: 420,
        width: '100%',
        boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
        textAlign: 'center',
      }}>
        <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>{invalidId ? '⚠️' : '🔐'}</div>

        <h1 style={{ fontSize: '1.6rem', fontWeight: 900, color: '#111827', margin: '0 0 0.75rem' }}>
          {invalidId ? 'Access ID Problem' : 'Access Restricted'}
        </h1>

        <p style={{ color: '#6b7280', lineHeight: 1.6, margin: '0 0 1.5rem', fontSize: '0.95rem' }}>
          {invalidId
            ? 'This device has an invalid Access ID. Close the app, reopen it and try again. If it still fails, use the access request form below.'
            : <>This device isn't authorised to use re&#8209;former.
              Each device needs its own approval, so access on another phone doesn't apply here.
              Enter your details below to request access for this device.</>}
        </p>

        <AccessRequestForm deviceId={deviceId} />

        {/* Retry button */}
        <button
          onClick={() => window.location.reload()}
          style={{
            width: '100%', background: 'transparent',
            border: '2px solid #e5e7eb', borderRadius: 12,
            padding: '0.75rem', color: '#6b7280',
            fontWeight: 600, cursor: 'pointer', fontSize: '0.875rem',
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
// longer than MAX_OFFLINE_MS. Not a block — one successful connection clears it.

function VerifyScreen({ deviceId, onCheck, checking }) {
  const days = Math.round(MAX_OFFLINE_MS / 86_400_000)
  return (
    <div style={{
      minHeight: '100dvh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1.5rem',
      background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
      boxSizing: 'border-box',
    }}>
      <div style={{
        background: 'white',
        borderRadius: 24,
        padding: '2.5rem 2rem',
        maxWidth: 420,
        width: '100%',
        boxShadow: '0 20px 60px rgba(0,0,0,0.35)',
        textAlign: 'center',
      }}>
        <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>📶</div>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 900, color: '#111827', margin: '0 0 0.75rem' }}>
          Connect to Verify
        </h1>
        <p style={{ color: '#6b7280', lineHeight: 1.6, margin: '0 0 1.75rem', fontSize: '0.95rem' }}>
          This device hasn't been able to check in for over {days} days.
          Connect to the internet once and re&#8209;former will carry on as normal.
          Your saved details and drafts are safe.
        </p>
        <button
          onClick={onCheck}
          disabled={checking}
          style={{
            width: '100%', background: checking ? '#a5b4fc' : '#4f46e5', color: 'white',
            border: 'none', borderRadius: 12,
            padding: '0.875rem 1rem', fontWeight: 700, fontSize: '0.95rem',
            cursor: checking ? 'default' : 'pointer', boxSizing: 'border-box',
            marginBottom: '1.5rem',
          }}
        >
          {checking ? 'Checking…' : 'Check Now'}
        </button>

        <AccessRequestForm deviceId={deviceId} />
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
      background: '#f4f4f8',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    }}>
      <div style={{ textAlign: 'center', color: '#9ca3af' }}>
        <div style={{ fontSize: 36, marginBottom: 12 }}>⚙️</div>
        <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>Checking access…</div>
      </div>
    </div>
  )
}

// ── AUTH GATE ─────────────────────────────────────────────────────────────────

export function AuthGate({ children }) {
  const [status, setStatus]       = useState('loading') // loading | allowed | denied | verify
  const [denyReason, setDenyReason] = useState(null)    // reason from the last denial, e.g. 'invalid_id'
  const [deviceId, setDeviceId]   = useState('')
  const [verifying, setVerifying] = useState(false)

  // Live check behind the "Connect to Verify" screen (button + auto-retry
  // when the network returns).
  const verifyNow = useCallback(async () => {
    setVerifying(true)
    try {
      const result = await checkAccessOnline()
      setDenyReason(reasonOf(result))
      setStatus(result.allowed ? 'allowed' : 'denied')
    } catch {
      setStatus('verify') // still can't reach the service
    } finally {
      setVerifying(false)
    }
  }, [])

  useEffect(() => {
    const id = getDeviceId()
    setDeviceId(id)

    // Called by the re-check triggers (resume, online, form open) when
    // access is revoked mid-session
    setRevokedCallback((revokedId) => {
      console.warn('[re-former auth] Access revoked — showing lock screen')
      setDeviceId(revokedId)
      setDenyReason(null)
      setStatus('denied')
    })

    addVisibilityListener()
    addOnlineListener()

    const cached  = getCachedResult()
    const expired = isCacheExpired(cached) // "allowed" but not verified for > MAX_OFFLINE_MS

    if (navigator.onLine) {
      // Show the cached result immediately while the live check runs, to
      // avoid a loading flash on repeat visits. An EXPIRED allow is not
      // shown — the screen stays on "Checking access…" until the live check
      // answers. The live check below always runs and overrides the cache.
      if (cached !== null && !expired) {
        setDenyReason(reasonOf(cached))
        setStatus(cached.allowed ? 'allowed' : 'denied')
      }

      checkAccessOnline()
        .then(result => {
          setDenyReason(reasonOf(result))
          setStatus(result.allowed ? 'allowed' : 'denied')
        })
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
        setDenyReason(reasonOf(cached))
        setStatus(expired ? 'verify' : cached.allowed ? 'allowed' : 'denied')
      } else {
        // No cache, no network (fresh install offline) — fail open
        console.warn('[re-former auth] Offline with no cache — failing open')
        setStatus('allowed')
      }
      // The online listener re-checks as soon as connectivity returns
    }
  }, [])

  // While on the "Connect to Verify" screen, retry automatically the moment
  // the network comes back.
  useEffect(() => {
    if (status !== 'verify') return
    window.addEventListener('online', verifyNow)
    return () => window.removeEventListener('online', verifyNow)
  }, [status, verifyNow])

  if (status === 'loading') return <LoadingScreen />
  if (status === 'denied')  return <LockScreen deviceId={deviceId} reason={denyReason} />
  if (status === 'verify')  return <VerifyScreen deviceId={deviceId} onCheck={verifyNow} checking={verifying} />
  return children
}