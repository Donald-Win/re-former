// As-built Line Fault Indicator Record — one wizard that produces whichever of
// LM2SAT / PM3SAT / PM6SAT / PM9SAT matches the layout and master type.
import { useState } from 'react'
import { FileText } from 'lucide-react'
import { WizardShell } from '../shared/WizardShell'
import { WF, WTA, WCB, SectionHead, wLbl } from '../shared/WizardInputs'
import { PhotoAttachStep } from '../shared/PhotoAttachStep'
import { sharePdf, buildPdfFilename } from '../shared/sharePdf'
import { getBaseFormState } from '../shared/userPrefs'
import { JobDetailsStep } from '../shared/JobDetailsStep'
import { usePdfGenerate } from '../shared/usePdfGenerate'
import { useDraft, useCrashRecovery } from '../shared/useDraft'
import { DraftPicker } from '../shared/DraftPicker'
import { useDraftPicker } from '../shared/useDraftPicker'
import { CrashRecoveryBanner } from '../shared/CrashRecoveryBanner'
import { APP_ACCENT, WIZARD_COLORS } from '../shared/constants'
import { createWorkerGenerator } from '../shared/pdfWorkerClient'
import {
  LAYOUTS, MASTER_TYPES, BATTERY_SUGGESTIONS,
  selectForm, getFormSpec, buildSteps, canAdvance,
} from './generators/LineFaultIndicatorForms'

const generateLfi = createWorkerGenerator('LineFaultIndicatorPdfGenerator', 'generateLfiPdf')

const FORM_KEY = 'LFI'
const ACCENT = APP_ACCENT
const BG = WIZARD_COLORS.bg
const MID = WIZARD_COLORS.mid
const BORDER = WIZARD_COLORS.border

// Use the default only when the tech has never set the value. An empty string
// means they cleared it, and that must stay empty.
const orDefault = (value, fallback) => (value === undefined || value === null ? fallback : value)

const warn = {
  background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: 8,
  padding: '10px 12px', marginBottom: 12, fontSize: 13, color: '#92400e', lineHeight: 1.4,
}

const initState = () => getBaseFormState({
  layout: '',
  masterType: '',
  manufacturer: undefined,
  modelName: undefined,
  owner: undefined,
  ampRegion: '',
  sapObject: '',
  feederId: '',
  simId: '',
  satellites: {},
  pm: {},
  poles: [],
  comments: '',
})

