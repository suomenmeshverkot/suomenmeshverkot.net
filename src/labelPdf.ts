// Minimal PDF writer for node labels: one page at the label's exact size, the QR code as filled
// rectangles and text in the PDF base-14 fonts (Helvetica, Courier), which every viewer and
// printer has built in, so nothing is embedded and no PDF library is needed.

/** Label geometry in millimetres, origin top-left (as in the SVG). */
export interface LabelDrawing {
  widthMm: number
  heightMm: number
  qr: { x: number; y: number; moduleMm: number; modules: boolean[][] }
  texts: {
    text: string
    x: number
    /** Baseline. */
    y: number
    size: number
    bold: boolean
    mono: boolean
    /** Extra space between characters. */
    spacing: number
  }[]
}

const PT_PER_MM = 72 / 25.4
const FONTS = ['Helvetica', 'Helvetica-Bold', 'Courier', 'Courier-Bold'] as const

// Characters outside Latin-1 that WinAnsiEncoding still has (0x80–0x9F).
const WIN_ANSI_EXTRA: Record<string, number> = {
  '€': 0x80,
  '‚': 0x82,
  '„': 0x84,
  '…': 0x85,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
  '™': 0x99,
  Š: 0x8a,
  š: 0x9a,
  Ž: 0x8e,
  ž: 0x9e,
}

/** PDF string literal in WinAnsiEncoding; unsupported characters become "?". */
function pdfString(text: string): string {
  let out = ''
  for (const ch of text) {
    const code = ch.codePointAt(0)!
    let byte: number
    if ((code >= 0x20 && code < 0x7f) || (code >= 0xa0 && code <= 0xff)) byte = code
    else byte = WIN_ANSI_EXTRA[ch] ?? 0x3f
    const c = String.fromCharCode(byte)
    out += c === '(' || c === ')' || c === '\\' ? `\\${c}` : c
  }
  return `(${out})`
}

const n = (v: number) => (Math.round(v * 1000) / 1000).toString()

export function labelPdf(d: LabelDrawing, title: string): Uint8Array<ArrayBuffer> {
  const W = d.widthMm * PT_PER_MM
  const H = d.heightMm * PT_PER_MM
  // Millimetres from the top-left to PDF points from the bottom-left.
  const px = (mm: number) => n(mm * PT_PER_MM)
  const py = (mm: number) => n(H - mm * PT_PER_MM)

  const ops: string[] = ['1 g', `0 0 ${n(W)} ${n(H)} re f`, '0 g']

  // QR: one rectangle per horizontal run of dark modules.
  const { x: qx, y: qy, moduleMm: m, modules } = d.qr
  modules.forEach((row, r) => {
    let c = 0
    while (c < row.length) {
      if (!row[c]) {
        c++
        continue
      }
      const start = c
      while (c < row.length && row[c]) c++
      const x = qx + start * m
      const yBottom = qy + (r + 1) * m
      ops.push(`${px(x)} ${py(yBottom)} ${px((c - start) * m)} ${px(m)} re`)
    }
  })
  ops.push('f')

  for (const t of d.texts) {
    if (!t.text) continue
    const font = FONTS.indexOf(`${t.mono ? 'Courier' : 'Helvetica'}${t.bold ? '-Bold' : ''}`)
    ops.push(
      `BT /F${font + 1} ${px(t.size)} Tf ${px(t.spacing)} Tc ${px(t.x)} ${py(t.y)} Td ${pdfString(t.text)} Tj ET`,
    )
  }
  const content = ops.join('\n')

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W)} ${n(H)}] /Contents 4 0 R /Resources << /Font << ${FONTS.map((_, i) => `/F${i + 1} ${i + 5} 0 R`).join(' ')} >> >> >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    ...FONTS.map(
      (f) => `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`,
    ),
    `<< /Title ${pdfString(title)} /Producer (suomenmeshverkot.net) >>`,
  ]

  // Every character above is a single byte, so string length equals byte offset.
  let pdf = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'
  const offsets: number[] = []
  objects.forEach((body, i) => {
    offsets.push(pdf.length)
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  pdf += offsets.map((o) => `${o.toString().padStart(10, '0')} 00000 n \n`).join('')
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${xref}\n%%EOF\n`

  const bytes = new Uint8Array(pdf.length)
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i)
  return bytes
}
