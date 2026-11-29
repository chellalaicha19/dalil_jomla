// src/lib/geoMatch.ts

export type Wilaya = {
  code: number | string
  name_ar: string
  name_fr: string
}

export type Commune = {
  code: number | string
  wilaya_code: number | string
  name_ar: string
  name_fr: string
  old_wilaya_code: number | string | null
}

export type GeoIndex = {
  wilayaByKey: Map<string, Wilaya>
  wilayaByCode: Map<string, Wilaya>
  communesByWilaya: Map<string, Map<string, Commune>>
  communesByKey: Map<string, Commune[]>
  communeCount: number
}

export type GeoResult = {
  wilaya: string | null // ARABIC name to store
  commune: string | null // ARABIC name to store
  error: string | null // the row must be rejected
  warning: string | null // the row is kept, but the admin is told
}

const num = (v: number | string | null | undefined) => String(Number(v))

// Lowercase, no accents, no Arabic diacritics, Arabic-Indic digits to 0-9,
// alef/yaa/taa-marbuta unified, punctuation replaced by a space.
export function norm(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

// Compact key: "M'Sila", "M Sila" and "Msila" all become "msila"
const keyOf = (s: string) => norm(s).replace(/\s+/g, '')

// Extra spellings for wilayas (code as string). Add more here if needed.
const WILAYA_ALIASES: Record<string, string> = {
  algiers: '16',
  eldjazair: '16',
  bba: '34',
}

export function buildGeoIndex(wilayas: Wilaya[], communes: Commune[]): GeoIndex {
  const wilayaByKey = new Map<string, Wilaya>()
  const wilayaByCode = new Map<string, Wilaya>()
  for (const w of wilayas) {
    wilayaByCode.set(num(w.code), w)
    wilayaByKey.set(keyOf(w.name_ar), w)
    wilayaByKey.set(keyOf(w.name_fr ?? ''), w)
  }

  const communesByWilaya = new Map<string, Map<string, Commune>>()
  const communesByKey = new Map<string, Commune[]>()
  for (const c of communes) {
    const wc = num(c.wilaya_code)
    let inW = communesByWilaya.get(wc)
    if (!inW) {
      inW = new Map<string, Commune>()
      communesByWilaya.set(wc, inW)
    }
    for (const k of new Set([keyOf(c.name_ar), keyOf(c.name_fr ?? '')])) {
      if (!k) continue
      inW.set(k, c)
      const list = communesByKey.get(k)
      if (list) list.push(c)
      else communesByKey.set(k, [c])
    }
  }

  return {
    wilayaByKey,
    wilayaByCode,
    communesByWilaya,
    communesByKey,
    communeCount: communes.length,
  }
}

function findWilaya(idx: GeoIndex, raw: string): Wilaya | null {
  // remove "ولاية" / "wilaya de" / "wilaya d'" at the start
  const n = norm(raw).replace(/^(ولايه|wilaya( de| d)?) /, '')
  if (!n) return null
  // "16" or "16 alger": use the code
  const m = n.match(/^(\d{1,2})( |$)/)
  if (m) return idx.wilayaByCode.get(num(m[1])) ?? null
  const k = n.replace(/\s+/g, '')
  return (
    idx.wilayaByKey.get(k) ?? idx.wilayaByCode.get(WILAYA_ALIASES[k] ?? '') ?? null
  )
}

export function matchGeo(
  idx: GeoIndex,
  rawWilaya: string,
  rawCommune: string,
  strictCommune = false,
): GeoResult {
  const w = findWilaya(idx, rawWilaya)
  if (!w) {
    return {
      wilaya: null,
      commune: null,
      error: rawWilaya.trim() ? `ولاية غير معروفة: ${rawWilaya}` : 'الولاية مفقودة',
      warning: null,
    }
  }

  // Commune is optional
  if (!rawCommune.trim()) {
    return { wilaya: w.name_ar, commune: null, error: null, warning: null }
  }

  const wCode = num(w.code)
  const k = keyOf(rawCommune)

  // 1) commune found inside the typed wilaya
  const own = idx.communesByWilaya.get(wCode)?.get(k)
  if (own) {
    return { wilaya: w.name_ar, commune: own.name_ar, error: null, warning: null }
  }

  // 2) the contact was filed under the OLD wilaya of this commune
  const moved = (idx.communesByKey.get(k) ?? []).filter(
    (c) => c.old_wilaya_code != null && num(c.old_wilaya_code) === wCode,
  )
  const only = moved.length === 1 ? moved[0] : undefined
  if (only) {
    const nw = idx.wilayaByCode.get(num(only.wilaya_code))
    if (nw) {
      return {
        wilaya: nw.name_ar,
        commune: only.name_ar,
        error: null,
        warning: `تم نقل الولاية من «${w.name_ar}» إلى «${nw.name_ar}» (التقسيم الجديد)`,
      }
    }
  }

  // 3) not found
  const msg = `بلدية غير معروفة في ولاية ${w.name_ar}: ${rawCommune}`
  return strictCommune
    ? { wilaya: w.name_ar, commune: null, error: msg, warning: null }
    : { wilaya: w.name_ar, commune: null, error: null, warning: msg }
}