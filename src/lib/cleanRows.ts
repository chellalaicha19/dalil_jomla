// src/lib/cleanRows.ts
import { FIELDS } from './importFields'
import type { FieldKey, Mapping } from './importFields'
import { matchGeo, norm } from './geoMatch'
import type { GeoIndex } from './geoMatch'
import { normalizePhone } from './contacts'

export type CleanRow = {
  line: number
  shop_name: string | null
  owner_name: string | null
  phone: string
  phone2: string | null
  wilaya: string | null // ARABIC name
  daira: string | null
  commune: string | null // ARABIC name
  address: string | null
  notes: string | null
  maps_url: string | null
  latitude: number | null
  longitude: number | null
  missing: FieldKey[]
  warnings: string[]
}

export type RejectedRow = {
  line: number
  shop_name: string
  phone: string
  reason: string
}

export type DuplicateRow = {
  line: number
  shop_name: string
  phone: string
  where: 'file' | 'db'
  firstLine: number | null
}

export type ImportReport = {
  total: number
  valid: CleanRow[]
  rejected: RejectedRow[]
  duplicates: DuplicateRow[]
  columnsMissing: FieldKey[] // columns absent from the file
  missingByField: Partial<Record<FieldKey, number>> // empty cells (column exists)
  incomplete: number // valid rows without shop name or wilaya
  withWarnings: number
}

const PHONE_SPLIT = /[\/;,\n،]+/

const toNull = (v: string): string | null => (v.trim() === '' ? null : v.trim())

// Excel often drops the leading 0 of phone numbers (550123456)
function parsePhone(raw: string): string | null {
  const s = raw.trim().replace(/\.0+$/, '')
  const digits = s
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(/[\s.\-()]/g, '')
  if (/^[567]\d{8}$/.test(digits) || /^[2349]\d{7}$/.test(digits)) {
    return normalizePhone('0' + digits)
  }
  return normalizePhone(s)
}

function parseCoord(raw: string, limit: number): number | null {
  if (!raw) return null
  const n = Number(raw.replace(',', '.'))
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : null
}

function resolveGeo(idx: GeoIndex, rawW: string, rawC: string) {
  const g = matchGeo(idx, rawW, rawC)
  const warnings: string[] = []
  const notes: string[] = []
  let wilaya = g.wilaya
  let commune = g.commune

  if (g.warning) warnings.push(g.warning)

  if (!wilaya) {
    // try to find the wilaya from the commune, only if it is unambiguous
    const k = norm(rawC).replace(/\s+/g, '')
    const list = k ? (idx.communesByKey.get(k) ?? []) : []
    const c = list.length === 1 ? list[0] : undefined
    const w = c ? idx.wilayaByCode.get(String(Number(c.wilaya_code))) : undefined
    if (c && w) {
      wilaya = w.name_ar
      commune = c.name_ar
      warnings.push(`الولاية مستنتجة من البلدية «${c.name_ar}»`)
    } else if (rawW.trim()) {
      warnings.push(g.error ?? `ولاية غير معروفة: ${rawW}`)
      notes.push(`الولاية الأصلية: ${rawW.trim()}`)
    }
  }

  if (wilaya && !commune && rawC.trim()) {
    notes.push(`البلدية الأصلية: ${rawC.trim()}`)
  }

  return { wilaya, commune, warnings, notes }
}

export function cleanRows(
  rows: string[][],
  mapping: Mapping,
  idx: GeoIndex,
  existingPhones: Set<string>,
): ImportReport {
  const valid: CleanRow[] = []
  const rejected: RejectedRow[] = []
  const duplicates: DuplicateRow[] = []
  const seen = new Map<string, number>() // phone -> first line in the file

  rows.forEach((r, i) => {
    const line = i + 1
    const cell = (key: FieldKey): string => {
      const c = mapping[key]
      return c >= 0 ? (r[c] ?? '').trim() : ''
    }

    const shop = cell('shop_name')
    const rawPhone = cell('phone')

    // ---- phone (the only required field) ----
    const parsed = rawPhone
      .split(PHONE_SPLIT)
      .map(parsePhone)
      .filter((p): p is string => p !== null)
    const phone = parsed[0]
    if (!phone) {
      rejected.push({
        line,
        shop_name: shop,
        phone: rawPhone,
        reason: rawPhone ? `رقم هاتف غير صالح: ${rawPhone}` : 'الهاتف مفقود',
      })
      return
    }

    // ---- duplicates ----
    const firstLine = seen.get(phone)
    if (firstLine !== undefined) {
      duplicates.push({ line, shop_name: shop, phone, where: 'file', firstLine })
      return
    }
    if (existingPhones.has(phone)) {
      duplicates.push({ line, shop_name: shop, phone, where: 'db', firstLine: null })
      return
    }
    seen.set(phone, line)

    const warnings: string[] = []

    // ---- phone2 ----
    let phone2: string | null = null
    const raw2 = cell('phone2')
    if (raw2) {
      const p2 = raw2
        .split(PHONE_SPLIT)
        .map(parsePhone)
        .find((p): p is string => p !== null)
      if (p2) phone2 = p2
      else warnings.push(`هاتف ثان غير صالح (تم تجاهله): ${raw2}`)
    } else if (parsed[1]) {
      phone2 = parsed[1]
    }
    if (phone2 === phone) phone2 = null

    // ---- geography ----
    const geo = resolveGeo(idx, cell('wilaya'), cell('commune'))
    warnings.push(...geo.warnings)

    // ---- coordinates and link ----
    const rawLat = cell('latitude')
    const rawLng = cell('longitude')
    const latitude = parseCoord(rawLat, 90)
    const longitude = parseCoord(rawLng, 180)
    if (rawLat && latitude === null) warnings.push(`خط العرض غير صالح: ${rawLat}`)
    if (rawLng && longitude === null) warnings.push(`خط الطول غير صالح: ${rawLng}`)

    const rawUrl = cell('maps_url')
    const maps_url = /^https?:\/\//i.test(rawUrl) ? rawUrl : null
    if (rawUrl && !maps_url) warnings.push(`رابط الخريطة غير صالح: ${rawUrl}`)

    const notes = [cell('notes'), ...geo.notes].filter(Boolean).join(' | ') || null

    const row: CleanRow = {
      line,
      shop_name: toNull(shop),
      owner_name: toNull(cell('owner_name')),
      phone,
      phone2,
      wilaya: geo.wilaya,
      daira: toNull(cell('daira')),
      commune: geo.commune,
      address: toNull(cell('address')),
      notes,
      maps_url,
      latitude,
      longitude,
      missing: [],
      warnings,
    }
    row.missing = FIELDS.filter((f) => f.key !== 'phone' && row[f.key] == null).map(
      (f) => f.key,
    )
    valid.push(row)
  })

  const columnsMissing = FIELDS.filter((f) => mapping[f.key] === -1).map((f) => f.key)

  const missingByField: Partial<Record<FieldKey, number>> = {}
  for (const f of FIELDS) {
    if (f.key === 'phone' || mapping[f.key] === -1) continue
    const n = valid.filter((r) => r.missing.includes(f.key)).length
    if (n > 0) missingByField[f.key] = n
  }

  return {
    total: rows.length,
    valid,
    rejected,
    duplicates,
    columnsMissing,
    missingByField,
    incomplete: valid.filter(
      (r) => r.missing.includes('shop_name') || r.missing.includes('wilaya'),
    ).length,
    withWarnings: valid.filter((r) => r.warnings.length > 0).length,
  }
}