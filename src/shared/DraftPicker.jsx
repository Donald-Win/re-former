/**
 * DraftPicker — bottom-sheet for managing named drafts for a wizard.
 *
 * Modes:
 *   'menu'   — Save current form / Load a saved draft
 *   'save'   — Name and save the current form state
 *   'list'   — List of saved drafts with load and delete
 *
 * Props:
 *   open       bool
 *   onClose    fn()
 *   formKey    string     — e.g. '360S014EC'
 *   formLabel  string     — e.g. 'Pole Record'
 *   d          object     — current wizard form state
 *   step       number     — current wizard step
 *   photos     array      — current photos
 *   onLoad     fn(draft)  — called with draft to restore
 *   accent     string
 *   initialMode string   — 'menu' | 'save' | 'list'
 *
 * Release: 2.43.0 — 48px touch targets and theme tokens. Logic unchanged.
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import { Save, FolderOpen, Trash2, X, ChevronRight, Check } from 'lucide-react'
import { listDrafts, saveDraft, deleteDraft, draftLabel, draftSub, draftAge } from './draftStore'
import { APP_ACCENT } from './constants'
import { wInp, wLbl } from './WizardInputs'
import { color, radius, type, touch, elevation } from './theme'

export function DraftPicker({
  open,
  onClose,
  formKey,
  formLabel = 'Form',
  d,
  step,
  photos = [],
  onLoad,
  accent = APP_ACCENT,
  initialMode = 'menu',
}) {
  const [mode, setMode]             = useState('menu')
  const [drafts, setDrafts]         = useState([])
  const [draftsLoading, setDraftsLoading] = useState(false)
  const [name, setName]             = useState('')
  const [saving, setSaving]         = useState(false)
  const [saved, setSaved]           = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const closeTimerRef = useRef(null)

  // Tracks whether the person has typed their own draft name — once true,
  // the suggested-name effect below stops overwriting what they've typed.
  const hasEditedNameRef = useRef(false)

  // Clear the auto-close timer if the component unmounts while it is counting down
  useEffect(() => {
    return () => { if (closeTimerRef.current) clearTimeout(closeTimerRef.current) }
  }, [])

  // Load drafts from IndexedDB
  const refreshDrafts = useCallback(async () => {
    setDraftsLoading(true)
    try {
      const all = await listDrafts(formKey)
      setDrafts(all)
    } catch (err) {
      console.error('[DraftPicker] Failed to load drafts:', err)
      setDrafts([])
    } finally {
      setDraftsLoading(false)
    }
  }, [formKey])

  // Reset the sheet's own UI state whenever it's opened (or reopened in a
  // different mode/for a different form). Intentionally does NOT depend on
  // `d` — this effect is about resetting the SHEET, not about keeping the
  // suggested name fresh; that's handled by the separate effect below.
  useEffect(() => {
    if (open) {
      setMode(initialMode)
      setSaved(false)
      setConfirmDelete(null)
      hasEditedNameRef.current = false
      refreshDrafts()
    }
  }, [open, formKey, initialMode, refreshDrafts])

  // Keep the suggested name in sync with the job details until the person types their own.
  useEffect(() => {
    if (!open || hasEditedNameRef.current) return
    const suggested = [d?.npJobNumber, d?.projectName, d?.streetRoad]
      .filter(Boolean).join(' — ')
    setName(suggested || '')
  }, [open, d?.npJobNumber, d?.projectName, d?.streetRoad])

  if (!open) return null

  const handleNameChange = (e) => {
    hasEditedNameRef.current = true
    setName(e.target.value)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await saveDraft({ formKey, name, step, data: d, photos })
      await refreshDrafts()
      setSaved(true)
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
      closeTimerRef.current = setTimeout(() => { setSaved(false); onClose() }, 900)
    } catch (err) {
      console.error('[DraftPicker] Save failed:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleLoad = (draft) => {
    // onLoad returns false when the person cancels the overwrite confirm —
    // keep the picker open in that case.
    if (onLoad(draft) === false) return
    onClose()
  }

  const handleDelete = async (id) => {
    try {
      await deleteDraft(id)
      await refreshDrafts()
    } catch (err) {
      console.error('[DraftPicker] Delete failed:', err)
    }
    setConfirmDelete(null)
  }

  // Shared sheet layout
  const sheetContainer = {
    position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 401,
    background: color.surface, borderRadius: `${radius.xl}px ${radius.xl}px 0 0`,
    boxShadow: '0 -4px 32px rgba(0,0,0,0.18)',
    maxHeight: '85vh', display: 'flex', flexDirection: 'column',
  }

  const renderHeader = (title, onBack) => (
    <>
      <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0 0' }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: color.outlineVariant }} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', padding: '12px 18px 8px', gap: 10 }}>
        {onBack && (
          <button onClick={onBack} aria-label="Back" style={{
            width: touch.min, height: touch.min, border: 'none', background: 'transparent',
            cursor: 'pointer', fontSize: 22, color: color.onSurfaceVariant, padding: 0, flexShrink: 0,
          }}>←</button>
        )}
        <span style={{ fontWeight: 700, fontSize: type.title, color: color.onSurface, flex: 1 }}>{title}</span>
        <button onClick={onClose} aria-label="Close" style={{
          width: touch.min, height: touch.min, border: 'none', background: color.surfaceVariant,
          borderRadius: radius.md, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <X size={20} color={color.onSurfaceVariant} />
        </button>
      </div>
      <div style={{ height: 1, background: color.outlineVariant, margin: '0 18px' }} />
    </>
  )

  // ── Menu ──────────────────────────────────────────────────────────────────
  if (mode === 'menu') return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 400 }} />
      <div style={sheetContainer}>
        {renderHeader(`${formLabel} Drafts`)}
        <div style={{ overflowY: 'auto', flex: 1, padding: '12px 18px 32px' }}>
          <p style={{ fontSize: type.body, color: color.onSurfaceVariant, marginTop: 4, marginBottom: 20, lineHeight: 1.4 }}>
            Save your progress to come back later, or load a previously saved draft.
          </p>

          {/* Save current */}
          <button onClick={() => setMode('save')} style={{
            width: '100%', minHeight: 72, padding: '16px', borderRadius: radius.lg, marginBottom: 12,
            border: `2px solid ${accent}`, background: accent + '12',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14,
            fontFamily: 'inherit', textAlign: 'left',
          }}>
            <div style={{ width: 44, height: 44, borderRadius: radius.md, background: accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Save size={20} color={color.onPrimary} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: type.body + 1, color: accent }}>Save Current Form</div>
              <div style={{ fontSize: type.caption + 1, color: color.onSurfaceVariant, marginTop: 2 }}>Name and save progress to load later</div>
            </div>
          </button>

          {/* Load saved */}
          <button onClick={() => setMode('list')} style={{
            width: '100%', minHeight: 72, padding: '16px', borderRadius: radius.lg,
            border: `2px solid ${color.outlineVariant}`, background: color.surfaceVariant,
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14,
            fontFamily: 'inherit', textAlign: 'left',
          }}>
            <div style={{ width: 44, height: 44, borderRadius: radius.md, background: color.outlineVariant, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <FolderOpen size={20} color={color.onSurfaceVariant} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: type.body + 1, color: color.onSurface }}>Load Saved Draft</div>
              <div style={{ fontSize: type.caption + 1, color: color.onSurfaceVariant, marginTop: 2 }}>
                {draftsLoading
                  ? 'Loading…'
                  : drafts.length === 0
                    ? 'No saved drafts yet'
                    : `${drafts.length} saved draft${drafts.length !== 1 ? 's' : ''}`}
              </div>
            </div>
          </button>
        </div>
      </div>
    </>
  )

  // ── Save form ─────────────────────────────────────────────────────────────
  if (mode === 'save') return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 400 }} />
      <div style={sheetContainer}>
        {renderHeader('Save Draft', () => setMode('menu'))}
        <div style={{ overflowY: 'auto', flex: 1, padding: '16px 18px 32px' }}>
          <div style={{ marginBottom: 14 }}>
            <label style={wLbl}>Draft Name</label>
            <input
              type="text"
              value={name}
              onChange={handleNameChange}
              placeholder="e.g. Pyes Pa Pole - TC1234567"
              style={{ ...wInp, borderColor: name ? accent : color.outline }}
            />
            <div style={{ fontSize: type.caption, color: color.onSurfaceMuted, marginTop: 5 }}>
              Give it a name you'll recognise when you come back to it.
            </div>
          </div>

          {photos.length > 0 && (
            <div style={{ background: accent + '10', border: `1px solid ${accent}30`, borderRadius: radius.md, padding: '10px 12px', marginBottom: 14, fontSize: type.caption + 1, color: accent }}>
              📷 {photos.length} photo{photos.length !== 1 ? 's' : ''} will be saved with this draft
            </div>
          )}

          {step > 0 && (
            <div style={{ background: color.successContainer, border: `1px solid ${color.successBorder}`, borderRadius: radius.md, padding: '10px 12px', marginBottom: 14, fontSize: type.caption + 1, color: '#166534' }}>
              ✓ Progress saved to Step {step + 1}
            </div>
          )}

          <button
            onClick={handleSave}
            disabled={!name.trim() || saving}
            style={{
              width: '100%', minHeight: touch.min + 4, padding: '15px', borderRadius: radius.md, border: 'none',
              background: saved ? color.success : name.trim() ? accent : color.outline,
              color: color.onPrimary, fontFamily: 'inherit', fontSize: type.body + 1,
              fontWeight: 700, cursor: name.trim() && !saving ? 'pointer' : 'default',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              transition: 'background 0.2s',
            }}
          >
            {saved ? <><Check size={20} /> Saved!</> : saving ? 'Saving…' : 'Save Draft'}
          </button>
        </div>
      </div>
    </>
  )

  // ── Draft list ────────────────────────────────────────────────────────────
  if (mode === 'list') return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 400 }} />
      <div style={sheetContainer}>
        {renderHeader('Saved Drafts', () => setMode('menu'))}
        <div style={{ overflowY: 'auto', flex: 1, padding: '12px 18px 32px' }}>
          {draftsLoading ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: color.onSurfaceMuted }}>
              <div style={{ fontSize: type.body }}>Loading drafts…</div>
            </div>
          ) : drafts.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: color.onSurfaceMuted }}>
              <FolderOpen size={40} style={{ margin: '0 auto 12px', display: 'block', opacity: 0.4 }} />
              <div style={{ fontSize: type.body }}>No saved drafts yet.</div>
              <button onClick={() => setMode('save')} style={{
                marginTop: 16, minHeight: touch.min, padding: '10px 20px', borderRadius: radius.md,
                border: `2px solid ${accent}`, background: accent + '12',
                color: accent, fontFamily: 'inherit', fontSize: type.body,
                fontWeight: 600, cursor: 'pointer',
              }}>Save current form</button>
            </div>
          ) : (
            drafts.map(draft => (
              <div key={draft.id} style={{
                border: `1px solid ${color.outlineVariant}`, borderRadius: radius.lg,
                marginBottom: 10, overflow: 'hidden', background: color.surface, boxShadow: elevation.level1,
              }}>
                {confirmDelete === draft.id ? (
                  <div style={{ padding: '14px 16px', background: color.errorContainer }}>
                    <div style={{ fontSize: type.body, fontWeight: 600, color: color.error, marginBottom: 10 }}>
                      Delete "{draftLabel(draft)}"?
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => handleDelete(draft.id)} style={{
                        flex: 1, minHeight: touch.min, borderRadius: radius.md, border: 'none',
                        background: color.error, color: color.onPrimary, fontFamily: 'inherit',
                        fontSize: type.body, fontWeight: 700, cursor: 'pointer',
                      }}>Delete</button>
                      <button onClick={() => setConfirmDelete(null)} style={{
                        flex: 1, minHeight: touch.min, borderRadius: radius.md,
                        border: `1px solid ${color.outline}`, background: color.surface,
                        color: color.onSurfaceVariant, fontFamily: 'inherit',
                        fontSize: type.body, fontWeight: 600, cursor: 'pointer',
                      }}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    <button onClick={() => handleLoad(draft)} style={{
                      flex: 1, padding: '14px 16px', background: 'transparent',
                      border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
                    }}>
                      <div style={{ fontWeight: 700, fontSize: type.body, color: color.onSurface }}>
                        {draftLabel(draft)}
                      </div>
                      {draftSub(draft) && (
                        <div style={{ fontSize: type.caption + 1, color: color.onSurfaceVariant, marginTop: 2 }}>
                          {draftSub(draft)}
                        </div>
                      )}
                      <div style={{ fontSize: type.caption, color: color.onSurfaceMuted, marginTop: 2 }}>
                        {draftAge(draft)}
                        {draft.step > 0 && ` · Step ${draft.step + 1}`}
                        {draft.photos?.length > 0 && ` · ${draft.photos.length} photo${draft.photos.length !== 1 ? 's' : ''}`}
                      </div>
                    </button>
                    <button onClick={() => setConfirmDelete(draft.id)} aria-label={`Delete ${draftLabel(draft)}`} style={{
                      minWidth: touch.min, minHeight: touch.min, padding: 0, background: 'transparent',
                      border: 'none', borderLeft: `1px solid ${color.outlineVariant}`,
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Trash2 size={18} color={color.error} />
                    </button>
                    <div style={{ padding: '0 10px 0 2px', color: color.outline, display: 'flex' }}>
                      <ChevronRight size={18} />
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </>
  )

  return null
}
