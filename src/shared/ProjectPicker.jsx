/**
 * ProjectPicker — bottom-sheet modal for managing saved projects.
 *
 * Shows three modes:
 *   'menu'   — two big buttons: Create New / Load Existing
 *   'create' — form to enter project details and save
 *   'list'   — scrollable list of saved projects with delete
 *
 * Props:
 *   open      bool
 *   onClose   fn()
 *   onSelect  fn({ projectName, npJobNumber, pcoWONo, ciwrNo })
 *   accent    string
 *
 * Release: 2.43.0 — 48px touch targets and theme tokens. Logic unchanged.
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import { Plus, FolderOpen, Trash2, X, ChevronRight, Check, Pencil } from 'lucide-react'
import { listProjects, saveProject, deleteProject, projectLabel, projectSub } from './projectStore'
import { APP_ACCENT } from './constants'
import { wInp, wLbl } from './WizardInputs'
import { color, radius, type, touch, elevation } from './theme'

export function ProjectPicker({ open, onClose, onSelect, accent = APP_ACCENT }) {
  const [mode, setMode]             = useState('menu')
  const [projects, setProjects]     = useState([])
  const [projectsLoading, setProjectsLoading] = useState(false)
  const [form, setForm]             = useState({ projectName: '', npJobNumber: '', pcoWONo: '', ciwrNo: '' })
  const [saving, setSaving]         = useState(false)
  const [saved, setSaved]           = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [editingProject, setEditingProject] = useState(null)
  const closeTimerRef = useRef(null)

  // Clear the auto-close timer if the component unmounts while it is counting down
  useEffect(() => {
    return () => { if (closeTimerRef.current) clearTimeout(closeTimerRef.current) }
  }, [])

  const refreshProjects = useCallback(async () => {
    setProjectsLoading(true)
    try {
      const all = await listProjects()
      setProjects(all)
    } catch (err) {
      console.error('[ProjectPicker] Failed to load projects:', err)
      setProjects([])
    } finally {
      setProjectsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open) {
      setMode('menu')
      setForm({ projectName: '', npJobNumber: '', pcoWONo: '', ciwrNo: '' })
      setSaved(false)
      setConfirmDelete(null)
      setEditingProject(null)
      refreshProjects()
    }
  }, [open, refreshProjects])

  if (!open) return null

  const setF = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }))

  const handleSaveAndLoad = async () => {
    setSaving(true)
    try {
      const entry = await saveProject({ ...form, id: editingProject?.id })
      await refreshProjects()
      if (!editingProject) {
        onSelect({ projectName: entry.projectName, npJobNumber: entry.npJobNumber, pcoWONo: entry.pcoWONo, ciwrNo: entry.ciwrNo })
      }
      setSaved(true)
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
      closeTimerRef.current = setTimeout(() => { setSaved(false); setEditingProject(null); setMode('list') }, 900)
    } catch (err) {
      console.error('[ProjectPicker] Save failed:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleLoad = (project) => {
    onSelect({ projectName: project.projectName, npJobNumber: project.npJobNumber, pcoWONo: project.pcoWONo, ciwrNo: project.ciwrNo })
    onClose()
  }

  const handleDelete = async (id) => {
    try {
      await deleteProject(id)
      await refreshProjects()
    } catch (err) {
      console.error('[ProjectPicker] Delete failed:', err)
    }
    setConfirmDelete(null)
  }

  const hasContent = form.projectName || form.npJobNumber || form.pcoWONo || form.ciwrNo
  const npValid    = !form.npJobNumber || /^(TC|WF|WA)\d{7}$/.test(form.npJobNumber)
  const woValid    = !form.pcoWONo     || /^50\d{6}$/.test(form.pcoWONo)
  const formValid  = hasContent && npValid && woValid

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
        {renderHeader('Project')}
        <div style={{ overflowY: 'auto', flex: 1, padding: '12px 18px 32px' }}>
          <p style={{ fontSize: type.body, color: color.onSurfaceVariant, marginTop: 4, marginBottom: 20, lineHeight: 1.4 }}>
            Projects save your job identifiers so you can load them into any form.
          </p>
          <button onClick={() => setMode('create')} style={{
            width: '100%', minHeight: 72, padding: '16px', borderRadius: radius.lg, marginBottom: 12,
            border: `2px solid ${accent}`, background: accent + '12',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14,
            fontFamily: 'inherit', textAlign: 'left',
          }}>
            <div style={{ width: 44, height: 44, borderRadius: radius.md, background: accent, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Plus size={22} color={color.onPrimary} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: type.body + 1, color: accent }}>Create New Project</div>
              <div style={{ fontSize: type.caption + 1, color: color.onSurfaceVariant, marginTop: 2 }}>Enter job details and save for reuse</div>
            </div>
          </button>
          <button onClick={() => setMode('list')} style={{
            width: '100%', minHeight: 72, padding: '16px', borderRadius: radius.lg,
            border: `2px solid ${color.outlineVariant}`, background: color.surfaceVariant,
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 14,
            fontFamily: 'inherit', textAlign: 'left',
          }}>
            <div style={{ width: 44, height: 44, borderRadius: radius.md, background: color.outlineVariant, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <FolderOpen size={22} color={color.onSurfaceVariant} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: type.body + 1, color: color.onSurface }}>Load Existing Project</div>
              <div style={{ fontSize: type.caption + 1, color: color.onSurfaceVariant, marginTop: 2 }}>
                {projectsLoading
                  ? 'Loading…'
                  : projects.length === 0
                    ? 'No saved projects yet'
                    : `${projects.length} saved project${projects.length !== 1 ? 's' : ''}`}
              </div>
            </div>
          </button>
        </div>
      </div>
    </>
  )

  // ── Create form ───────────────────────────────────────────────────────────
  if (mode === 'create') return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 400 }} />
      <div style={sheetContainer}>
        {renderHeader(editingProject ? 'Edit Project' : 'New Project', () => { setEditingProject(null); setMode(editingProject ? 'list' : 'menu') })}
        <div style={{ overflowY: 'auto', flex: 1, padding: '12px 18px 32px' }}>
          <div style={{ marginTop: 8 }}>
            {/* Project Name */}
            <div style={{ marginBottom: 14 }}>
              <label style={wLbl}>Project Name</label>
              <input
                type="text"
                value={form.projectName}
                onChange={setF('projectName')}
                placeholder="e.g. Pyes Pa Blitz"
                style={{ ...wInp, borderColor: form.projectName ? accent : color.outline }}
              />
            </div>

            {/* NP Job Number */}
            {(() => {
              const val     = form.npJobNumber
              const valid   = /^(TC|WF|WA)\d{7}$/.test(val)
              const invalid = val.length > 0 && !valid
              return (
                <div style={{ marginBottom: 14 }}>
                  <label style={wLbl}>NP Job Number</label>
                  <input
                    type="text"
                    value={val}
                    onChange={e => {
                      let v = e.target.value.toUpperCase()
                      if (v.length > 2) v = v.slice(0, 2) + v.slice(2).replace(/\D/g, '')
                      v = v.slice(0, 9)
                      setForm(p => ({ ...p, npJobNumber: v }))
                    }}
                    placeholder="e.g. TC1234567"
                    inputMode="text"
                    autoCapitalize="characters"
                    style={{
                      ...wInp,
                      borderColor: valid ? color.success : invalid ? color.error : color.outline,
                      background:  valid ? color.successContainer : invalid ? color.errorContainer : color.surfaceInput,
                    }}
                  />
                  {invalid && <div style={{ fontSize: type.caption, color: color.error, marginTop: 4 }}>Must be TC, WF or WA followed by 7 digits — e.g. TC1234567</div>}
                  {valid   && <div style={{ fontSize: type.caption, color: color.success, marginTop: 4 }}>✓ Valid</div>}
                </div>
              )
            })()}

            {/* PCo W/O No. */}
            {(() => {
              const val     = form.pcoWONo
              const valid   = /^50\d{6}$/.test(val)
              const invalid = val.length > 0 && !valid
              return (
                <div style={{ marginBottom: 14 }}>
                  <label style={wLbl}>PCo W/O No.</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={val}
                    onChange={e => {
                      const v = e.target.value.replace(/\D/g, '').slice(0, 8)
                      setForm(p => ({ ...p, pcoWONo: v }))
                    }}
                    placeholder="e.g. 50512345"
                    style={{
                      ...wInp,
                      borderColor: valid ? color.success : invalid ? color.error : color.outline,
                      background:  valid ? color.successContainer : invalid ? color.errorContainer : color.surfaceInput,
                    }}
                  />
                  {invalid && <div style={{ fontSize: type.caption, color: color.error, marginTop: 4 }}>Must be 8 digits starting with 50 — e.g. 50512345</div>}
                  {valid   && <div style={{ fontSize: type.caption, color: color.success, marginTop: 4 }}>✓ Valid</div>}
                </div>
              )
            })()}

            {/* CIWR No. */}
            <div style={{ marginBottom: 14 }}>
              <label style={wLbl}>CIWR No.</label>
              <input
                type="text"
                value={form.ciwrNo}
                onChange={setF('ciwrNo')}
                placeholder="e.g. 78901"
                style={{ ...wInp, borderColor: form.ciwrNo ? accent : color.outline }}
              />
            </div>

            <button
              onClick={handleSaveAndLoad}
              disabled={!formValid || saving}
              style={{
                width: '100%', minHeight: touch.min + 4, padding: '15px', borderRadius: radius.md, border: 'none',
                background: saved ? color.success : formValid ? accent : color.outline,
                color: color.onPrimary, fontFamily: 'inherit', fontSize: type.body + 1,
                fontWeight: 700, cursor: formValid && !saving ? 'pointer' : 'default',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                transition: 'background 0.2s',
              }}
            >
              {saved   ? <><Check size={20} /> {editingProject ? 'Saved!' : 'Saved & Loaded!'}</>
               : saving ? 'Saving…'
               : editingProject ? 'Save Changes' : 'Save & Load Project'}
            </button>
          </div>
        </div>
      </div>
    </>
  )

  // ── Project list ──────────────────────────────────────────────────────────
  if (mode === 'list') return (
    <>
      <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 400 }} />
      <div style={sheetContainer}>
        {renderHeader('Saved Projects', () => setMode('menu'))}
        <div style={{ overflowY: 'auto', flex: 1, padding: '12px 18px 32px' }}>
          {projectsLoading ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: color.onSurfaceMuted, fontSize: type.body }}>Loading…</div>
          ) : projects.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: color.onSurfaceMuted }}>
              <FolderOpen size={40} style={{ margin: '0 auto 12px', display: 'block', opacity: 0.4 }} />
              <div style={{ fontSize: type.body }}>No saved projects yet.</div>
              <button onClick={() => setMode('create')} style={{
                marginTop: 16, minHeight: touch.min, padding: '10px 20px', borderRadius: radius.md,
                border: `2px solid ${accent}`, background: accent + '12',
                color: accent, fontFamily: 'inherit', fontSize: type.body,
                fontWeight: 600, cursor: 'pointer',
              }}>Create your first project</button>
            </div>
          ) : (
            projects.map(project => (
              <div key={project.id} style={{
                border: `1px solid ${color.outlineVariant}`, borderRadius: radius.lg,
                marginBottom: 10, overflow: 'hidden', background: color.surface, boxShadow: elevation.level1,
              }}>
                {confirmDelete === project.id ? (
                  <div style={{ padding: '14px 16px', background: color.errorContainer }}>
                    <div style={{ fontSize: type.body, fontWeight: 600, color: color.error, marginBottom: 10 }}>
                      Delete &quot;{projectLabel(project)}&quot;?
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button onClick={() => handleDelete(project.id)} style={{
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
                    <button onClick={() => handleLoad(project)} style={{
                      flex: 1, padding: '14px 16px', background: 'transparent',
                      border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
                    }}>
                      <div style={{ fontWeight: 700, fontSize: type.body, color: color.onSurface }}>
                        {projectLabel(project)}
                      </div>
                      {projectSub(project) && (
                        <div style={{ fontSize: type.caption + 1, color: color.onSurfaceVariant, marginTop: 2 }}>{projectSub(project)}</div>
                      )}
                      <div style={{ fontSize: type.caption, color: color.onSurfaceMuted, marginTop: 2 }}>
                        Saved {new Date(project.savedAt).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </div>
                    </button>
                    <button onClick={() => {
                        setEditingProject(project)
                        setForm({ projectName: project.projectName, npJobNumber: project.npJobNumber, pcoWONo: project.pcoWONo, ciwrNo: project.ciwrNo })
                        setSaved(false)
                        setMode('create')
                      }} aria-label={`Edit ${projectLabel(project)}`} style={{
                        minWidth: touch.min, minHeight: touch.min, padding: 0, background: 'transparent',
                        border: 'none', borderLeft: `1px solid ${color.outlineVariant}`,
                        cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                      <Pencil size={17} color={color.onSurfaceVariant} />
                    </button>
                    <button onClick={() => setConfirmDelete(project.id)} aria-label={`Delete ${projectLabel(project)}`} style={{
                      minWidth: touch.min, minHeight: touch.min, padding: 0, background: 'transparent',
                      border: 'none', borderLeft: `1px solid ${color.outlineVariant}`,
                      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Trash2 size={18} color={color.error} />
                    </button>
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