export default function LineFaultIndicatorWizard({ onClose }) {
  const [step, setStep] = useState(0)
  const [d, setD] = useState(initState)
  const [photos, setPhotos] = useState([])

  const formId = selectForm(d)
  const spec = formId ? getFormSpec(formId) : null
  const steps = buildSteps(d)
  const current = steps[step] || steps[0]
  const isPreview = current.id === 'preview'
  const previewStep = steps.length - 1

  const { draftPickerProps, openSave, openLoad } = useDraftPicker({
    setD, setPhotos, setStep,
    formKey: FORM_KEY, formLabel: 'Line Fault Indicator Record',
    d, step, photos, accent: ACCENT,
  })

  const { pdfBytes, pdfBlobUrl, triggerGenerate, clearPdf, buildPreviewContent } =
    usePdfGenerate(generateLfi)

  const { clearDraft: clearFormDraft } = useDraft(FORM_KEY, d, step, photos)
  const crashRecovery = useCrashRecovery({
    formKey: FORM_KEY, setD, setStep, setPhotos,
    maxStep: data => buildSteps(data).length - 2,
  })

  // ── State setters ───────────────────────────────────────────────────────────
  const set = k => v => setD(p => ({ ...p, [k]: v }))
  const setSat = (letter, field, v) => setD(p => ({
    ...p,
    satellites: { ...(p.satellites || {}), [letter]: { ...((p.satellites || {})[letter] || {}), [field]: v } },
  }))
  const setPm = (field, v) => setD(p => ({ ...p, pm: { ...(p.pm || {}), [field]: v } }))
  const setPole = (i, v) => setD(p => {
    const poles = [...(p.poles || [])]
    poles[i] = v
    return { ...p, poles }
  })

  const generate = () => triggerGenerate({ ...d, formId }, photos)

  const goNext = () => {
    if (!canAdvance(current.id, d)) return
    const n = step + 1
    setStep(n)
    if (steps[n]?.id === 'preview') generate()
  }

  const handleShare = () => {
    sharePdf(
      pdfBytes,
      buildPdfFilename(d.projectName, d.npJobNumber, spec ? `${spec.id} Line Fault Indicator Record` : 'Line Fault Indicator Record'),
      pdfBlobUrl,
      clearFormDraft,
    )
  }

  // ── Preview checks ──────────────────────────────────────────────────────────
  const missingFields = [
    !d.layout && 'Layout',
    d.layout === 'trunk3' && !d.masterType && 'Master type',
    !d.namePrint && 'Name (Print)',
    !d.contractor && 'Contractor',
    !d.streetRoad && 'No./Street/Road',
    !d.pcoWONo && 'PCo W/O No.',
    ...(spec ? spec.letters.filter(L => {
      const s = (d.satellites || {})[L] || {}
      return !s.parts || !s.serial
    }).map(L => `Part & serial for conductor ${L}`) : []),
    spec?.isPoleMaster && !(d.pm || {}).poleId && 'Pole master pole ID',
  ].filter(Boolean)

  // ── Step content ────────────────────────────────────────────────────────────
  const renderStep = () => {
    switch (current.id) {
      case 'job':
        return <JobDetailsStep d={d} setD={setD} accent={ACCENT} onOpenDrafts={openLoad} />

      case 'layout':
        return (
          <div>
            <SectionHead label="Layout of the work" accent={ACCENT}
              sub="Pick the layout that matches the arrangement diagram on site." />
            <WCB options={LAYOUTS.map(l => l.label)}
              value={LAYOUTS.find(l => l.id === d.layout)?.label || ''}
              onChange={label => set('layout')(LAYOUTS.find(l => l.label === label).id)}
              accent={ACCENT} />
            {!d.layout && <div style={warn}>Choose a layout to continue.</div>}
            {formId && (
              <div style={{ fontSize: 13, color: '#374151', marginTop: 8 }}>
                This will be recorded on <strong>{spec.docNo}</strong> ({spec.id}).
              </div>
            )}
          </div>
        )

      case 'master':
        return (
          <div>
            <SectionHead label="Master type" accent={ACCENT}
              sub="A single trunk can use a line master or a pole master." />
            <WCB options={MASTER_TYPES.map(m => m.label)}
              value={MASTER_TYPES.find(m => m.id === d.masterType)?.label || ''}
              onChange={label => set('masterType')(MASTER_TYPES.find(m => m.label === label).id)}
              accent={ACCENT} />
            {!d.masterType && <div style={warn}>Choose a master type to continue.</div>}
          </div>
        )

      case 'equipment':
        return (
          <div>
            <SectionHead label="Equipment" accent={ACCENT}
              sub="Values in these boxes are starting points from the form. Change any that differ." />
            <WF label="Manufacturer" v={orDefault(d.manufacturer, spec.defaults.manufacturer)}
              set={set('manufacturer')} accent={ACCENT} />
            <WF label="Model name" v={orDefault(d.modelName, spec.defaults.modelName)}
              set={set('modelName')} accent={ACCENT} />
            <WF label="Owner" v={orDefault(d.owner, spec.defaults.owner)} set={set('owner')} accent={ACCENT} />
            <div style={{ height: 1, background: '#eee', margin: '12px 0' }} />
            <WF label="Installed in AMP planning region" v={d.ampRegion} set={set('ampRegion')} accent={ACCENT} />
            <WF label="SAP technical object no." v={d.sapObject} set={set('sapObject')} accent={ACCENT} />
            <WF label="Feeder ID" v={d.feederId} set={set('feederId')} accent={ACCENT} />
            <WF label="SIM card ID no." v={d.simId} set={set('simId')} accent={ACCENT} />
          </div>
        )

      case 'satellites':
        return (
          <div>
            <SectionHead label="Satellite placement" accent={ACCENT}
              sub={`${spec.letters.length} conductors on ${spec.docNo}. Set the type of each.`} />
            {spec.letters.map(L => {
              const s = (d.satellites || {})[L] || {}
              return (
                <div key={L} style={{
                  background: '#fff', border: `1.5px solid ${BORDER}`, borderRadius: 10,
                  padding: '12px 12px 4px', marginBottom: 12,
                }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: ACCENT, textTransform: 'uppercase', marginBottom: 8 }}>
                    Conductor {L}
                  </div>
                  <div style={wLbl}>Type</div>
                  <WCB options={spec.options.satType} value={orDefault(s.type, spec.defaults.satType)}
                    onChange={v => setSat(L, 'type', v)} accent={ACCENT} />
                  <div style={wLbl}>Line voltage (kV)</div>
                  <WCB options={spec.options.volt} value={orDefault(s.volt, spec.defaults.volt)}
                    onChange={v => setSat(L, 'volt', v)} accent={ACCENT} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 14px' }}>
                    <WF label="Manufacturer's part no." v={s.parts} set={v => setSat(L, 'parts', v)} accent={ACCENT} />
                    <WF label="Manufacturer's serial no." v={s.serial} set={v => setSat(L, 'serial', v)} accent={ACCENT} />
                  </div>
                  <div style={wLbl}>Battery type</div>
                  <WCB options={BATTERY_SUGGESTIONS} value={s.battery || ''}
                    onChange={v => setSat(L, 'battery', v)} accent={ACCENT} />
                  <WF label="Or type the battery type" v={s.battery} set={v => setSat(L, 'battery', v)} accent={ACCENT} />
                </div>
              )
            })}
          </div>
        )

      case 'pole': {
        const pm = d.pm || {}
        return (
          <div>
            <SectionHead label="Pole master placement" accent={ACCENT} />
            <WF label="Attached to (pole ID)" v={pm.poleId} set={v => setPm('poleId', v)} accent={ACCENT} />
            <WF label="Manufacturer's part no." v={pm.partNo} set={v => setPm('partNo', v)} accent={ACCENT} />
            <WF label="Manufacturer's serial no." v={pm.serial} set={v => setPm('serial', v)} accent={ACCENT} />
            <div style={wLbl}>Power supply</div>
            <WCB options={spec.options.power || []} value={pm.power || ''}
              onChange={v => setPm('power', v)} accent={ACCENT} />
            {pm.power === 'AC' && (
              <WF label="Supply transformer ID" v={pm.acTransformerId}
                set={v => setPm('acTransformerId', v)} accent={ACCENT} />
            )}
          </div>
        )
      }

      case 'poles':
        return (
          <div>
            <SectionHead label="Pole numbers" accent={ACCENT}
              sub={`The arrangement diagram on ${spec.docNo} has ${spec.poleKeys.length} pole positions.`} />
            {spec.poleKeys.map((key, i) => (
              <WF key={key} label={`Pole ${i + 1}`} v={(d.poles || [])[i]}
                set={v => setPole(i, v)} accent={ACCENT} />
            ))}
          </div>
        )

      case 'comments':
        return (
          <div>
            <WTA label="Comments" v={d.comments} set={set('comments')} rows={6} accent={ACCENT} />
          </div>
        )

      case 'photos':
        return <PhotoAttachStep photos={photos} onChange={setPhotos} accent={ACCENT} />

      default:
        return null
    }
  }

  const previewContent = buildPreviewContent(generate, ACCENT)

  return (
    <>
      <CrashRecoveryBanner recovery={crashRecovery} accent={ACCENT} />

      <WizardShell
        title="As-built Line Fault Indicator Record"
        formNumber={spec ? spec.docNo : 'Line Fault Indicator'}
        headerIcon={<FileText size={22} color="#fff" style={{ flexShrink: 0 }} />}
        steps={steps.map(s => s.label)}
        step={step}
        onStepClick={i => { if (i <= step) setStep(i) }}
        onClose={onClose}
        onBack={() => setStep(s => Math.max(0, s - 1))}
        onSaveDraft={openSave}
        onNext={goNext}
        accent={ACCENT}
        bg={BG}
        mid={MID}
        border={BORDER}
        isPreview={isPreview}
        onShare={handleShare}
        onClosePreview={() => { setStep(previewStep - 1); clearPdf() }}
        missingFields={missingFields}
        previewContent={previewContent}
      >
        {isPreview ? null : renderStep()}
      </WizardShell>

      <DraftPicker {...draftPickerProps} />
    </>
  )
}
