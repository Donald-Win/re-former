// 220F028C — LV Service Boxes, Cabinets and Subterranean Vaults Commissioning Certificate
import { useState } from 'react'
import { FileText } from 'lucide-react'
import { WizardShell } from '../shared/WizardShell'
import { WF, SectionHead } from '../shared/WizardInputs'
import { PhotoAttachStep } from '../shared/PhotoAttachStep'
import { sharePdf, buildPdfFilename } from '../shared/sharePdf'
import { getBaseFormState, getUserPrefs } from '../shared/userPrefs'
import { JobDetailsStep } from '../shared/JobDetailsStep'
import { usePdfGenerate } from '../shared/usePdfGenerate'
import { useWizardSetup } from '../shared/useWizardSetup'
import { useDraft, useCrashRecovery } from '../shared/useDraft'
import { DraftPicker } from '../shared/DraftPicker'
import { useDraftPicker } from '../shared/useDraftPicker'
import { CrashRecoveryBanner } from '../shared/CrashRecoveryBanner'
import { APP_ACCENT, WIZARD_COLORS } from '../shared/constants'
import { createWorkerGenerator } from '../shared/pdfWorkerClient'
import {
  MAX_BOXES,
  LOOP_MEASUREMENTS,
  LV_VOLT_MEASUREMENTS,
  voltRange,
} from './generators/LvServiceBoxLimits'

// ── PDF generation runs off the main thread via the shared PDF worker ────────
const generateSvcBoxPdf = createWorkerGenerator('LvServiceBoxPdfGenerator', 'generateSvcBoxPdf')

const FORM_KEY   = '220F028C'
const FORM_LABEL = 'LV Service Box Commissioning Certificate'
const ACCENT     = APP_ACCENT
const SB_BG      = WIZARD_COLORS.bg
const SB_MID     = WIZARD_COLORS.mid
const SB_BORDER  = WIZARD_COLORS.border

// Steps 0 and 1 come before the boxes. Box steps start at index FIRST_BOX.
const FIRST_BOX = 2

const AS_BUILT_ITEMS = [
  { key: 'asBuiltEE',        label: '360S014EE – As-built Electrical Equipment Record' },
  { key: 'asBuiltED',        label: '360S014ED – As-built LV Box Record' },
  { key: 'asBuiltEI',        label: '360S014EI – As-built Underground Network Distribution Panel Layout Record' },
  { key: 'asBuiltLabelling', label: 'Labelling completed per 393S004 Labelling and Safety Signage Requirements Standard' },
]

const INSTALL_ITEMS = [
  { key: 'installLocation',  label: 'Installed at the correct location as per 393S009 UG Design Standard' },
  { key: 'installHeight',    label: 'Installed at the correct height with respect to the proposed finished ground level and manufacturer’s recommendations' },
  { key: 'installTouchSafe', label: 'All connections touch safe (IP2X of IEC 60529 – a standard test finger cannot make contact with live parts)' },
]

// ── Shapes ───────────────────────────────────────────────────────────────────
const emptyBox = () => ({
  id: '',
  neutralConnected: false,
  neutralEarthed: false,
  loop:  Object.fromEntries(LOOP_MEASUREMENTS.map(m => [m.key, false])),
  volts: Object.fromEntries(LV_VOLT_MEASUREMENTS.map(m => [m.key, ''])),
})

const initState = () => {
  const prefs = getUserPrefs()
  return getBaseFormState({
    asBuiltEE: false, asBuiltED: false, asBuiltEI: false, asBuiltLabelling: false,
    installLocation: false, installHeight: false, installTouchSafe: false,
    boxes: [emptyBox()],
    isnId: prefs.isnId || '',
  })
}

