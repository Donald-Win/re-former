# Usage: python3 tools/extract-lfi-forms.py <folder with the four blank PDFs> <output .js>
"""Extract widget rectangles, prefilled values (/V) and dropdown options (/Opt)
from the four Line Fault Indicator PDFs, and emit the shared data module.

Prefilled values and options are DEFAULTS and OPTIONS only. The wizard lets the
tech change every one of them; nothing here is treated as permanent.
"""
import json, re, sys
from pypdf import PdfReader
import pdfplumber

SRC = (sys.argv[1] if len(sys.argv) > 1 else '.') + '/As-built_Line_Fault_Indicator_Record_{}.pdf'
FORMS = [('LM2SAT', '360S014ER'), ('PM3SAT', '360S014ES'),
         ('PM6SAT', '360S014ET'), ('PM9SAT', '360S014EU')]

FIXED = {
    'Installers_Name': 'installer', 'Contractor': 'contractor', 'StreetRoad': 'street',
    'TownDistrict': 'townDistrict', 'DateInstalled': 'dateInstalled', 'CIWRno': 'ciwrNo',
    'AMGwoNo': 'pcoWONo', 'ContractorCostCode': 'jobCostCode',
    'Manufacturer': 'manufacturer', 'ModelName': 'modelName', 'Owner': 'owner',
    'InstalledAMP': 'ampRegion', 'SAPTechObject': 'sapObject', 'FeederID': 'feederId',
    'SIMcardID': 'simId', 'Comments': 'comments', 'PoleID': 'pmPoleId', 'PM-PoleID': 'pmPoleId',
    'PolePartNo': 'pmPartNo', 'PM-ManufPart': 'pmPartNo',
    'PoleSerialNo': 'pmSerialNo', 'PM-ManufSerial': 'pmSerialNo',
    'PowerSupply': 'powerSupply', 'PowerSupply2': 'powerSupplyAc',
}
SAT = re.compile(r'^Sat([A-I])(Type|LineVolt|Parts|Serial|Battery)$')
POLE = re.compile(r'^Pole(\d)$')

def key_for(name):
    base = re.sub(r'_?(ER|ES|ET|EU)$', '', name)
    if base in FIXED:
        return ('field', FIXED[base])
    m = SAT.match(base)
    if m:
        return ('sat', m.group(1), {'Type':'type','LineVolt':'volt','Parts':'parts',
                                     'Serial':'serial','Battery':'battery'}[m.group(2)])
    m = POLE.match(base)
    if m:
        return ('pole', 'pole' + m.group(1))
    return None

def options_of(opt):
    """Dropdown options as display labels, blank entries removed.
    Entries are either a plain string or a [export, display] pair."""
    out = []
    for o in opt or []:
        label = o[-1] if isinstance(o, list) else o
        label = str(label).strip()
        if label and label not in out:
            out.append(label)
    return out


def pole_labels(path):
    """Printed 'Pole No.:' labels on page 1, as top-origin boxes."""
    with pdfplumber.open(path) as pdf:
        p = pdf.pages[0]
        words = p.extract_words()
        H = float(p.height)
    labels = []
    for i, w in enumerate(words):
        if w['text'] != 'Pole':
            continue
        for n in words[i + 1:i + 3]:
            if n['text'].startswith('No.') and abs(n['top'] - w['top']) < 2 and 0 <= n['x0'] - w['x1'] < 6:
                labels.append({'x0': round(w['x0'], 2), 'x1': round(n['x1'], 2),
                               'top': round(min(w['top'], n['top']), 2),
                               'bottom': round(max(w['bottom'], n['bottom']), 2)})
                break
    return H, labels

