/**
 * JobDetailsStep — shared Step 0 for all wizards.
 *
 * Project details managed via ProjectPicker.
 * Drafts managed via DraftPicker at the wizard level (not here).
 * The Drafts button here calls onOpenDrafts() which opens DraftPicker in list mode.
 *
 * Props:
 *   d            object  — wizard form state
 *   setD         fn      — wizard setD
 *   accent       string  — colour
 *   onOpenDrafts fn      — opens DraftPicker in list mode (from wizard)
 *   topChildren  node    — extra fields before project (e.g. ZoneSub substation)
 *   children     node    — extra fields after date
 *   limits       object  — optional { fieldName: lineSpec } from formLimits.js.
 *                          A listed field becomes a hard-limited input.
 *
 * Release: 2.43.0 — 48px touch targets and theme tokens. Logic unchanged.
 */
import { useState } from 'react'
import { FolderOpen, BookMarked } from 'lucide-react'
import { WF } from './WizardInputs'
import { LimitedWF } from './LimitedFields'
import { GpsLocationButton } from './GpsLocationButton'
import { ProjectPicker } from './ProjectPicker'
import { APP_ACCENT } from './constants'
import { color, radius, type, touch } from './theme'

export function JobDetailsStep({
  d,
  setD,
  accent = APP_ACCENT,
  onOpenDrafts,
  topChildren,
  children,
  limits = {},
}) {
  const [projectPickerOpen, setProjectPickerOpen] = useState(false)

  const set = (k, v) => {
    if (v !== undefined) {
      setD(p => ({ ...p, [k]: v }))
    } else {
      return (val) => setD(p => ({ ...p, [k]: val }))
    }
  }

  const handleProjectSelect = ({ projectName, npJobNumber, pcoWONo, ciwrNo }) => {
    setD(p => ({ ...p, projectName, npJobNumber, pcoWONo, ciwrNo }))
  }

  const hasProject = d.projectName || d.npJobNumber || d.pcoWONo || d.ciwrNo
  const projectSummary = [d.npJobNumber, d.projectName].filter(Boolean).join(' — ')

  const textField = (key, label, ph) => limits[key]
    ? <LimitedWF label={label} v={d[key]} set={set(key)} spec={limits[key]} ph={ph} accent={accent} />
    : <WF label={label} v={d[key]} set={set(key)} ph={ph} accent={accent} />

  return (
    <div>
      {topChildren}

      {/* Project section */}
      <div style={{ marginBottom: 12 }}>
        {hasProject ? (
          <div style={{
            background: accent + '12',
            border: `2px solid ${accent}40`,
            borderRadius: radius.md, padding: '12px 14px', marginBottom: 8,
          }}>
            <div style={{ fontSize: type.label, fontWeight: 700, color: accent, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
              Project loaded
            </div>
            <div style={{ fontWeight: 700, fontSize: type.body + 1, color: color.onSurface }}>
              {projectSummary || 'Unnamed project'}
            </div>
            {(d.pcoWONo || d.ciwrNo) && (
              <div style={{ fontSize: type.caption + 1, color: color.onSurfaceVariant, marginTop: 2 }}>
                {[d.pcoWONo && `W/O ${d.pcoWONo}`, d.ciwrNo && `CIWR ${d.ciwrNo}`].filter(Boolean).join(' · ')}
              </div>
            )}
          </div>
        ) : (
          <div style={{
            background: color.warningContainer, border: `1.5px dashed ${color.warningBorder}`,
            borderRadius: radius.md, padding: '10px 14px', marginBottom: 8,
            fontSize: type.caption + 1, color: color.warning,
          }}>
            ⚠️ No project loaded
          </div>
        )}

        {/* Project and Drafts buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button
            onClick={() => setProjectPickerOpen(true)}
            style={{
              minHeight: touch.min + 4, padding: '10px 0', borderRadius: radius.md,
              border: `2px solid ${accent}`,
              background: accent + '10', color: accent,
              fontWeight: 700, fontSize: type.body,
              cursor: 'pointer', fontFamily: 'inherit',
              display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: 6,
            }}
          >
            <FolderOpen size={18} />
            {hasProject ? 'Change' : 'Project'}
          </button>

          <button
            onClick={onOpenDrafts}
            style={{
              minHeight: touch.min + 4, padding: '10px 0', borderRadius: radius.md,
              border: `2px solid ${color.onSurfaceVariant}`,
              background: color.surfaceVariant, color: color.onSurface,
              fontWeight: 700, fontSize: type.body,
              cursor: 'pointer', fontFamily: 'inherit',
              display: 'flex', alignItems: 'center',
              justifyContent: 'center', gap: 6,
            }}
          >
            <BookMarked size={18} />
            Load Draft
          </button>
        </div>
      </div>

      <div style={{ height: 1, background: color.outlineVariant, margin: '4px 0 14px' }} />

      <GpsLocationButton accent={accent} onLocation={loc => setD(p => ({ ...p, ...loc }))} />

      {textField('streetRoad', 'No./Street/Road', '123 Example Road')}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 14px' }}>
        {textField('cityTown', 'City / Town', 'Hamilton')}
        {textField('district', 'District', 'Waikato')}
      </div>
      <WF label="Map Number" v={d.mapNumber} set={set('mapNumber')} ph="Optional" accent={accent} />

      <WF label="Date Work Completed" v={d.dateWorkCompleted} set={set('dateWorkCompleted')} type="date" accent={accent} />

      {children}

      <ProjectPicker
        open={projectPickerOpen}
        onClose={() => setProjectPickerOpen(false)}
        onSelect={handleProjectSelect}
        accent={accent}
      />
    </div>
  )
}