// Dev-only sample boxes for the 🧪 fill button. All readings are in range so
// the Confirmed column shows ticks. null in production.
const DEV_BOXES = import.meta.env.DEV
  ? ['LVB-1001', 'LVB-1002', 'LVB-1003', 'LVB-1004'].map((id, i) => ({
      id,
      neutralConnected: true,
      neutralEarthed: i === 3,
      loop:  Object.fromEntries(LOOP_MEASUREMENTS.map(m => [m.key, true])),
      volts: { rw: '410', wb: '412', br: '411', rn: '240', wn: '239', bn: '241' },
    }))
  : null

const boxStepLabel = (i, b) => (b.id ? `Box ${i + 1} — ${b.id}` : `Box ${i + 1}`)

const buildSteps = boxes => [
  'Job Details',
  'As-Built & Installation',
  ...boxes.map((b, i) => boxStepLabel(i, b)),
  'Testing Attestation',
  'Photos',
  'Preview & Print',
]

// ── Shared styles ────────────────────────────────────────────────────────────
const NOTE_BOX = {
  background: SB_BG, border: `1px solid ${SB_BORDER}`, borderRadius: 8,
  padding: '8px 12px', marginBottom: 12, fontSize: 12, color: '#3730a3', lineHeight: 1.4,
}
const ADD_BTN = {
  width: '100%', padding: '11px 0', marginTop: 4, borderRadius: 8,
  border: `2px dashed ${ACCENT}`, background: SB_BG,
  color: ACCENT, fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
}
const REMOVE_BTN = {
  width: '100%', padding: '11px 0', marginTop: 8, borderRadius: 8,
  border: '2px solid #fca5a5', background: '#fff5f5',
  color: '#dc2626', fontWeight: 700, fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
}