def assign_labels(entry, path):
    """Pair each pole field with the printed label nearest to it (one-to-one)."""
    H, labels = pole_labels(path)
    poles = entry['poles']
    pairs = []
    for key, pole in poles.items():
        l, b, r, t = pole['rect']
        wx, wy = (l + r) / 2, H - (b + t) / 2
        for idx, lab in enumerate(labels):
            lx, ly = (lab['x0'] + lab['x1']) / 2, (lab['top'] + lab['bottom']) / 2
            pairs.append(((wx - lx) ** 2 + (wy - ly) ** 2, key, idx))
    used_keys, used_idx = set(), set()
    for dist, key, idx in sorted(pairs):
        if key in used_keys or idx in used_idx:
            continue
        poles[key]['label'] = labels[idx]
        used_keys.add(key); used_idx.add(idx)
    assert len(used_keys) == len(poles), f'unmatched pole labels in {path}'
    print('labels', entry['id'], {k: poles[k]['label'] for k in sorted(poles)}, file=sys.stderr)

def rnd(r): return [round(float(x), 2) for x in r]

# Tight crop of the drawn arrangement diagram on page 1 (top-origin points):
# the measured diagram content plus an 8pt margin, clamped inside the box border.
DIAGRAM = {
    'LM2SAT': (228.2, 418.0, 325.0, 667.7),
    'PM3SAT': (232.0, 421.8, 317.5, 659.0),
    'PM6SAT': (83.5, 498.9, 319.1, 662.1),
    'PM9SAT': (46.0, 549.0, 328.6, 658.4),
}

out, unmapped = [], []
for model, doc in FORMS:
    r = PdfReader(SRC.format(model))
    entry = {'id': model, 'docNo': doc, 'pageCount': len(r.pages),
             'pageSize': [round(float(r.pages[0].mediabox.width), 2),
                          round(float(r.pages[0].mediabox.height), 2)],
             'fields': {}, 'satellites': {}, 'poles': {}}
    for pi, page in enumerate(r.pages):
        for a in page.get('/Annots', []) or []:
            a = a.get_object()
            if a.get('/Subtype') != '/Widget': continue
            name = str(a.get('/T') or '')
            if name == 'FormID': continue
            ft = str(a.get('/FT') or '')
            kind = 'choice' if ft == '/Ch' else 'text'
            value = a.get('/V')
            value = '' if value is None else str(value).strip()
            opts = options_of(a.get('/Opt')) if kind == 'choice' else None
            k = key_for(name)
            if k is None:
                unmapped.append((model, name)); continue
            item = {'page': pi + 1, 'rect': rnd(a['/Rect']), 'kind': kind, 'value': value}
            if opts is not None: item['options'] = opts
            if k[0] == 'field':
                entry['fields'][k[1]] = item
            elif k[0] == 'sat':
                entry['satellites'].setdefault(k[1], {})[k[2]] = item
            elif k[0] == 'pole':
                entry['poles'][k[1]] = item
    A = entry['satellites']['A']
    entry['defaults'] = {
        'manufacturer': entry['fields']['manufacturer']['value'],
        'owner': entry['fields']['owner']['value'],
        'modelName': entry['fields']['modelName']['value'],
        'satType': A['type']['value'],
        'volt': A['volt']['value'],
    }
    entry['options'] = {
        'satType': A['type']['options'],
        'volt': A['volt']['options'],
        'power': entry['fields']['powerSupply']['options'] if 'powerSupply' in entry['fields'] else None,
    }
    assign_labels(entry, SRC.format(model))
    x0, x1, top, bottom = DIAGRAM[model]
    entry['diagramBox'] = {'x0': x0, 'x1': x1, 'top': top, 'bottom': bottom}
    out.append(entry)
    print(model, json.dumps(entry['defaults']), json.dumps(entry['options']), file=sys.stderr)

print('unmapped:', unmapped, file=sys.stderr)

