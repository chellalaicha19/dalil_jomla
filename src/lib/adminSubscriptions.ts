import { supabase } from './supabase'
import type { AdminSubscription } from '../types/order'

const PAGE = 1000

/** All subscriptions with the wholesaler and portfolio info (admin only, enforced by RLS). */
export async function listSubscriptionsForAdmin(): Promise<AdminSubscription[]> {
  const rows: AdminSubscription[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*, profiles(full_name, phone, wilaya), portfolios(name)')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    const batch = (data ?? []) as AdminSubscription[]
    rows.push(...batch)
    if (batch.length < PAGE) break
  }
  return rows
}