import { supabase } from './supabase'
import type { MySubscription, OrderWithPortfolio } from '../types/order'
import type { AdminWholesaler, WholesalerProfile } from '../types/wholesaler'

const PAGE = 1000

/** All wholesalers with their subscriptions (admin only, enforced by RLS on profiles). */
export async function listWholesalersForAdmin(): Promise<AdminWholesaler[]> {
  const rows: AdminWholesaler[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, phone, wilaya, created_at, subscriptions(id, expires_at)')
      .eq('role', 'wholesaler')
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    const batch = (data ?? []) as AdminWholesaler[]
    rows.push(...batch)
    if (batch.length < PAGE) break
  }
  return rows
}

/** One wholesaler profile, or null when the id does not match a wholesaler. */
export async function getWholesalerForAdmin(id: string): Promise<WholesalerProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, phone, wilaya, created_at')
    .eq('id', id)
    .eq('role', 'wholesaler')
    .maybeSingle()
  if (error) throw error
  return (data as WholesalerProfile | null) ?? null
}

/** Subscriptions of one wholesaler, latest expiry first. */
export async function listSubscriptionsOfWholesaler(userId: string): Promise<MySubscription[]> {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, portfolios(name)')
    .eq('user_id', userId)
    .order('expires_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as MySubscription[]
}

/** Orders of one wholesaler, newest first. */
export async function listOrdersOfWholesaler(userId: string): Promise<OrderWithPortfolio[]> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, portfolios(name)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return (data ?? []) as OrderWithPortfolio[]
}