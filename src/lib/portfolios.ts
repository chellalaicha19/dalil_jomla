import { supabase } from './supabase'
import type {
  Category,
  ContactCounts,
  PortfolioInput,
  PortfolioWithMeta,
  PortfolioWithPrices,
} from '../types/portfolio'

export async function listPortfolios(): Promise<PortfolioWithMeta[]> {
  const { data, error } = await supabase
    .from('portfolios')
    .select('*, portfolio_prices(*), contacts(count)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as PortfolioWithMeta[]
}

export async function getPortfolio(id: string): Promise<PortfolioWithPrices> {
  const { data, error } = await supabase
    .from('portfolios')
    .select('*, portfolio_prices(*)')
    .eq('id', id)
    .single()
  if (error) throw error
  return data as PortfolioWithPrices
}

export async function setPortfolioActive(id: string, isActive: boolean) {
  const { error } = await supabase
    .from('portfolios')
    .update({ is_active: isActive })
    .eq('id', id)
  if (error) throw error
}

/**
 * Creates or updates a portfolio and its prices.
 * prices: months -> price in DA, or null when that duration is not offered.
 * Returns the portfolio id.
 */
export async function savePortfolio(
  id: string | null,
  input: PortfolioInput,
  prices: Record<number, number | null>,
): Promise<string> {
  let portfolioId = id

  if (portfolioId) {
    const { error } = await supabase
      .from('portfolios')
      .update(input)
      .eq('id', portfolioId)
    if (error) throw error
  } else {
    const { data, error } = await supabase
      .from('portfolios')
      .insert(input)
      .select('id')
      .single()
    if (error) throw error
    portfolioId = data.id as string
  }

  const toUpsert: { portfolio_id: string; months: number; price_da: number }[] = []
  const toDelete: number[] = []

  for (const [monthsStr, price] of Object.entries(prices)) {
    const months = Number(monthsStr)
    if (price === null) toDelete.push(months)
    else toUpsert.push({ portfolio_id: portfolioId, months, price_da: price })
  }

  if (toUpsert.length > 0) {
    const { error } = await supabase
      .from('portfolio_prices')
      .upsert(toUpsert, { onConflict: 'portfolio_id,months' })
    if (error) throw error
  }

  if (toDelete.length > 0) {
    const { error } = await supabase
      .from('portfolio_prices')
      .delete()
      .eq('portfolio_id', portfolioId)
      .in('months', toDelete)
    if (error) throw error
  }

  return portfolioId
}

/** Active subscriptions per portfolio: { portfolio_id: count } */
export async function getActiveSubscriberCounts(): Promise<Record<string, number>> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('portfolio_id')
    .gt('expires_at', new Date().toISOString())
  if (error) throw error

  const counts: Record<string, number> = {}
  for (const row of data ?? []) {
    const pid = (row as { portfolio_id: string }).portfolio_id
    counts[pid] = (counts[pid] ?? 0) + 1
  }
  return counts
}

export async function getPortfolioContactCount(id: string): Promise<number> {
  const { count, error } = await supabase
    .from('contacts')
    .select('*', { count: 'exact', head: true })
    .eq('portfolio_id', id)
  if (error) throw error
  return count ?? 0
}

import type {CatalogPortfolio} from '../types/portfolio'

/**
 * Wholesaler catalog: active portfolios with their prices, plus the number of
 * COMPLETE contacts (counts come from the secure DB function, never from contacts).
 */
export async function listCatalog(): Promise<CatalogPortfolio[]> {
  const [portfolios, counts] = await Promise.all([
    supabase
      .from('portfolios')
      .select('*, portfolio_prices(*)')
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
    supabase.rpc('portfolio_contact_counts'),
  ])
  if (portfolios.error) throw portfolios.error
  if (counts.error) throw counts.error

  const byId = new Map<string, number>()
  for (const row of (counts.data ?? []) as {
    portfolio_id: string
    contact_count: number | string
  }[]) {
    byId.set(row.portfolio_id, Number(row.contact_count))
  }

  return ((portfolios.data ?? []) as PortfolioWithPrices[]).map((p) => ({
    ...p,
    contact_count: byId.get(p.id) ?? 0,
  }))
}

export interface WilayaCount {
  wilaya: string
  contact_count: number
}

export interface MaskedExample {
  shop_name_masked: string
  wilaya: string
  commune: string | null
  phone_masked: string
}

export interface CatalogDetail {
  portfolio: PortfolioWithPrices
  total: number
  wilayas: WilayaCount[]
  examples: MaskedExample[]
}


/**
 * Wholesaler preview of one portfolio: prices (RLS: active only), count per
 * wilaya and 2 masked examples (both from secure DB functions, complete contacts only).
 */
export async function getCatalogDetail(id: string): Promise<CatalogDetail> {
  const [portfolio, wilayaRes, exampleRes] = await Promise.all([
    getPortfolio(id),
    supabase.rpc('portfolio_wilaya_counts', { p_portfolio_id: id }),
    supabase.rpc('portfolio_masked_examples', { p_portfolio_id: id }),
  ])
  if (wilayaRes.error) throw wilayaRes.error
  if (exampleRes.error) throw exampleRes.error

  const wilayas = ((wilayaRes.data ?? []) as {
    wilaya: string
    contact_count: number | string
  }[]).map(
    (r): WilayaCount => ({ wilaya: r.wilaya, contact_count: Number(r.contact_count) }),
  )

  return {
    portfolio,
    total: wilayas.reduce((sum, w) => sum + w.contact_count, 0),
    wilayas,
    examples: (exampleRes.data ?? []) as MaskedExample[],
  }
}
/** Complete-contact count per portfolio, from the secure DB function. */
export async function getContactCounts(): Promise<Record<string, number>> {
  const { data, error } = await supabase.rpc('portfolio_contact_counts')
  if (error) throw error
  const out: Record<string, number> = {}
  for (const row of (data ?? []) as {
    portfolio_id: string
    contact_count: number | string
  }[]) {
    out[row.portfolio_id] = Number(row.contact_count)
  }
  return out
}
export async function listCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, icon')
    .order('name')
  if (error) throw error
  return (data ?? []) as Category[]
}

export async function createCategory(name: string): Promise<Category> {
  const { data, error } = await supabase
    .from('categories')
    .insert({ name: name.trim() })
    .select('id, name, icon')
    .single()
  if (error) throw error
  return data as Category
}

/** Admin only: complete / incomplete contacts per portfolio (secure DB function, RLS applies). */
export async function getAdminContactCounts(): Promise<Record<string, ContactCounts>> {
  const { data, error } = await supabase.rpc('admin_portfolio_contact_counts')
  if (error) throw error
  const out: Record<string, ContactCounts> = {}
  for (const row of (data ?? []) as {
    portfolio_id: string
    complete_count: number | string
    incomplete_count: number | string
  }[]) {
    out[row.portfolio_id] = {
      complete: Number(row.complete_count),
      incomplete: Number(row.incomplete_count),
    }
  }
  return out
}