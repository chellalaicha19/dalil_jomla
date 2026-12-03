import { compressReceipt } from './compressReceipt'
import { supabase } from './supabase'
import type {
  CreatedOrder,
  MySubscription,
  OrderWithPortfolio,
  PaymentMethod,
  PaymentSettings,
} from '../types/order'

const ERROR_MESSAGES: [string, string][] = [
  ['pending order already exists', 'لديك طلب قيد المراجعة لهذه الحقيبة بالفعل.'],
  ['portfolio or duration not available', 'هذه الحقيبة أو المدة غير متاحة حالياً.'],
  ['transaction number already used', 'رقم العملية مستعمل في طلب آخر.'],
  ['invalid transaction number', 'رقم العملية غير صالح.'],
  ['receipt already submitted', 'تم إرسال الإيصال لهذا الطلب من قبل.'],
  ['receipt file not uploaded', 'تعذّر رفع صورة الإيصال. حاول مرة أخرى.'],
  ['order already processed', 'تمت معالجة هذا الطلب بالفعل.'],
  ['order not found', 'الطلب غير موجود.'],
    ['cannot cancel order with receipt', 'لا يمكن إلغاء طلب أُرسل إيصاله، فهو قيد مراجعة الإدارة.'],
      ['receipt required', 'لا يمكن قبول طلب CCP بدون إيصال ورقم عملية.'],
  ['rejection reason required', 'أدخل سبب الرفض (3 أحرف على الأقل).'],
  ['not allowed', 'ليست لديك صلاحية تنفيذ هذا الإجراء.'],
]

/** Turns a database or storage error into a short Arabic message. */
export function orderErrorAr(e: unknown): string {
  const raw =
    typeof e === 'object' && e !== null && 'message' in e
      ? String((e as { message: unknown }).message)
      : ''
  for (const [key, text] of ERROR_MESSAGES) {
    if (raw.includes(key)) return text
  }
  return 'حدث خطأ غير متوقع. حاول مرة أخرى.'
}

export async function createOrder(
  portfolioId: string,
  months: number,
  method: PaymentMethod,
): Promise<CreatedOrder> {
  const { data, error } = await supabase.rpc('create_order', {
    p_portfolio_id: portfolioId,
    p_months: months,
    p_payment_method: method,
  })
  if (error) throw error
  const row = (data as CreatedOrder[] | null)?.[0]
  if (!row) throw new Error('order not created')
  return row
}

export async function getOrder(id: string): Promise<OrderWithPortfolio> {
  const { data, error } = await supabase
    .from('orders')
    .select('*, portfolios(name)')
    .eq('id', id)
    .single()
  if (error) throw error
  return data as OrderWithPortfolio
}

export async function getPaymentSettings(): Promise<PaymentSettings | null> {
  const { data, error } = await supabase
    .from('payment_settings')
    .select('*')
    .eq('id', true)
    .maybeSingle()
  if (error) throw error
  return (data as PaymentSettings | null) ?? null
}

/**
 * Compresses the image, uploads it to <user id>/<order id>.jpg in the private
 * "receipts" bucket, then records it on the order through submit_receipt.
 */
export async function sendReceipt(
  orderId: string,
  transactionNumber: string,
  file: File,
): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession()
  const uid = sessionData.session?.user.id
  if (!uid) throw new Error('not authenticated')

  const compressed = await compressReceipt(file)
  const path = `${uid}/${orderId}.jpg`

  const { error: uploadError } = await supabase.storage
    .from('receipts')
    .upload(path, compressed, { contentType: 'image/jpeg' })
  // If an earlier attempt already uploaded this file, carry on to submit_receipt.
  if (uploadError && !/already exists/i.test(uploadError.message)) throw uploadError

  const { error } = await supabase.rpc('submit_receipt', {
    p_order_id: orderId,
    p_transaction_number: transactionNumber,
    p_receipt_path: path,
  })
  if (error) throw error
}

async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession()
  const uid = data.session?.user.id
  if (!uid) throw new Error('not authenticated')
  return uid
}

export async function listMyOrders(): Promise<OrderWithPortfolio[]> {
  const uid = await currentUserId()
  const { data, error } = await supabase
    .from('orders')
    .select('*, portfolios(name)')
    .eq('user_id', uid)
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as OrderWithPortfolio[]
}

export async function listMySubscriptions(): Promise<MySubscription[]> {
  const uid = await currentUserId()
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*, portfolios(name)')
    .eq('user_id', uid)
    .order('expires_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as MySubscription[]
}

export async function cancelOrder(orderId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_order', { p_order_id: orderId })
  if (error) throw error
}