import { safeHref } from '../domain/resume/links'
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
GlobalWorkerOptions.workerSrc = workerUrl
export const reasons = {
  size_limit: 'PDF больше 10 МиБ',
  page_limit: 'Больше 10 страниц',
  text_limit: 'Больше 100 000 символов',
  invalid: 'Не удалось прочитать PDF',
  encrypted: 'PDF защищён паролем',
  no_text: 'Текст не найден. Возможно, это скан',
  other: 'Ошибка чтения',
}
export async function readPdf(file: File, signal: AbortSignal) {
  if (file.size > 10 * 1024 * 1024) throw Error('size_limit')
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (!new TextDecoder().decode(bytes.slice(0, 1024)).includes('%PDF-')) throw Error('invalid')
  signal.throwIfAborted()
  const task = getDocument({ data: bytes, isEvalSupported: false, verbosity: 0 })
  const cancel = () => void task.destroy()
  signal.addEventListener('abort', cancel, { once: true })
  try {
    const pdf = await task.promise.catch((error) => {
      throw Error(error.name === 'PasswordException' ? 'encrypted' : 'invalid')
    })
    if (pdf.numPages > 10) throw Error('page_limit')
    const pages: string[] = [],
      blank: number[] = []
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number)
      const { items } = await page.getTextContent()
      let text = '',
        right = 0,
        baseline = 0
      for (const span of items) {
        if (!('str' in span)) continue
        const left = span.transform[4],
          top = span.transform[5]
        if (text && !text.endsWith('\n')) {
          if (Math.abs(top - baseline) > Math.max(3, span.height * 0.5) || left < right - 5) text += '\n'
          else if (left - right > 1 && !text.endsWith(' ')) text += ' '
        }
        text += span.str + (span.hasEOL ? '\n' : '')
        baseline = top
        right = left + span.width
      }
      if (!text.trim()) blank.push(number)
      pages.push(text.trim())
      page.cleanup()
      if (pages.join('\n\f\n').length > 100000) throw Error('text_limit')
    }
    if (blank.length === pages.length) throw Error('no_text')
    return { value: pages.join('\n\f\n'), blank }
  } finally {
    signal.removeEventListener('abort', cancel)
    await task.destroy()
  }
}

export async function previewPages(blob: Blob, container: HTMLElement, signal: AbortSignal) {
  const bytes = await blob.arrayBuffer()
  signal.throwIfAborted()
  const task = getDocument({ data: bytes, isEvalSupported: false, verbosity: 0 })
  const cancel = () => void task.destroy()
  signal.addEventListener('abort', cancel, { once: true })
  try {
    const pdf = await task.promise
    for (let number = 1; number <= pdf.numPages; number++) {
      signal.throwIfAborted()
      const page = await pdf.getPage(number)
      const viewport = page.getViewport({ scale: 1.4 })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      canvas.setAttribute('aria-label', 'Страница ' + number + ' из ' + pdf.numPages)
      canvas.className = 'block w-full'
      const sheet = document.createElement('div')
      sheet.className = 'relative max-w-3xl mx-auto shadow mb-4'
      sheet.append(canvas)
      await page.render({ canvas, viewport }).promise
      signal.throwIfAborted()
      // Canvas only renders the visual layer. Overlay the generated PDF's link rectangles.
      const annotations = await page.getAnnotations()
      signal.throwIfAborted()
      for (const annotation of annotations) {
        if (annotation.subtype !== 'Link' || typeof annotation.url !== 'string') continue
        const href = safeHref(annotation.url, true)
        if (!href) continue
        const [left, top, right, bottom] = viewport.convertToViewportRectangle(annotation.rect)
        const anchor = document.createElement('a')
        anchor.href = href
        anchor.target = '_blank'
        anchor.rel = 'noopener noreferrer'
        anchor.title = href
        anchor.setAttribute('aria-label', href)
        Object.assign(anchor.style, {
          position: 'absolute',
          left: (Math.min(left, right) * 100) / viewport.width + '%',
          top: (Math.min(top, bottom) * 100) / viewport.height + '%',
          width: (Math.abs(right - left) * 100) / viewport.width + '%',
          height: (Math.abs(bottom - top) * 100) / viewport.height + '%',
        })
        sheet.append(anchor)
      }
      container.append(sheet)
      page.cleanup()
    }
  } finally {
    signal.removeEventListener('abort', cancel)
    await task.destroy()
  }
}
