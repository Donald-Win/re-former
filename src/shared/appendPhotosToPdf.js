/**
 * appendPhotosToPdf: appends one A4 page per photo to a pdf-lib document.
 *
 * Photos flagged `normalized: true` (set by PhotoAttachStep at attach time: already
 * resized, JPEG, orientation-corrected) are embedded as they are. Any other photo goes
 * through decode, resize, canvas redraw (which bakes in EXIF orientation) and re-encode.
 * If the fast path fails for one photo, that photo falls back to the full pipeline.
 *
 * Portrait photos go on portrait pages and landscape photos on landscape pages.
 * Works on the main thread (HTMLImageElement) and in workers (createImageBitmap and
 * OffscreenCanvas). Photos are processed one at a time, with a yield between each.
 *
 * @param {PDFDocument} pdfDoc  pdf-lib PDFDocument to mutate in place
 * @param {Array}       photos  array of { dataUrl: string, name?: string, normalized?: boolean }
 */

const MAX_PHOTO_PX = 1600   // longest edge cap — reduces file size significantly (defensive path only)

// JPEG_QUALITY (defensive path only)
// ────────────────────────────────────
// Only used by the defensive path below — the fast path never re-encodes
// anything, so this has no effect on the common case at all. Kept at 0.9.
const JPEG_QUALITY = 0.9

// ── Environment detection ─────────────────────────────────────────────────────
// document is undefined inside Web Workers; OffscreenCanvas is the alternative.
const IN_WORKER      = typeof document === 'undefined'
const HAS_OFFSCREEN  = typeof OffscreenCanvas !== 'undefined'
const USE_OFFSCREEN  = IN_WORKER && HAS_OFFSCREEN

/** Yields to the event loop for one frame before continuing. */
function yieldToMain() {
  return new Promise(resolve => setTimeout(resolve, 0))
}

/** Decode a data-URL's base64 payload into raw bytes. */
function dataUrlToBytes(dataUrl) {
  const b64 = dataUrl.split(',')[1]
  if (!b64) return null
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0))
}

// ── Image loading (defensive path only) ───────────────────────────────────────

/**
 * Load a data-URL into a drawable source and return its natural dimensions.
 *
 * Worker path  → fetch() + createImageBitmap({ imageOrientation: 'from-image' })
 * Main thread  → HTMLImageElement (browser applies EXIF rotation automatically)
 *
 * @returns {Promise<{ natW: number, natH: number, source: HTMLImageElement | ImageBitmap }>}
 */
async function loadImageInfo(dataUrl) {
  if (IN_WORKER && typeof createImageBitmap !== 'undefined') {
    const res  = await fetch(dataUrl)
    const blob = await res.blob()
    // Request EXIF-corrected orientation where the option is supported;
    // fall back to default orientation if the browser ignores the option.
    const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(
      () => createImageBitmap(blob),
    )
    return { natW: bmp.width, natH: bmp.height, source: bmp }
  }

  // Main-thread fallback — HTMLImageElement handles EXIF via browser rendering
  return new Promise((resolve, reject) => {
    const img   = new Image()
    img.onload  = () => resolve({ natW: img.naturalWidth, natH: img.naturalHeight, source: img })
    img.onerror = () => reject(new Error('Image load failed'))
    img.src     = dataUrl
  })
}

// ── Canvas helpers (defensive path only) ──────────────────────────────────────

/**
 * Create a canvas of (w × h). Uses OffscreenCanvas in worker context.
 */
function makeCanvas(w, h) {
  if (USE_OFFSCREEN) return new OffscreenCanvas(w, h)
  const c   = document.createElement('canvas')
  c.width   = w
  c.height  = h
  return c
}

/**
 * Export a canvas to JPEG bytes (Uint8Array).
 * OffscreenCanvas → convertToBlob(); HTMLCanvasElement → toDataURL().
 */
