import { supabase } from './supabase'
import type { AdminOrder, OrderStatus } from '../types/order'

/** Orders with portfolio name and wholesaler info. Pending ones come oldest first. */
export async function listOrdersForAdmin(status: OrderStatus | 'all'): Promise<AdminOrder[]> {
  const base = supabase
    .from('orders')
    .select('*, portfolios(name), profiles(full_name, phone, wilaya)')
    .order('created_at', { ascending: status === 'pending' })
    .limit(200)

  const { data, error } = status === 'all' ? await base : await base.eq('status', status)
  if (error) throw error
  return (data ?? []) as AdminOrder[]
}

/** Short-lived link to a private receipt (admin only, enforced by the storage policy). */
export async function getReceiptUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 300)
  if (error || !data) throw error ?? new Error('no signed url')
  return data.signedUrl
}

export async function approveOrder(orderId: string): Promise<void> {
  const { error } = await supabase.rpc('approve_order', { p_order_id: orderId })
  if (error) throw error
}

export async function rejectOrder(orderId: string, reason: string): Promise<void> {
  const { error } = await supabase.rpc('reject_order', {
    p_order_id: orderId,
    p_reason: reason,
  })
  if (error) throw error
}