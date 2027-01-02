import React, { useState, useCallback } from 'react'
import { FileText, Share2, X, ListOrdered, Check } from 'lucide-react'
import { APP_YELLOW, APP_ACCENT } from './constants'
import { useAllowZoom } from './useAllowZoom'
import { color, radius, type, touch, elevation } from './theme'

/**
 * WizardShell — shared outer chrome for all form wizards.
 *
 * Release C: restyled. Props are unchanged, so no wizard needs editing.
 *   - Top app bar with title, form number and a 48px close button.
 *   - Linear progress bar with "Step X of Y" and the step name (replaces the dots).
 *   - "Steps" button opens a sheet to jump back to any step already reached.
 *   - Bottom bar: filled Next, outlined Back, 48px save button.
 *   - Preview overlay restyled to match.
 *
 * Dev-only tools (🧪 fill, 📐 calibration) behave exactly as before and only
 * exist in development builds.
 */
export function WizardShell({
  title, formNumber, headerIcon, headerBadge,
  steps, step, onStepClick, onClose, onBack, onNext,
  onSaveDraft, onFillTestData,
  calibrationPdfUrl, calibrationPageCount,
  accent, bg = color.surfaceVariant, mid = color.surface, border = color.outlineVariant,
  progressColor = APP_YELLOW, getDotColor,
  devPaddingTop = 0,
  isPreview, onShare, onClosePreview, missingFields, previewContent,
  children,
}) {
  const resolvedAccent = accent || APP_ACCENT
  const isLastStep  = step === steps.length - 1
  const isFirstStep = step === 0
  const totalPages  = calibrationPageCount || 1

  // ── Calibration state ────────────────────────────────────────────────────
  const [calibMode,    setCalibMode]    = useState(false)
  const [calibBytes,   setCalibBytes]   = useState(null)
  const [calibPage,    setCalibPage]    = useState(1)
  const [calibLoading, setCalibLoading] = useState(false)
  const [CalibComp,    setCalibComp]    = useState(null)

  // ── Step list sheet ──────────────────────────────────────────────────────
  const [stepsOpen, setStepsOpen] = useState(false)

  // ── Dev-fill mode ────────────────────────────────────────────────────────
  const [fillMode, setFillMode] = useState('normal') // 'normal' | 'all'
  const handleFillToggle = useCallback(() => {
    const next = fillMode === 'normal' ? 'all' : 'normal'
    setFillMode(next)
    onFillTestData?.(next === 'all')
  }, [fillMode, onFillTestData])

  // Pinch-to-zoom while the preview or calibration overlay is open.
  useAllowZoom(isPreview || calibMode)

  const handleCalibToggle = useCallback(async () => {
    if (calibMode) { setCalibMode(false); return }

    let Comp = CalibComp
    if (!Comp) {
      const mod = await import('./CoordOverlay')
      Comp = mod.CoordOverlay
      setCalibComp(() => Comp)
    }

    if (!calibBytes && calibrationPdfUrl) {
      setCalibLoading(true)
      try {
        const res = await fetch(calibrationPdfUrl)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const buf = await res.arrayBuffer()
        setCalibBytes(new Uint8Array(buf))
      } catch (err) {
        console.error('[WizardShell] Calibration PDF load failed:', err)
        setCalibLoading(false)
        return
      }
      setCalibLoading(false)
    }

    setCalibMode(true)
  }, [calibMode, CalibComp, calibBytes, calibrationPdfUrl])

  const calibPrevPage = useCallback(() => setCalibPage(p => Math.max(1, p - 1)), [])
  const calibNextPage = useCallback(() => setCalibPage(p => Math.min(totalPages, p + 1)), [totalPages])

  const progressPct = steps.length > 1 ? (step / (steps.length - 1)) * 100 : 100
  const barFill = import.meta.env.DEV && calibMode ? '#6d28d9' : progressColor

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200,
      display: 'flex', flexDirection: 'column',
      paddingTop: devPaddingTop,
      background: bg,
      fontFamily: "'Segoe UI',system-ui,sans-serif",
      transition: 'background 0.3s',
    }}>

      {/* ── Top app bar ─────────────────────────────────────────────────── */}
      <div style={{
        background: resolvedAccent, color: color.onPrimary,
        padding: '8px 10px 8px 16px',
        display: 'flex', alignItems: 'center', gap: 12,
        flexShrink: 0, minHeight: 64,
        boxShadow: elevation.level2,
        transition: 'background 0.3s',
      }}>
        <div style={{ flexShrink: 0, display: 'flex' }}>
          {headerIcon ?? <FileText size={22} color={color.onPrimary} />}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: type.title, lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {title}
          </div>
          <div style={{ fontSize: type.caption, opacity: 0.85, marginTop: 2 }}>
            {formNumber}
            {import.meta.env.DEV && fillMode === 'all' && (
              <span style={{
                marginLeft: 8, background: '#a78bfa', borderRadius: 4, padding: '1px 6px',
                fontSize: 9, fontWeight: 700, letterSpacing: '0.05em',
              }}>ALL OPTIONS</span>
            )}
            {import.meta.env.DEV && calibMode && (
              <span style={{
                marginLeft: 8, background: 'rgba(255,255,255,0.25)', borderRadius: 4, padding: '1px 6px',
                fontSize: 9, fontWeight: 700, letterSpacing: '0.05em',
              }}>CALIBRATION</span>
            )}
          </div>
        </div>
        {headerBadge && (
          <div style={{
            background: 'rgba(255,255,255,0.2)', borderRadius: radius.pill,
            padding: '4px 12px', fontSize: 11, fontWeight: 800,
            letterSpacing: '0.1em', textTransform: 'uppercase', flexShrink: 0,
          }}>
            {headerBadge}
          </div>
        )}
        <button onClick={onClose} aria-label="Close wizard" title="Close wizard" style={{
          width: touch.min, height: touch.min, minWidth: touch.min,
          border: 'none', background: 'rgba(255,255,255,0.15)',
          borderRadius: radius.md, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <X size={22} color={color.onPrimary} />
        </button>
      </div>

      {/* ── Progress ────────────────────────────────────────────────────── */}
      <div style={{
        background: mid, borderBottom: `1px solid ${border}`,
        padding: '10px 16px 12px', flexShrink: 0, transition: 'background 0.3s',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: type.caption, fontWeight: 700, color: color.onSurfaceVariant, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              {import.meta.env.DEV && calibMode
                ? `Calibration · page ${calibPage} of ${totalPages}`
                : `Step ${step + 1} of ${steps.length}`}
            </div>
            <div style={{
              fontSize: type.body + 1, fontWeight: 700, color: import.meta.env.DEV && calibMode ? '#6d28d9' : resolvedAccent,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {import.meta.env.DEV && calibMode ? formNumber : steps[step]}
            </div>
          </div>
          <button
            onClick={() => setStepsOpen(true)}
            aria-label="Show all steps"
            style={{
              minHeight: touch.min, padding: '0 12px', borderRadius: radius.md,
              border: `2px solid ${resolvedAccent}`, background: color.surface, color: resolvedAccent,
              fontFamily: 'inherit', fontSize: type.caption + 1, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0,
            }}
          >
            <ListOrdered size={18} /> Steps
          </button>
        </div>

        {/* Linear progress */}
        <div style={{ height: 6, background: 'rgba(0,0,0,0.08)', borderRadius: radius.pill, overflow: 'hidden' }}>
          <div style={{
            height: '100%', borderRadius: radius.pill,
            transition: 'width .3s, background .3s',
            background: barFill,
            width: import.meta.env.DEV && calibMode ? `${(calibPage / totalPages) * 100}%` : `${progressPct}%`,
          }} />
        </div>
      </div>

      {/* ── Body ─────────────────────────────────────────────────────────── */}
      {import.meta.env.DEV && calibMode
        ? (
          <div style={{ flex: 1, overflowY: 'auto', background: '#0f172a' }}>
            {calibLoading
              ? (
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  height: 200, color: '#94a3b8', fontSize: 14, fontWeight: 600, gap: 12,
                }}>
                  <div style={{
                    width: 22, height: 22, borderRadius: '50%',
                    border: '3px solid #334155', borderTopColor: '#a78bfa',
                    animation: 'spin 0.7s linear infinite',
                  }} />
                  Loading {formNumber}.pdf…
                </div>
              )
              : CalibComp && calibBytes && (
                <CalibComp pdfBytes={calibBytes} page={calibPage} />
              )
            }
          </div>
        )
        : (
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 110px' }}>
            {!isPreview && (
              <div style={{
                background: color.surface, borderRadius: radius.lg, padding: 18,
                boxShadow: elevation.level1,
                border: `1px solid ${border}`,
              }}>
                {children}
              </div>
            )}
          </div>
        )
      }

      {/* ── Bottom action bar ───────────────────────────────────────────── */}
      <div style={{
        position: 'absolute', bottom: 0, left: 0, right: 0,
        background: mid, borderTop: `1px solid ${border}`,
        padding: '10px 16px calc(10px + env(safe-area-inset-bottom, 0px))',
        display: 'flex', gap: 10, alignItems: 'center',
        boxShadow: elevation.level2,
        transition: 'background 0.3s',
      }}>

        {/* Save draft — icon button, hidden while calibrating or previewing */}
        {onSaveDraft && !isPreview && !calibMode && (
          <button
            onClick={onSaveDraft}
            title="Save draft"
            aria-label="Save draft"
            style={{
              width: touch.min, height: touch.min, minWidth: touch.min,
              borderRadius: radius.md, flexShrink: 0,
              border: `2px solid ${resolvedAccent}`, background: color.surface,
              fontSize: 18, cursor: 'pointer', padding: 0,
            }}
          >
            💾
          </button>
        )}

        {/* 🧪 Fill test data — DEV only */}
        {import.meta.env.DEV && onFillTestData && !isPreview && !calibMode && (
          <button
            onClick={handleFillToggle}
            title={fillMode === 'all'
              ? 'Showing every option at once (DEV only) — tap to switch back to realistic data'
              : 'Filled with realistic test data (DEV only) — tap to show every option at once'}
            style={{
              width: touch.min, height: touch.min, minWidth: touch.min,
              borderRadius: radius.md, flexShrink: 0,
              border: `2px solid ${fillMode === 'all' ? '#6d28d9' : '#d97706'}`,
              background: fillMode === 'all' ? '#f5f3ff' : '#fffbeb',
              fontSize: 16, cursor: 'pointer', padding: 0,
            }}
          >
            {fillMode === 'all' ? '🔬' : '🧪'}
          </button>
        )}

        {/* 📐 Calibration toggle — DEV only */}
        {import.meta.env.DEV && calibrationPdfUrl && !isPreview && (
          <button
            onClick={handleCalibToggle}
            title={calibMode
              ? 'Close calibration overlay (return to form)'
              : 'Open CoordOverlay — click the PDF to read field coordinates (DEV only)'}
            style={{
              width: touch.min, height: touch.min, minWidth: touch.min,
              borderRadius: radius.md, flexShrink: 0,
              border: '2px solid #6d28d9',
              background: calibMode ? '#6d28d9' : '#f5f3ff',
              color: calibMode ? '#fff' : '#6d28d9',
              fontSize: 16, cursor: 'pointer', padding: 0,
            }}
          >
            📐
          </button>
        )}

        {/* Page navigation — calibration only */}
        {import.meta.env.DEV && calibMode && !isPreview && (
          <>
            <button
              onClick={calibPrevPage}
              disabled={calibPage <= 1}
              style={{
                flex: 1, minHeight: touch.min, borderRadius: radius.md,
                border: '2px solid #6d28d9',
                background: calibPage <= 1 ? '#f5f3ff' : color.surface,
                color: calibPage <= 1 ? '#c4b5fd' : '#6d28d9',
                fontFamily: 'inherit', fontSize: type.body, fontWeight: 600,
                cursor: calibPage <= 1 ? 'default' : 'pointer',
              }}
            >
              ← Pg {calibPage > 1 ? calibPage - 1 : '—'}
            </button>
            <button
              onClick={calibNextPage}
              disabled={calibPage >= totalPages}
              style={{
                flex: 1, minHeight: touch.min, borderRadius: radius.md, border: 'none',
                background: calibPage >= totalPages ? '#ede9fe' : '#6d28d9',
                color: calibPage >= totalPages ? '#c4b5fd' : '#fff',
                fontFamily: 'inherit', fontSize: type.body, fontWeight: 700,
                cursor: calibPage >= totalPages ? 'default' : 'pointer',
              }}
            >
              Pg {calibPage < totalPages ? calibPage + 1 : '—'} →
            </button>
          </>
        )}

        {/* Back / Next */}
        {!calibMode && !isFirstStep && (
          <button onClick={onBack} style={{
            flex: 1, minHeight: touch.min, borderRadius: radius.md,
            border: `2px solid ${resolvedAccent}`, background: color.surface, color: resolvedAccent,
            fontFamily: 'inherit', fontSize: type.body, fontWeight: 700, cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}>← Back</button>
        )}
        {!calibMode && !isLastStep && (
          <button onClick={onNext} style={{
            flex: 2, minHeight: touch.min, borderRadius: radius.md,
            border: 'none', background: resolvedAccent, color: color.onPrimary,
            fontFamily: 'inherit', fontSize: type.body, fontWeight: 700, cursor: 'pointer',
            whiteSpace: 'nowrap', boxShadow: elevation.level1,
            transition: 'background 0.3s',
          }}>
            {step === steps.length - 2 ? 'Preview Form →' : 'Next →'}
          </button>
        )}
      </div>

      {/* ── Step list sheet ─────────────────────────────────────────────── */}
      {stepsOpen && (
        <>
          <div onClick={() => setStepsOpen(false)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 20 }} />
          <div role="dialog" aria-label="Steps" style={{
            position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 21,
            background: color.surface, borderRadius: `${radius.xl}px ${radius.xl}px 0 0`,
            boxShadow: elevation.level3, maxHeight: '75%', display: 'flex', flexDirection: 'column',
            padding: '12px 16px calc(16px + env(safe-area-inset-bottom, 0px))',
          }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
              <div style={{ width: 40, height: 4, borderRadius: 2, background: color.outline }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
              <div style={{ flex: 1, fontSize: type.title, fontWeight: 700, color: color.onSurface }}>Steps</div>
              <button onClick={() => setStepsOpen(false)} aria-label="Close steps" style={{
                width: touch.min, height: touch.min, border: 'none', background: color.surfaceVariant,
                borderRadius: radius.md, cursor: 'pointer',
              }}>
                <X size={20} color={color.onSurfaceVariant} />
              </button>
            </div>
            <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
              {steps.map((label, i) => {
                const reached = i <= step
                const current = i === step
                return (
                  <button
                    key={i}
                    disabled={!reached}
                    onClick={() => { setStepsOpen(false); onStepClick(i) }}
                    style={{
                      minHeight: touch.min, padding: '10px 12px', borderRadius: radius.md,
                      border: `2px solid ${current ? resolvedAccent : 'transparent'}`,
                      background: current ? resolvedAccent + '14' : 'transparent',
                      display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left',
                      fontFamily: 'inherit', cursor: reached ? 'pointer' : 'default',
                      opacity: reached ? 1 : 0.45,
                    }}
                  >
                    <span style={{
                      width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                      background: current ? resolvedAccent : (i < step ? color.primaryContainer : color.surfaceVariant),
                      color: current ? color.onPrimary : color.onSurfaceVariant,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: type.caption, fontWeight: 700,
                    }}>
                      {i < step ? <Check size={16} /> : i + 1}
                    </span>
                    <span style={{ fontSize: type.body, fontWeight: current ? 700 : 400, color: color.onSurface }}>
                      {label}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </>
      )}

      {/* ── PDF preview overlay ───────────────────────────────────────────── */}
      {isPreview && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'rgba(0,0,0,0.9)', zIndex: 10,
          display: 'flex', flexDirection: 'column',
        }}>
          <div style={{
            background: color.surface, boxShadow: elevation.level2,
            padding: '10px 12px 10px 16px',
            display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, minHeight: 64,
          }}>
            <FileText size={22} color={resolvedAccent} style={{ flexShrink: 0 }} />
            <span style={{
              flex: 1, minWidth: 0, fontWeight: 600, fontSize: type.title, color: color.onSurface,
              overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>{title}</span>
            <button onClick={onShare} style={{
              minHeight: touch.min, padding: '0 14px', border: 'none',
              background: resolvedAccent, color: color.onPrimary,
              cursor: 'pointer', borderRadius: radius.md,
              display: 'flex', alignItems: 'center', gap: 6,
              fontFamily: 'inherit', fontSize: type.caption + 1, fontWeight: 700, flexShrink: 0,
            }}>
              <Share2 size={18} color={color.onPrimary} /> Print / Save / Share
            </button>
            <button onClick={onClosePreview} aria-label="Close preview" style={{
              width: touch.min, height: touch.min, border: 'none', background: 'none',
              cursor: 'pointer', borderRadius: radius.md, flexShrink: 0,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <X size={24} color={color.error} />
            </button>
          </div>
          {missingFields && missingFields.length > 0 && (
            <div style={{
              background: color.warningContainer, borderBottom: `2px solid ${color.warningBorder}`,
              padding: '10px 14px', display: 'flex', alignItems: 'flex-start', gap: 8, flexShrink: 0,
            }}>
              <span style={{ fontSize: 16, flexShrink: 0 }}>⚠️</span>
              <div style={{ fontSize: type.caption + 1, color: color.warning, lineHeight: 1.4 }}>
                <strong>Missing fields:</strong> {missingFields.join(', ')}
              </div>
            </div>
          )}
          <div style={{ flex: 1, background: '#111827', overflowY: 'auto', padding: 16 }}>
            {previewContent}
          </div>
        </div>
      )}
    </div>
  )
}
