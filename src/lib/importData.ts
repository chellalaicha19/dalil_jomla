// src/lib/importData.ts
import { supabase } from './supabase'
import { buildGeoIndex } from './geoMatch'
import type { Commune, GeoIndex, Wilaya } from './geoMatch'
import type { CleanRow } from './cleanRows'

async function fetchAll<T>(table: string, columns: string): Promise<T[]> {
  const out: T[] = []
  const size = 1000
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order('code')
      .range(from, from + size - 1)
    if (error) throw error
    const chunk = (data ?? []) as unknown as T[]
    out.push(...chunk)
    if (chunk.length < size) break
  }
  return out
}

export async function loadGeoIndex(): Promise<GeoIndex> {
  const [wilayas, communes] = await Promise.all([
    fetchAll<Wilaya>('wilayas', 'code,name_ar,name_fr'),
    fetchAll<Commune>('communes', 'code,wilaya_code,name_ar,name_fr,old_wilaya_code'),
  ])
  return buildGeoIndex(wilayas, communes)
}
// Phones already in this portfolio (to detect duplicates before inserting)
export async function loadExistingPhones(portfolioId: string): Promise<Set<string>> {
  const out = new Set<string>()
  const size = 1000
  for (let from = 0; ; from += size) {
    const { data, error } = await supabase
      .from('contacts')
      .select('phone')
      .eq('portfolio_id', portfolioId)
      .order('id')
      .range(from, from + size - 1)
    if (error) throw error
    const chunk = (data ?? []) as { phone: string }[]
    for (const r of chunk) out.add(r.phone)
    if (chunk.length < size) break
  }
  return out
}

export type InsertSummary = {
  inserted: number
  skipped: number // phones that already existed when we wrote
  failed: { line: number; phone: string; reason: string }[]
}

const BATCH = 200

function toPayload(portfolioId: string, r: CleanRow) {
  return {
    portfolio_id: portfolioId,
    shop_name: r.shop_name,
    owner_name: r.owner_name,
    phone: r.phone,
    phone2: r.phone2,
    wilaya: r.wilaya,
    daira: r.daira,
    commune: r.commune,
    address: r.address,
    notes: r.notes,
    maps_url: r.maps_url,
    latitude: r.latitude,
    longitude: r.longitude,
  }
}

// ON CONFLICT DO NOTHING: returns only the rows that were really inserted
function upsert(payload: ReturnType<typeof toPayload>[]) {
  return supabase
    .from('contacts')
    .upsert(payload, { onConflict: 'portfolio_id,phone', ignoreDuplicates: true })
    .select('phone')
}

export async function insertContacts(
  portfolioId: string,
  rows: CleanRow[],
  onProgress: (done: number, total: number) => void,
): Promise<InsertSummary> {
  const summary: InsertSummary = { inserted: 0, skipped: 0, failed: [] }

  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH)
    const { data, error } = await upsert(batch.map((r) => toPayload(portfolioId, r)))

    if (!error) {
      const n = data?.length ?? 0
      summary.inserted += n
      summary.skipped += batch.length - n
    } else {
      // the batch failed: retry row by row to isolate the bad ones
      for (const r of batch) {
        const one = await upsert([toPayload(portfolioId, r)])
        if (one.error) {
          summary.failed.push({ line: r.line, phone: r.phone, reason: one.error.message })
        } else if ((one.data?.length ?? 0) > 0) {
          summary.inserted += 1
        } else {
          summary.skipped += 1
        }
      }
    }
    onProgress(Math.min(i + BATCH, rows.length), rows.length)
  }
  return summary
}