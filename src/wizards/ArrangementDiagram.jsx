// ArrangementDiagram — the blank form's arrangement diagram at one fixed scale
// for every form, with optional tap targets over each pole label.
import { useEffect, useRef, useState } from 'react'
import { pdfjsLib } from '../shared/pdfjsInit'
import { buildDiagramPdf } from './generators/LineFaultIndicatorDiagram'

// One on-screen scale (CSS px per PDF point) for every form, so the diagrams
// are the same size whatever their width.
export const DIAGRAM_PX_PER_PT = 1.0

const destroyTask = task => {
  try { Promise.resolve(task?.destroy()).catch(() => {}) } catch (_) { /* already gone */ }
}

export default function ArrangementDiagram({ spec, poleValues = [], onPoleTap, accent = '#4f46e5' }) {
  const canvasRef = useRef(null)
  const [status, setStatus] = useState('loading')
  const K = DIAGRAM_PX_PER_PT
  const box = spec.diagramBox
  const cssW = (box.x1 - box.x0) * K
  const cssH = (box.bottom - box.top) * K
  const valuesKey = JSON.stringify(poleValues)

  useEffect(() => {
    let cancelled = false
    let task = null
    ;(async () => {
      try {
        setStatus('loading')
        const bytes = await buildDiagramPdf(spec, poleValues)
        task = pdfjsLib.getDocument({ data: bytes })
        const pdf = await task.promise
        const page = await pdf.getPage(1)
        if (cancelled || !canvasRef.current) return
        const dpr = Math.min(window.devicePixelRatio || 1, 3)
        const vp = page.getViewport({ scale: K * dpr })
        const canvas = canvasRef.current
        canvas.width = Math.round(vp.width)
        canvas.height = Math.round(vp.height)
        await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise
        if (!cancelled) setStatus('ready')
      } catch (err) {
        console.error('Arrangement diagram failed', err)
        if (!cancelled) setStatus('error')
      }
    })()
    return () => { cancelled = true; destroyTask(task) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec.id, valuesKey])

  return (
    <div style={{
      overflowX: 'auto', WebkitOverflowScrolling: 'touch', background: '#f9fafb',
      border: `1.5px solid ${accent}30`, borderRadius: 10, padding: 6, marginBottom: 12,
    }}>
      <div style={{ position: 'relative', width: cssW, height: cssH, margin: '0 auto' }}>
        <canvas ref={canvasRef} style={{ display: 'block', width: cssW, height: cssH, background: '#fff' }} />
        {status === 'loading' && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6b7280', fontSize: 13 }}>
            Loading diagram…
          </div>
        )}
        {status === 'error' && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#b91c1c', fontSize: 13, textAlign: 'center', padding: 12 }}>
            The diagram could not be loaded.
          </div>
        )}
        {onPoleTap && status === 'ready' && spec.poleKeys.map((key, i) => {
          const lab = spec.poles[key].label
          const left = (lab.x0 - 3 - box.x0) * K
          const top = (lab.top - 3 - box.top) * K
          const width = Math.min(Math.max(lab.x1 - lab.x0, 70), box.x1 - lab.x0) * K + 6 * K
          const height = (lab.bottom - lab.top + 6) * K
          const filled = !!String(poleValues[i] ?? '').trim()
          return (
            <button
              key={key}
              type="button"
              aria-label={`Pole ${i + 1}`}
              onClick={() => onPoleTap(i)}
              style={{
                position: 'absolute', left, top, width, height, padding: 0, cursor: 'pointer',
                border: `2px dashed ${filled ? accent : '#9ca3af'}`, borderRadius: 6,
                background: 'rgba(79,70,229,0.06)',
              }}
            />
          )
        })}
      </div>
    </div>
  )
}
