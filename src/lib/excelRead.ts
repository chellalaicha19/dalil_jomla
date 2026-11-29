import { read, utils } from 'xlsx'

export type RawSheet = {
  headers: string[]
  rows: string[][]
}

function cellToString(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  return String(v).trim()
}

export async function readSheet(file: File): Promise<RawSheet> {
  const buffer = await file.arrayBuffer()
  const workbook = read(buffer, { type: 'array', cellDates: true })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  if (!sheet) throw new Error('الملف فارغ')

  const data = utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: '',
    blankrows: false,
  })
  if (data.length === 0) throw new Error('الملف فارغ')

  const headers = data[0].map((c) => cellToString(c))
  const rows = data
    .slice(1)
    .map((r) => headers.map((_, i) => cellToString(r[i])))
    .filter((r) => r.some((c) => c !== ''))

  return { headers, rows }
}