async function canvasToJpegBytes(canvas) {
  if (USE_OFFSCREEN && canvas instanceof OffscreenCanvas) {
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: JPEG_QUALITY })
    return new Uint8Array(await blob.arrayBuffer())
  }
  const b64 = canvas.toDataURL('image/jpeg', JPEG_QUALITY).split(',')[1]
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0))
}

/**
 * Run the full defensive pipeline for a photo that isn't already known to
 * be normalized: decode, resize to fit MAX_PHOTO_PX, draw through a canvas
 * (baking in EXIF orientation), re-encode as JPEG, and embed.
 *
 * @returns {Promise<{ embedded: object, imgW: number, imgH: number } | null>}
 *   null if the photo could not be processed at all (caller should skip it).
 */
async function embedViaDefensivePipeline(pdfDoc, photo) {
  let imageInfo
  try {
    imageInfo = await loadImageInfo(photo.dataUrl)
  } catch {
    console.warn('appendPhotosToPdf: could not load image', photo.name)
    return null
  }

  const { natW, natH, source } = imageInfo
  if (!natW || !natH) return null

  let canvasW = natW
  let canvasH = natH
  if (natW > MAX_PHOTO_PX || natH > MAX_PHOTO_PX) {
    const scale = MAX_PHOTO_PX / Math.max(natW, natH)
    canvasW     = Math.round(natW * scale)
    canvasH     = Math.round(natH * scale)
  }

  let normBytes
  try {
    const canvas = makeCanvas(canvasW, canvasH)
    canvas.getContext('2d').drawImage(source, 0, 0, canvasW, canvasH)
    normBytes    = await canvasToJpegBytes(canvas)
  } catch (err) {
    console.warn('appendPhotosToPdf: canvas normalisation failed', photo.name, err)
    return null
  }

  try {
    const embedded = await pdfDoc.embedJpg(normBytes)
    return { embedded, imgW: canvasW, imgH: canvasH }
  } catch (err) {
    console.warn('appendPhotosToPdf: embedJpg failed', err)
    return null
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// MAIN EXPORT
// ─────────────────────────────────────────────────────────────────────────────

export async function appendPhotosToPdf(pdfDoc, photos) {
  if (!photos || photos.length === 0) return

  for (const photo of photos) {
    // Yield before each image so the thread stays responsive between heavy ops
    await yieldToMain()

    const { dataUrl, normalized } = photo
    if (!dataUrl || !dataUrl.startsWith('data:image')) continue

    let embedded = null
    let imgW, imgH

    // ── Fast path: skip decode/resize/canvas/re-encode entirely ─────────────
    if (normalized) {
      try {
        const bytes = dataUrlToBytes(dataUrl)
        if (bytes) {
          embedded = await pdfDoc.embedJpg(bytes)
          const scaled = embedded.scale(1)
          imgW = scaled.width
          imgH = scaled.height
        }
      } catch (err) {
        console.warn('appendPhotosToPdf: fast-path embed failed, falling back to full processing', photo.name, err)
        embedded = null
      }
    }

    // ── Defensive path — anything not already known-normalized, or where
    //    the fast path above failed for some reason ────────────────────────
    if (!embedded) {
      const result = await embedViaDefensivePipeline(pdfDoc, photo)
      if (!result) continue
      embedded = result.embedded
      imgW = result.imgW
      imgH = result.imgH
    }

    // ── Page sizing + draw — shared by both paths ────────────────────────────
    const isLandscape = imgW > imgH
    const pageW = isLandscape ? 842 : 595
    const pageH = isLandscape ? 595 : 842

    const MARGIN = 20
    const availW = pageW - 2 * MARGIN
    const availH = pageH - 2 * MARGIN
    const scale  = Math.min(availW / imgW, availH / imgH)
    const drawW  = imgW * scale
    const drawH  = imgH * scale
    const x      = MARGIN + (availW - drawW) / 2
    const y      = MARGIN + (availH - drawH) / 2

    const page = pdfDoc.addPage([pageW, pageH])
    page.drawImage(embedded, { x, y, width: drawW, height: drawH })
  }
}