// ── Sub-components ───────────────────────────────────────────────────────────
function ConfirmToggle({ label, confirmed, onToggle, accent = ACCENT }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      style={{
        width: '100%', padding: '11px 14px', borderRadius: 10, marginBottom: 6,
        border: `2px solid ${confirmed ? accent : '#e5e7eb'}`,
        background: confirmed ? accent + '12' : '#fff',
        cursor: 'pointer', fontFamily: 'inherit',
        display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left',
      }}
    >
      <span style={{
        width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
        background: confirmed ? accent : '#f3f4f6',
        border: `2px solid ${confirmed ? accent : '#d1d5db'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 12, color: confirmed ? '#fff' : 'transparent', fontWeight: 700,
      }}>✓</span>
      <span style={{
        fontSize: 13, lineHeight: 1.45,
        fontWeight: confirmed ? 600 : 400,
        color: confirmed ? '#111827' : '#374151',
      }}>{label}</span>
    </button>
  )
}

function VoltInput({ meas, value, onChange }) {
  const status = voltRange(meas.key, value)
  const ok  = status === true
  const bad = status === false
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 7 }}>
      <span style={{ fontSize: 13, fontWeight: 600, color: ACCENT, minWidth: 56 }}>{meas.label}</span>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        placeholder="—"
        onChange={e => onChange(e.target.value)}
        style={{
          flex: 1, minWidth: 0, padding: '9px 10px', borderRadius: 7,
          fontFamily: 'inherit', fontSize: 14, outline: 'none', boxSizing: 'border-box',
          border: `1.5px solid ${bad ? '#ef4444' : ok ? '#16a34a' : '#e5e7eb'}`,
          background: bad ? '#fef2f2' : ok ? '#f0fdf4' : '#fff',
        }}
      />
      {status === null && (
        <span style={{ fontSize: 11, color: '#9ca3af', whiteSpace: 'nowrap', minWidth: 68, textAlign: 'right' }}>
          {meas.acceptable}
        </span>
      )}
      {ok && (
        <span style={{ fontSize: 13, color: '#16a34a', fontWeight: 700, minWidth: 68, textAlign: 'right' }}>✓</span>
      )}
      {bad && (
        <span style={{ fontSize: 10, color: '#ef4444', fontWeight: 700, whiteSpace: 'nowrap', minWidth: 68, textAlign: 'right', lineHeight: 1.2 }}>
          ✗ {meas.acceptable}
        </span>
      )}
    </div>
  )
}

// ── Wizard ───────────────────────────────────────────────────────────────────
export default function LvServiceBoxWizard({ onClose }) {
  const [step, setStep]     = useState(0)
  const [d, setD]           = useState(initState)
  const [photos, setPhotos] = useState([])

  const boxes      = d.boxes || []
  const boxCount   = boxes.length
  const attestStep = FIRST_BOX + boxCount
  const photosStep = attestStep + 1
  const previewStep = attestStep + 2
  const steps      = buildSteps(boxes)
  const isPreview  = step === previewStep

  const { draftPickerProps, openSave, openLoad } = useDraftPicker({
    setD, setPhotos, setStep,
    formKey: FORM_KEY, formLabel: FORM_LABEL,
    d, step, photos, accent: ACCENT,
  })

  const { pdfBytes, pdfBlobUrl, triggerGenerate, clearPdf, buildPreviewContent } =
    usePdfGenerate(generateSvcBoxPdf)

  const { handleDevFill } = useWizardSetup(d, setD, step, FORM_KEY, DEV_BOXES ? { boxes: DEV_BOXES } : null)
  const { clearDraft: clearFormDraft } = useDraft(FORM_KEY, d, step, photos)
  // The step count depends on how many boxes were saved, so the photos step is
  // resolved from the snapshot's own box count.
  const crashRecovery = useCrashRecovery({
    formKey: FORM_KEY, setD, setStep, setPhotos,
    maxStep: data => FIRST_BOX + (Array.isArray(data.boxes) ? data.boxes.length : 1) + 1,
  })

  // ── State helpers ──────────────────────────────────────────────────────────
  const toggleFlag = k => setD(p => ({ ...p, [k]: !p[k] }))

  const updateBox      = (i, fn) => setD(p => ({ ...p, boxes: p.boxes.map((b, idx) => (idx === i ? fn(b) : b)) }))
  const setBoxField    = (i, field, val) => updateBox(i, b => ({ ...b, [field]: val }))
  const toggleBoxField = (i, field) => updateBox(i, b => ({ ...b, [field]: !b[field] }))
  const setBoxGroup    = (i, group, key, val) => updateBox(i, b => ({ ...b, [group]: { ...b[group], [key]: val } }))
  const toggleBoxGroup = (i, group, key) => updateBox(i, b => ({ ...b, [group]: { ...b[group], [key]: !b[group]?.[key] } }))

  // Adding a box opens it straight away. Removing one keeps the step on a valid box.
  const addBox = () => {
    if (boxCount >= MAX_BOXES) return
    setD(p => ({ ...p, boxes: [...p.boxes, emptyBox()] }))
    setStep(FIRST_BOX + boxCount)
  }
  const removeBox = i => {
    if (boxCount <= 1) return
    setD(p => ({ ...p, boxes: p.boxes.filter((_, idx) => idx !== i) }))
    setStep(FIRST_BOX + Math.min(i, boxCount - 2))
  }

  const goNext = () => {
    const n = step + 1
    setStep(n)
    if (n === previewStep) triggerGenerate(d, photos)
  }

  const handleShare = () => {
    sharePdf(
      pdfBytes,
      buildPdfFilename(d.projectName, d.npJobNumber, boxes[0]?.id, FORM_LABEL),
      pdfBlobUrl,
      clearFormDraft,
    )
  }

  const missingFields = [
    !d.pcoWONo    && 'SAP W/O No.',
    !d.streetRoad && 'No./Street/Road',
    !d.contractor && 'Contractor Name',
    !d.namePrint  && 'Name (Print)',
    !d.signed     && 'Signature',
    boxes.some(b => !b.id) && 'Powerco Box ID (every box)',
  ].filter(Boolean)

  // ── One box: ID, neutral, loop and LV readings, all on one step ────────────
  const renderBoxStep = i => {
    const b = boxes[i]
    return (
      <div key={`box-${i}`}>
        <SectionHead label={`Box ${i + 1} of ${boxCount}`} sub="Complete this box, then move on to the next." accent={ACCENT} />
        <WF label="Powerco Box ID No." v={b.id} set={v => setBoxField(i, 'id', v)} accent={ACCENT} />

        <SectionHead label="c) Neutral Connection" accent={ACCENT} />
        <ConfirmToggle
          label="Each neutral is securely connected to the neutral bar"
          confirmed={!!b.neutralConnected}
          onToggle={() => toggleBoxField(i, 'neutralConnected')}
        />
        <ConfirmToggle
          label="Neutral bar securely connected to an earth rod via 35mm² cable (end of line/circuit only)"
          confirmed={!!b.neutralEarthed}
          onToggle={() => toggleBoxField(i, 'neutralEarthed')}
        />

        <SectionHead label="d) Loop Impedance Tests" accent={ACCENT} />
        <div style={NOTE_BOX}>
          Measured at the source side of each LV fuse holder (refer 220S047). Tick each connection
          that is acceptable. If fuse sizes are unknown, results should be less than 0.5 Ω for
          residential or less than 0.2 Ω for commercial/industrial areas.
        </div>
        {LOOP_MEASUREMENTS.map(m => (
          <ConfirmToggle
            key={m.key}
            label={`${m.label} (all points)`}
            confirmed={!!b.loop?.[m.key]}
            onToggle={() => toggleBoxGroup(i, 'loop', m.key)}
          />
        ))}

        <SectionHead label="e) Low Voltage Checks" accent={ACCENT} />
        <div style={NOTE_BOX}>Measured at the source side of LV fuses.</div>
        {LV_VOLT_MEASUREMENTS.map(m => (
          <VoltInput
            key={m.key}
            meas={m}
            value={b.volts?.[m.key] ?? ''}
            onChange={v => setBoxGroup(i, 'volts', m.key, v)}
          />
        ))}

        <div style={{ height: 1, background: '#eee', margin: '16px 0 4px' }} />
        {boxCount > 1 && (
          <button type="button" onClick={() => removeBox(i)} style={REMOVE_BTN}>✕ Remove this box</button>
        )}
        {boxCount < MAX_BOXES && (
          <button type="button" onClick={addBox} style={ADD_BTN}>
            + Add another box ({boxCount} / {MAX_BOXES})
          </button>
        )}
      </div>
    )
  }

  // ── Steps ──────────────────────────────────────────────────────────────────
  const renderCurrentStep = () => {
    if (isPreview) return null

    if (step === 0) return (
      <JobDetailsStep key="s0" d={d} setD={setD} accent={ACCENT} onOpenDrafts={openLoad} />
    )

    if (step === 1) return (
      <div key="s1">
        <SectionHead label="a) As-Built Information Records Uploaded to SAP" accent={ACCENT} />
        <p style={{ fontSize: 13, color: '#6b7280', margin: '0 0 12px', lineHeight: 1.5 }}>
          Confirm each record is completed and uploaded to SAP before commissioning.
        </p>
        {AS_BUILT_ITEMS.map(item => (
          <ConfirmToggle
            key={item.key}
            label={item.label}
            confirmed={!!d[item.key]}
            onToggle={() => toggleFlag(item.key)}
          />
        ))}

        <div style={{ height: 1, background: '#eee', margin: '16px 0 14px' }} />

        <SectionHead label="b) Installation Checks" accent={ACCENT} />
        <p style={{ fontSize: 13, color: '#6b7280', margin: '0 0 12px', lineHeight: 1.5 }}>
          Tap each check that is acceptable. Leave it unticked if it is not.
        </p>
        {INSTALL_ITEMS.map(item => (
          <ConfirmToggle
            key={item.key}
            label={item.label}
            confirmed={!!d[item.key]}
            onToggle={() => toggleFlag(item.key)}
          />
        ))}
      </div>
    )

    if (step >= FIRST_BOX && step < attestStep) return renderBoxStep(step - FIRST_BOX)

    if (step === attestStep) return (
      <div key="attest">
        <SectionHead label="f) Testing Attestation" accent={ACCENT} />
        <p style={{ fontSize: 13, color: '#6b7280', margin: '0 0 12px', lineHeight: 1.5 }}>
          I certify that the work to which this certificate applies has been done lawfully and
          safely and that the information in this certificate is correct and that the equipment
          is safe to energise.
        </p>

        <div style={{
          background: '#fff', border: '1.5px solid #e5e7eb',
          borderRadius: 10, overflow: 'hidden', marginBottom: 12,
        }}>
          {[
            { label: 'Name',   value: d.namePrint },
            { label: 'Date',   value: d.dateWorkCompleted },
            { label: 'ISN ID', value: d.isnId },
          ].map(({ label, value }, i, arr) => (
            <div key={label} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '12px 14px',
              borderBottom: i < arr.length - 1 ? '1px solid #f3f4f6' : 'none',
            }}>
              <span style={{ fontSize: 12, color: '#6b7280', fontWeight: 600, minWidth: 60 }}>{label}</span>
              <span style={{ fontSize: 14, fontWeight: 600, color: value ? '#111827' : '#d1d5db' }}>
                {value || '—'}
              </span>
            </div>
          ))}
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '12px 14px', borderTop: '1px solid #f3f4f6',
          }}>
            <span style={{ fontSize: 12, color: '#6b7280', fontWeight: 600, minWidth: 60 }}>Signature</span>
            <span style={{ fontSize: 13, fontWeight: 700, color: d.signed ? '#16a34a' : '#d1d5db' }}>
              {d.signed ? '✓ Saved' : '—'}
            </span>
          </div>
        </div>

        {(!d.namePrint || !d.isnId || !d.signed) ? (
          <div style={{
            background: '#fef3c7', border: '1px solid #f59e0b',
            borderRadius: 8, padding: '10px 14px', fontSize: 13, color: '#92400e', lineHeight: 1.5,
          }}>
            ⚠️ Some details are missing — tap ⚙️ in the app header to complete your My Details
          </div>
        ) : (
          <div style={{
            background: ACCENT + '12', border: `1.5px solid ${ACCENT}40`,
            borderRadius: 8, padding: '10px 14px', fontSize: 13, color: ACCENT, fontWeight: 600,
          }}>
            ✓ All attestation details loaded from My Details
          </div>
        )}
      </div>
    )

    if (step === photosStep) return (
      <div key="photos">
        <PhotoAttachStep photos={photos} onChange={setPhotos} accent={ACCENT} />
      </div>
    )

    return null
  }

  const previewContent = buildPreviewContent(() => triggerGenerate(d, photos), ACCENT)

  return (
    <>
      <CrashRecoveryBanner recovery={crashRecovery} accent={ACCENT} />

      <WizardShell
        title={FORM_LABEL}
        formNumber={FORM_KEY}
        headerIcon={<FileText size={22} color="#fff" style={{ flexShrink: 0 }} />}
        steps={steps}
        step={step}
        onStepClick={i => { setStep(i); if (i === previewStep) triggerGenerate(d, photos) }}
        onClose={onClose}
        onBack={() => setStep(s => s - 1)}
        onSaveDraft={openSave}
        onFillTestData={handleDevFill}
        calibrationPdfUrl={import.meta.env.DEV ? `${import.meta.env.BASE_URL}forms/220F028C.pdf` : undefined}
        calibrationPageCount={import.meta.env.DEV ? 3 : undefined}
        onNext={goNext}
        accent={ACCENT}
        bg={SB_BG}
        mid={SB_MID}
        border={SB_BORDER}
        isPreview={isPreview}
        onShare={handleShare}
        onClosePreview={() => { setStep(s => s - 1); clearPdf() }}
        missingFields={missingFields}
        previewContent={previewContent}
      >
        {renderCurrentStep()}
      </WizardShell>

      <DraftPicker {...draftPickerProps} />
    </>
  )
}
