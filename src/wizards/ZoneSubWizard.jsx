// 360S014EF — AS-Built Zone Substation Equipment Record
import { useState } from 'react'
import { Building2 } from 'lucide-react'
import { WizardShell } from '../shared/WizardShell'
import { WCB, SectionHead } from '../shared/WizardInputs'
import { LimitedWF, LimitedTA } from '../shared/LimitedFields'
import { ZONE_SUB } from '../shared/formLimits'
import { PhotoAttachStep } from '../shared/PhotoAttachStep'
import { sharePdf, buildPdfFilename } from '../shared/sharePdf'
import { getBaseFormState } from '../shared/userPrefs'
import { JobDetailsStep } from '../shared/JobDetailsStep'
import { usePdfGenerate } from '../shared/usePdfGenerate'
import { useWizardSetup } from '../shared/useWizardSetup'
import { useDraft, useCrashRecovery } from '../shared/useDraft'
import { DraftPicker } from '../shared/DraftPicker'
import { useDraftPicker } from '../shared/useDraftPicker'
import { CrashRecoveryBanner } from '../shared/CrashRecoveryBanner'
import { APP_ACCENT, WIZARD_COLORS } from '../shared/constants'
import { createWorkerGenerator } from '../shared/pdfWorkerClient'

// ── PDF generation runs off the main thread via the shared PDF worker ────────
const generateEfPdf = createWorkerGenerator('ZoneSubPdfGenerator', 'generateEfPdf')

const FORM_KEY = '360S014EF'
const ACCENT = APP_ACCENT
const EF_BG = WIZARD_COLORS.bg
const EF_MID = WIZARD_COLORS.mid
const EF_BORDER = WIZARD_COLORS.border

const H = ZONE_SUB.header
const M = ZONE_SUB.maintenance
const R = ZONE_SUB.replacement
const T = ZONE_SUB.table
const MAX_ITEMS = T.rows

const EF_STEPS = [
  'Job Details',
  'Maintenance / Modification',
  'New / Replacement',
  'Additional Equipment',
  'Photos',
  'Preview & Print',
]
const PREVIEW_STEP = EF_STEPS.length - 1

const emptyRow = () => ({
  installedOrRemoved: '',
  equipmentId: '',
  serialNo: '',
  manufacturerModel: '',
  description: '',
  drawingRef: '',
})

// Toggle for an optional section. Defined at module level so it keeps its identity between renders.
function AppliesToggle({ applies, label, onToggle }) {
  return (
    <button type="button" onClick={onToggle} style={{
      width: '100%', padding: '12px 16px', borderRadius: 8, marginBottom: 16,
      border: `2px solid ${applies ? ACCENT : '#ddd'}`,
      background: applies ? ACCENT : '#fff',
      color: applies ? '#fff' : '#555',
      fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer',
      textAlign: 'left', display: 'flex', alignItems: 'center', gap: 10,
    }}>
      <span style={{ fontSize: 18 }}>{applies ? '✓' : '○'}</span>
      {label}
    </button>
  )
}