head = '''/**
 * LineFaultIndicatorForms.js — data and logic for the four As-built Line Fault
 * Indicator Records (LM2SAT, PM3SAT, PM6SAT, PM9SAT).
 *
 * GENERATED by tools/extract-lfi-forms.py from the blank PDFs. Re-run that
 * script if a form changes. Do not hand-edit the FORMS_DATA block.
 *
 *  - rect: [left, bottom, right, top] in PDF points (bottom-origin)
 *  - defaults: values prefilled on the blank form. The wizard shows them and
 *    the tech can change them, so they are starting points only.
 *  - options: the dropdown choices on the blank form.
 *
 * No imports: this file is unit-tested in plain Node.
 */

const FORMS_DATA = '''
tail = r'''

// Constants that are not in the PDFs: which forms are pole-master, and the
// satellite count the layout must match.
const FORM_META = {
  LM2SAT: { isPoleMaster: false, satelliteCount: 3, title: 'LM2SAT – Line Master with 2 Satellites' },
  PM3SAT: { isPoleMaster: true,  satelliteCount: 3, title: 'PM3SAT – Pole Master with 3 Satellites' },
  PM6SAT: { isPoleMaster: true,  satelliteCount: 6, title: 'PM6SAT – Pole Master with 6 Satellites' },
  PM9SAT: { isPoleMaster: true,  satelliteCount: 9, title: 'PM9SAT – Pole Master with 9 Satellites' },
}

// Printed on the form as a hint, not as a dropdown, so the wizard offers
// them as quick picks while still accepting any text.
export const BATTERY_SUGGESTIONS = ['Rechargeable', 'Non-Rechargeable']

// Wizard layout choices. Only the single trunk asks the master question.
export const LAYOUTS = [
  { id: 'trunk3', label: 'Single trunk (3 conductors)', satelliteCount: 3 },
  { id: 'trunkSpur6', label: 'Trunk with a spur (6 conductors)', satelliteCount: 6 },
  { id: 'junction9', label: 'Multi-way junction (9 conductors)', satelliteCount: 9 },
]
export const MASTER_TYPES = [
  { id: 'line', label: 'Line master', formId: 'LM2SAT' },
  { id: 'pole', label: 'Pole master', formId: 'PM3SAT' },
]

/** Layout (plus master type for a single trunk) → form id, or null if not yet known. */
export function selectForm({ layout, masterType } = {}) {
  if (layout === 'trunkSpur6') return 'PM6SAT'
  if (layout === 'junction9') return 'PM9SAT'
  if (layout === 'trunk3') {
    if (masterType === 'line') return 'LM2SAT'
    if (masterType === 'pole') return 'PM3SAT'
  }
  return null
}

export function needsMasterQuestion(layout) {
  return layout === 'trunk3'
}

export function getFormSpec(formId) {
  const raw = FORMS_DATA.find(f => f.id === formId)
  if (!raw) return null
  const meta = FORM_META[formId]
  return {
    ...raw,
    ...meta,
    fileName: `${raw.docNo}.pdf`,
    letters: Object.keys(raw.satellites).sort(),
    poleKeys: Object.keys(raw.poles).sort(),
  }
}

export const FORM_IDS = FORMS_DATA.map(f => f.id)

/**
 * The wizard's steps, in order, for the current answers. Steps after the
 * layout depend on the chosen form, so they only appear once it is known.
 */
export function buildSteps(d = {}) {
  const steps = [{ id: 'job', label: 'Job Details' }, { id: 'layout', label: 'Layout' }]
  if (needsMasterQuestion(d.layout)) steps.push({ id: 'master', label: 'Master Type' })
  const formId = selectForm(d)
  if (formId) {
    const spec = getFormSpec(formId)
    steps.push({ id: 'equipment', label: 'Equipment Details' })
    steps.push({ id: 'satellites', label: 'Satellite Placement' })
    if (spec.isPoleMaster) steps.push({ id: 'pole', label: 'Pole Master' })
    steps.push({ id: 'poles', label: 'Pole Numbers' })
  }
  steps.push({ id: 'comments', label: 'Comments' })
  steps.push({ id: 'photos', label: 'Photos' })
  steps.push({ id: 'preview', label: 'Preview & Print' })
  return steps
}

/** Can the tech move past this step yet? Only the answer-driven steps can block. */
export function canAdvance(stepId, d = {}) {
  if (stepId === 'layout') return !!d.layout
  if (stepId === 'master') return !!d.masterType
  return true
}
'''
body = json.dumps(out, indent=1)
open(sys.argv[2] if len(sys.argv) > 2 else 'LineFaultIndicatorForms.js', 'w').write(head + body + ';\n' + tail)
print('written', len(body))
