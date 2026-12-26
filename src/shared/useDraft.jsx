// useDraft — wizard autosave & crash-recovery hook.
//
// Autosave slot
// ─────────────
// This autosave slot is separate from named drafts (DraftPicker.jsx /
// draftStore.js). Named drafts are an explicit "save this" action; this slot
// only exists so an accidental close or crash doesn't lose work the tech
// never got a chance to save on purpose.
//
// Split writes
// ────────────
// Text/step and photos are written to two IndexedDB keys:
//   `<formKey>`          — { step, data, savedAt }  (written after changes to d or step)
//   `<formKey>:photos`   — the photos array          (written only when photos change)
// readAutosave() merges both back, and falls back to the old combined shape
// (`main.photos`) for slots written before the split.
//
// Saving when hidden (v2.39.1)
// ─────────────────────────────
// Both writes are debounced by 1.5s. If the app goes to the background (or the
// page is hidden) before the timer fires, iOS may suspend it and the pending
// change is lost. A pending change is now written immediately when that
// happens. Each write is tracked with a dirty flag, so nothing is written when
// nothing has changed.
//
// clearDraft (v2.39.1)
// ────────────────────
// clearDraft() also clears the dirty flags, so a timer that was already
// pending cannot bring back a slot that was just cleared after a successful
// share.
//
// Two hooks, one storage backend:
//   useDraft(formKey, d, step, photos)
//     Call from every wizard. Writes the current form state and returns
//     { clearDraft }. Wizards call clearDraft() after a successful PDF share.
//
//   useCrashRecovery({ formKey, setD, setStep, setPhotos, maxStep })
//     Call once per wizard. Reads any autosave slot on mount and exposes
//     { available, step, photos, savedAt, restore, discard } for
//     <CrashRecoveryBanner>.
//
// "Meaningful progress" gate: autosave only writes once the tech has moved
// past step 0 or attached a photo.

import { useEffect, useRef, useCallback, useState } from 'react'
import { createStore, get, set, del } from 'idb-keyval'

// Dedicated IndexedDB store for autosave slots (separate from named drafts)
const autosaveIdb = createStore('re-former-autosave', 'slots')

// Delay between the last change and the debounced autosave write. Applied
// independently to the text/step key and the photos key.
const AUTOSAVE_DEBOUNCE_MS = 1500

function photosKey(formKey) {
  return `${formKey}:photos`
}

async function clearAutosave(formKey) {
  try {
    await Promise.all([
      del(formKey, autosaveIdb),
      del(photosKey(formKey), autosaveIdb),
    ])
  } catch (err) {
    console.warn('[useDraft] clearDraft failed:', err)
  }
}

async function readAutosave(formKey) {
  try {
    const [main, photosEntry] = await Promise.all([
      get(formKey, autosaveIdb),
      get(photosKey(formKey), autosaveIdb),
    ])
    if (!main) return null
    // Backward compatibility: autosave snapshots written before the
    // text/photos split stored photos inline on the main object. Prefer
    // the new separate key when present, otherwise fall back to that.
    const photos = photosEntry || main.photos || []
    return { ...main, photos }
  } catch (err) {
    console.warn('[useDraft] Reading autosave failed:', err)
    return null
  }
}

async function writeAutosaveData(formKey, snapshot) {
  try {
    await set(formKey, snapshot, autosaveIdb)
  } catch (err) {
    console.warn('[useDraft] Autosave data write failed:', err)
  }
}

async function writeAutosavePhotos(formKey, photos) {
  try {
    await set(photosKey(formKey), photos, autosaveIdb)
  } catch (err) {
    console.warn('[useDraft] Autosave photos write failed:', err)
  }
}

// ── One-time migration from old localStorage autosave slots ──────────────────
// Uses a Promise rather than a boolean flag so concurrent mounts all await the
// same in-flight migration.
const KNOWN_FORM_KEYS = [
  '360S014EC', '360S014EG', '360S014EE',
  '360S014EA', '360S014EB', '360S014ED',
  '360S014EF', '220F028A', '220F028B',
]
let _migrationPromise = null

async function _runAutosaveMigration() {
  const OLD_PREFIX = 're-former-autosave-'
  for (const formKey of KNOWN_FORM_KEYS) {
    try {
      const raw = localStorage.getItem(OLD_PREFIX + formKey)
      if (!raw) continue
      const parsed = JSON.parse(raw)
      const existing = await get(formKey, autosaveIdb)
      if (!existing) {
        // Written in the old combined shape — readAutosave()'s fallback picks
        // up `photos` from here until this slot is next rewritten.
        await set(formKey, parsed, autosaveIdb)
      }
      localStorage.removeItem(OLD_PREFIX + formKey)
    } catch (_) {}
  }
}

function migrateAutosaveSlots() {
  if (!_migrationPromise) {
    _migrationPromise = _runAutosaveMigration()
  }
  return _migrationPromise
}

// Kick off on module load
migrateAutosaveSlots()

// ── useDraft — debounced autosave write + clearDraft ──────────────────────────