export default function ZoneSubWizard({ onClose }) {
  const [step, setStep] = useState(0)
  const [d, setD] = useState(() => getBaseFormState({
    substation: '',
    maintenanceApplies: false,
    maintenanceEquipmentId: '',
    maintenanceParentEquipmentId: '',
    maintenanceEquipmentDescription: '',
    maintenanceDescription: '',
    replacementApplies: false,
    newEquipmentId: '',
    oldEquipmentId: '',
    drawingReferenceNo: '',
    manufacturer: '',
    model: '',
    serialNo: '',
    replacementDescription: '',
    additionalItems: [emptyRow()],
  }))
  const [photos, setPhotos] = useState([])

  const isPreview = step === PREVIEW_STEP

  const { draftPickerProps, openSave, openLoad } = useDraftPicker({
    setD, setPhotos, setStep,
    formKey: FORM_KEY, formLabel: 'Zone Sub Equipment Record',
    d, step, photos, accent: ACCENT,
  })

  const { pdfBytes, pdfBlobUrl, triggerGenerate, clearPdf, buildPreviewContent } =
    usePdfGenerate(generateEfPdf)

  // Dev autofill: fill every equipment row on the form (the shared dev fill stops at 11).
  const devOverrides = import.meta.env.DEV ? {
    additionalItems: Array.from({ length: MAX_ITEMS }, (_, i) => ({
      installedOrRemoved: i % 2 === 0 ? 'Installed' : 'Removed',
      equipmentId: `EQ-${i + 1}`,
      serialNo: `SN-${2000 + i}`,
      manufacturerModel: `ABB Model-${i + 1}`,
      description: `Test item ${i + 1} for coordinate calibration.`,
      drawingRef: `DRG-${100 + i}`,
    })),
  } : null
  const { set, handleDevFill } = useWizardSetup(d, setD, step, FORM_KEY, devOverrides)
  const { clearDraft: clearFormDraft } = useDraft(FORM_KEY, d, step, photos)
  const crashRecovery = useCrashRecovery({
    formKey: FORM_KEY, setD, setStep, setPhotos, maxStep: EF_STEPS.length - 2,
  })

  const setRow = (i, field, val) => setD(p => {
    const items = [...p.additionalItems]
    items[i] = { ...items[i], [field]: val }
    return { ...p, additionalItems: items }
  })

  const addRow = () => setD(p =>
    p.additionalItems.length < MAX_ITEMS
      ? { ...p, additionalItems: [...p.additionalItems, emptyRow()] }
      : p
  )

  const removeRow = i => setD(p => ({
    ...p,
    additionalItems: p.additionalItems.length > 1
      ? p.additionalItems.filter((_, idx) => idx !== i)
      : [emptyRow()],
  }))

  const handleShare = () => {
    sharePdf(
      pdfBytes,
      buildPdfFilename(d.projectName, d.npJobNumber, d.substation, 'Zone Sub Equipment Record'),
      pdfBlobUrl,
      clearFormDraft,
    )
  }

  const missingFields = [
    !d.pcoWONo && 'PCo W/O No.',
    !d.streetRoad && 'No./Street/Road',
    !d.contractor && 'Contractor',
    !d.namePrint && 'Name (Print)',
    !d.maintenanceApplies && !d.replacementApplies && 'Select at least one work type',
  ].filter(Boolean)

  const renderCurrentStep = () => {
    switch (step) {
      case 0: return (
        <JobDetailsStep
          key="s0"
          d={d}
          setD={setD}
          accent={ACCENT}
          onOpenDrafts={openLoad}
          limits={{ streetRoad: H.streetRoad, cityTown: H.cityTown, district: H.district }}
          topChildren={
            <LimitedWF label="Substation" v={d.substation} set={set('substation')} spec={H.substation} accent={ACCENT} />
          }
        />
      )

      case 1: return (
        <div key="s1">
          <AppliesToggle
            applies={d.maintenanceApplies}
            label="Maintenance / Modification applies to this job"
            onToggle={() => set('maintenanceApplies', !d.maintenanceApplies)}
          />
          {d.maintenanceApplies ? (
            <>
              <SectionHead label="Equipment" accent={ACCENT} />
              <LimitedWF label="Equipment ID" v={d.maintenanceEquipmentId} set={set('maintenanceEquipmentId')} spec={M.equipmentId} accent={ACCENT} />
              <LimitedWF label="Equipment ID of Parent Equipment" v={d.maintenanceParentEquipmentId} set={set('maintenanceParentEquipmentId')} spec={M.parentEquipmentId} accent={ACCENT} />
              <LimitedWF label="Description of Equipment" v={d.maintenanceEquipmentDescription} set={set('maintenanceEquipmentDescription')} spec={M.equipmentDescription} accent={ACCENT} />
              <LimitedTA
                label="Description of maintenance, modification, setting change or alteration"
                v={d.maintenanceDescription}
                set={set('maintenanceDescription')}
                spec={M.description}
                accent={ACCENT}
              />
            </>
          ) : (
            <div style={{ background: '#f4f4f8', border: '1px solid #ddd', borderRadius: 10, padding: '20px 18px', textAlign: 'center', color: '#666', fontSize: 14 }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>🔧</div>
              <strong>Not applicable</strong>
              <p style={{ margin: '8px 0 0', fontSize: 13, color: '#888' }}>Toggle the button above if this section applies.</p>
            </div>
          )}
        </div>
      )

      case 2: return (
        <div key="s2">
          <AppliesToggle
            applies={d.replacementApplies}
            label="New / Replacement applies to this job"
            onToggle={() => set('replacementApplies', !d.replacementApplies)}
          />
          {d.replacementApplies ? (
            <>
              <SectionHead label="Equipment IDs" accent={ACCENT} />
              <LimitedWF label="New Equipment ID" v={d.newEquipmentId} set={set('newEquipmentId')} spec={R.newEquipmentId} accent={ACCENT} />
              <LimitedWF label="Old Equipment ID" v={d.oldEquipmentId} set={set('oldEquipmentId')} spec={R.oldEquipmentId} accent={ACCENT} />
              <LimitedWF label="As-Built Drawing Reference No" v={d.drawingReferenceNo} set={set('drawingReferenceNo')} spec={R.drawingReferenceNo} accent={ACCENT} />
              <SectionHead label="Make / Model" accent={ACCENT} />
              <LimitedWF label="Manufacturer" v={d.manufacturer} set={set('manufacturer')} spec={R.manufacturer} accent={ACCENT} />
              <LimitedWF label="Model" v={d.model} set={set('model')} spec={R.model} accent={ACCENT} />
              <LimitedWF label="Serial No" v={d.serialNo} set={set('serialNo')} spec={R.serialNo} accent={ACCENT} />
              <LimitedTA
                label="Description of new item and/or reason for replacement"
                v={d.replacementDescription}
                set={set('replacementDescription')}
                spec={R.description}
                accent={ACCENT}
              />
            </>
          ) : (
            <div style={{ background: '#f4f4f8', border: '1px solid #ddd', borderRadius: 10, padding: '20px 18px', textAlign: 'center', color: '#666', fontSize: 14 }}>
              <div style={{ fontSize: 28, marginBottom: 8 }}>🔄</div>
              <strong>Not applicable</strong>
              <p style={{ margin: '8px 0 0', fontSize: 13, color: '#888' }}>Toggle the button above if this section applies.</p>
            </div>
          )}
        </div>
      )

      case 3: return (
        <div key="s3">
          <SectionHead label="Additional Equipment Items" sub="Use this section when more than one item was installed or removed" accent={ACCENT} />
          <div style={{ background: EF_BG, border: `1px solid ${EF_BORDER}`, borderRadius: 8, padding: '10px 12px', marginBottom: 12, fontSize: 12, color: ACCENT }}>
            Leave this section empty if all details fit on page 1. The table has {MAX_ITEMS} rows.
          </div>
          {d.additionalItems.map((row, i) => (
            <div key={i} style={{ background: '#f8f8ff', border: '1.5px solid #ddd', borderRadius: 10, padding: 11, marginBottom: 10, position: 'relative' }}>
              <button onClick={() => removeRow(i)} title="Remove this item"
                style={{ position: 'absolute', top: 8, right: 8, background: 'none', border: 'none', fontSize: 18, color: '#999', cursor: 'pointer', padding: 0 }}>×</button>
              <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 8, color: ACCENT }}>Item {i + 1}</div>
              <WCB label="Installed or Removed" options={['Installed', 'Removed']} value={row.installedOrRemoved}
                onChange={v => setRow(i, 'installedOrRemoved', row.installedOrRemoved === v ? '' : v)} accent={ACCENT} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <LimitedWF label="Equipment ID" v={row.equipmentId} set={v => setRow(i, 'equipmentId', v)} spec={T.cols.equipmentId} accent={ACCENT} />
                <LimitedWF label="Serial No" v={row.serialNo} set={v => setRow(i, 'serialNo', v)} spec={T.cols.serialNo} accent={ACCENT} />
                <LimitedWF label="Manufacturer/Model" v={row.manufacturerModel} set={v => setRow(i, 'manufacturerModel', v)} spec={T.cols.manufacturerModel} accent={ACCENT} />
                <LimitedWF label="Drawing Ref No" v={row.drawingRef} set={v => setRow(i, 'drawingRef', v)} spec={T.cols.drawingRef} accent={ACCENT} />
              </div>
              <LimitedWF label="Description of New Item" v={row.description} set={v => setRow(i, 'description', v)} spec={T.cols.description} accent={ACCENT} />
            </div>
          ))}
          {d.additionalItems.length < MAX_ITEMS && (
            <button onClick={addRow}
              style={{ width: '100%', padding: '11px 16px', borderRadius: 8, border: `2px dashed ${ACCENT}`, background: EF_BG, color: ACCENT, fontFamily: 'inherit', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
              + Add Another Item ({d.additionalItems.length} / {MAX_ITEMS})
            </button>
          )}
        </div>
      )

      case 4: return (
        <div key="s4">
          <PhotoAttachStep photos={photos} onChange={setPhotos} accent={ACCENT} />
        </div>
      )

      default: return null
    }
  }

  const previewContent = buildPreviewContent(() => triggerGenerate(d, photos), ACCENT)

  return (
    <>
      <CrashRecoveryBanner recovery={crashRecovery} accent={ACCENT} />

      <WizardShell
        title="Zone Substation Equipment Record"
        formNumber={FORM_KEY}
        headerIcon={<Building2 size={22} color="#fff" style={{ flexShrink: 0 }} />}
        steps={EF_STEPS}
        step={step}
        onStepClick={setStep}
        onClose={onClose}
        onBack={() => setStep(s => s - 1)}
        onSaveDraft={openSave}
        onFillTestData={handleDevFill}
        calibrationPdfUrl={import.meta.env.DEV ? `${import.meta.env.BASE_URL}forms/360S014EF.pdf` : undefined}
        calibrationPageCount={import.meta.env.DEV ? 2 : undefined}
        onNext={() => {
          const next = step + 1
          setStep(next)
          if (next === PREVIEW_STEP) triggerGenerate(d, photos)
        }}
        accent={ACCENT}
        bg={EF_BG}
        mid={EF_MID}
        border={EF_BORDER}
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
