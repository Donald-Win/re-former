/**
 * PhotoAttachStep — shared wizard step for attaching photos to a PDF.
 *
 * Props:
 *   photos   – array of { dataUrl: string, name: string, normalized: boolean }
 *   onChange – setter: (updaterFn) => void
 *   accent   – hex colour for branding
 *
 * Each photo is resized and re-encoded as a JPEG (max 1600px, 80%) before it
 * enters wizard state, so drafts and autosaves stay small. `normalized: true`
 * tells appendPhotosToPdf.js the photo is already correctly oriented and
 * sized, so it can skip its own processing pass. A photo whose compression
 * fails keeps its original data with `normalized: false`.
 *
 * Photos are read one at a time, in selection order. Decoding several
 * full-size camera images at once can exhaust memory on an iPad.
 *
 * Release: 2.43.0 — move and remove controls sit in a 48px toolbar under each
 * photo instead of overlaid on the image. Logic unchanged.
 */
import React, { useRef, useState } from 'react'
import { Camera, X, ImageIcon, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { color, radius, type, touch, elevation } from './theme'

const MAX_ATTACH_PX       = 1600  // longest edge cap — matches appendPhotosToPdf.js
const ATTACH_JPEG_QUALITY = 0.8

/** Resize `img` to fit within MAX_ATTACH_PX and re-encode as a JPEG data URL. */
function compressImage(img) {
  const { naturalWidth: w, naturalHeight: h } = img
  let drawW = w
  let drawH = h
  if (w > MAX_ATTACH_PX || h > MAX_ATTACH_PX) {
    const scale = MAX_ATTACH_PX / Math.max(w, h)
    drawW = Math.round(w * scale)
    drawH = Math.round(h * scale)
  }
  const canvas = document.createElement('canvas')
  canvas.width  = drawW
  canvas.height = drawH
  canvas.getContext('2d').drawImage(img, 0, 0, drawW, drawH)
  return canvas.toDataURL('image/jpeg', ATTACH_JPEG_QUALITY)
}

function readFileAsPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = ev => {
      const rawDataUrl = ev.target.result
      const img = new Image()
      img.onload = () => {
        try {
          resolve({ dataUrl: compressImage(img), name: file.name, normalized: true })
        } catch (err) {
          // Compression failed: keep the original. It is not normalised, so
          // appendPhotosToPdf.js must run its full processing on it.
          console.warn(`PhotoAttachStep: compression failed for ${file.name}, using original`, err)
          resolve({ dataUrl: rawDataUrl, name: file.name, normalized: false })
        }
      }
      img.onerror = () => reject(new Error(`Failed to decode ${file.name}`))
      img.src = rawDataUrl
    }
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`))
    reader.readAsDataURL(file)
  })
}

export function PhotoAttachStep({ photos = [], onChange, accent = '#4f46e5' }) {
  const inputRef = useRef(null)
  // How many photos from the most recent selection could not be read.
  const [failedCount, setFailedCount] = useState(0)

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    // Clear the input so the same file can be picked again later.
    e.target.value = ''

    const batch = []
    let failed = 0
    for (const file of files) {
      try {
        batch.push(await readFileAsPhoto(file))
      } catch (err) {
        failed += 1
        console.warn('PhotoAttachStep: could not read photo', err)
      }
    }
    if (batch.length > 0) onChange(prev => [...prev, ...batch])
    setFailedCount(failed)
  }

  const removePhoto = (idx) => {
    onChange(prev => prev.filter((_, i) => i !== idx))
  }

  // Photos are appended to the PDF in this order (one per page).
  const movePhoto = (idx, dir) => {
    onChange(prev => {
      const target = idx + dir
      if (target < 0 || target >= prev.length) return prev
      const next = [...prev]
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return next
    })
  }

  const toolBtn = (disabled) => ({
    width: touch.min, height: touch.min, minWidth: touch.min,
    border: `2px solid ${disabled ? color.outlineVariant : accent}`,
    borderRadius: radius.md, background: color.surface,
    color: disabled ? color.outline : accent,
    cursor: disabled ? 'default' : 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0,
  })

  return (
    <div>
      <p style={{ margin: '0 0 14px', fontSize: type.body, color: color.onSurfaceVariant, lineHeight: 1.5 }}>
        Select photos to attach at the end of the PDF.
        Each photo appears on its own full page — landscape photos are automatically placed on a landscape page.
      </p>

      {failedCount > 0 && (
        <div role="alert" style={{
          background: color.errorContainer, border: `1.5px solid ${color.errorBorder}`, borderRadius: radius.md,
          padding: '10px 14px', marginBottom: 12,
          fontSize: type.body, color: color.error, fontWeight: 600, lineHeight: 1.4,
        }}>
          {failedCount} photo{failedCount !== 1 ? 's' : ''} could not be read and {failedCount !== 1 ? 'were' : 'was'} not added.
          Try again, or pick a JPEG or PNG photo.
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFiles}
        style={{ display: 'none' }}
      />

      <button
        onClick={() => inputRef.current?.click()}
        style={{
          width: '100%', minHeight: touch.min + 8,
          borderRadius: radius.md,
          border: `2px dashed ${accent}`,
          background: accent + '18',
          color: accent,
          fontFamily: 'inherit',
          fontSize: type.body,
          fontWeight: 700,
          cursor: 'pointer',
          marginBottom: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        <Camera size={20} />
        {photos.length === 0 ? 'Add Photos' : 'Add More Photos'}
      </button>

      {photos.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: color.outline }}>
          <ImageIcon size={44} style={{ margin: '0 auto 10px', display: 'block', opacity: 0.5 }} />
          <div style={{ fontSize: type.body, color: color.onSurfaceMuted }}>No photos attached — tap above to add photos from your camera roll or take a new photo.</div>
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {photos.map((photo, idx) => (
              <div
                key={idx}
                style={{
                  borderRadius: radius.md,
                  overflow: 'hidden',
                  background: color.surfaceVariant,
                  boxShadow: elevation.level1,
                  border: `1px solid ${color.outlineVariant}`,
                }}
              >
                <div style={{ position: 'relative' }}>
                  <img
                    src={photo.dataUrl}
                    alt={photo.name || `Photo ${idx + 1}`}
                    style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', display: 'block' }}
                  />
                  <span style={{
                    position: 'absolute', top: 6, left: 6,
                    background: accent, color: color.onPrimary, borderRadius: radius.pill,
                    fontSize: type.caption, fontWeight: 700, padding: '3px 9px',
                  }}>{idx + 1}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: 6, background: color.surface }}>
                  <button onClick={() => movePhoto(idx, -1)} disabled={idx === 0}
                    aria-label="Move earlier" style={toolBtn(idx === 0)}>
                    <ChevronLeft size={22} />
                  </button>
                  <button onClick={() => removePhoto(idx)}
                    aria-label="Remove photo" style={{ ...toolBtn(false), borderColor: color.error, color: color.error }}>
                    <Trash2 size={18} />
                  </button>
                  <button onClick={() => movePhoto(idx, 1)} disabled={idx === photos.length - 1}
                    aria-label="Move later" style={toolBtn(idx === photos.length - 1)}>
                    <ChevronRight size={22} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div style={{
            marginTop: 14, padding: '12px 14px',
            background: accent + '12', border: `1px solid ${accent}40`, borderRadius: radius.md,
            fontSize: type.body, color: accent, fontWeight: 600, textAlign: 'center',
          }}>
            {photos.length} photo{photos.length !== 1 ? 's' : ''} will be appended to the PDF, in the order shown
          </div>
        </>
      )}
    </div>
  )
}