/**
 * @param {string} formKey - e.g. '360S014EC'
 * @param {object} d        - current wizard form state
 * @param {number} step     - current wizard step
 * @param {Array}  photos   - current photos
 * @returns {{ clearDraft: function }}
 */
export function useDraft(formKey, d, step, photos = []) {
  // Changed since the last write? Cleared when that write starts.
  const dataDirtyRef   = useRef(false)
  const photosDirtyRef = useRef(false)

  // Latest values for the save-when-hidden path. Set during render, read only
  // inside callbacks.
  const snapshotRef = useRef({ d, step, photos })
  snapshotRef.current = { d, step, photos }

  const persistData = useCallback(() => {
    if (!dataDirtyRef.current) return
    const { d: cd, step: cs, photos: cp } = snapshotRef.current
    if (!(cs > 0 || cp.length > 0)) return
    dataDirtyRef.current = false
    writeAutosaveData(formKey, {
      step: cs,
      data: cd,
      savedAt: new Date().toISOString(),
    })
  }, [formKey])

  const persistPhotos = useCallback(() => {
    if (!photosDirtyRef.current) return
    const { step: cs, photos: cp } = snapshotRef.current
    if (!(cs > 0 || cp.length > 0)) return
    photosDirtyRef.current = false
    writeAutosavePhotos(formKey, cp)
  }, [formKey])

  // ── Text/step autosave ──────────────────────────────────────────────────
  // Re-arms the debounce on every change to d or step. Depends on
  // photos.length rather than photos so typing doesn't re-serialise photos.
  useEffect(() => {
    const hasProgress = step > 0 || photos.length > 0
    if (!hasProgress) return

    dataDirtyRef.current = true
    const timer = setTimeout(persistData, AUTOSAVE_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [persistData, d, step, photos.length])

  // ── Photos autosave — separate debounce ─────────────────────────────────
  // Only re-fires when the photos array changes (added, removed or reordered).
  useEffect(() => {
    const hasProgress = step > 0 || photos.length > 0
    if (!hasProgress) return

    photosDirtyRef.current = true
    const timer = setTimeout(persistPhotos, AUTOSAVE_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [persistPhotos, photos, step])

  // ── Save pending changes when the app is hidden ────────────────────────
  useEffect(() => {
    const saveNow = () => {
      persistData()
      persistPhotos()
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveNow()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', saveNow)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', saveNow)
    }
  }, [persistData, persistPhotos])

  const clearDraft = useCallback(() => {
    // Anything pending belongs to the form that was just shared, so drop it.
    dataDirtyRef.current = false
    photosDirtyRef.current = false
    return clearAutosave(formKey)
  }, [formKey])

  return { clearDraft }
}

// ── useCrashRecovery — mount-time check + restore/discard for the banner ─────

/**
 * Checks, once on mount, whether an autosave snapshot exists for this wizard.
 * If one is found, exposes everything <CrashRecoveryBanner> needs to offer the
 * tech a choice: restore it into the wizard's live state, or discard it.
 *
 * Restoring does NOT delete the autosave slot; autosave resumes over it as the
 * tech keeps working. Discarding deletes it.
 *
 * maxStep — clamps the restored step (see the Preview-step note in the
 * original design: the Preview step holds no data of its own, so restoring
 * onto it would leave a blank screen). Pass a number, or a function
 * `(snapshotData) => number` for wizards whose step count depends on data
 * stored in the snapshot.
 *
 * @param {object}   args
 * @param {string}   args.formKey
 * @param {function} args.setD
 * @param {function} args.setStep
 * @param {function} args.setPhotos
 * @param {number|function} [args.maxStep]
 * @returns {{available: boolean, step: number, photos: Array, savedAt: (string|undefined), restore: function, discard: function}}
 */
export function useCrashRecovery({ formKey, setD, setStep, setPhotos, maxStep }) {
  const [snapshot, setSnapshot] = useState(null)
  const resolvedRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    readAutosave(formKey).then(found => {
      if (cancelled) return
      resolvedRef.current = true
      if (found) setSnapshot(found)
    })
    return () => { cancelled = true }
    // Intentionally runs once per mount — formKey is constant for the
    // lifetime of a given wizard instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const restore = useCallback(() => {
    if (!snapshot) return
    setD(prev => ({ ...prev, ...(snapshot.data || {}) }))
    if (typeof snapshot.step === 'number') {
      const resolvedMaxStep = typeof maxStep === 'function'
        ? maxStep(snapshot.data || {})
        : maxStep
      const clamped = typeof resolvedMaxStep === 'number'
        ? Math.min(snapshot.step, resolvedMaxStep)
        : snapshot.step
      setStep(clamped)
    }
    if (Array.isArray(snapshot.photos) && snapshot.photos.length > 0) setPhotos(snapshot.photos)
    setSnapshot(null)
  }, [snapshot, setD, setStep, setPhotos, maxStep])

  const discard = useCallback(() => {
    clearAutosave(formKey)
    setSnapshot(null)
  }, [formKey])

  return {
    available: !!snapshot,
    step:      snapshot?.step ?? 0,
    photos:    snapshot?.photos ?? [],
    savedAt:   snapshot?.savedAt,
    restore,
    discard,
  }
}
