import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fmtNumber } from '../lib/format'
import { cancelOrder, listMyOrders, orderErrorAr } from '../lib/orders'
import { DURATION_LABELS } from '../types/portfolio'
import type { OrderWithPortfolio } from '../types/order'

export default function MyOrders() {
  const [orders, setOrders] = useState<OrderWithPortfolio[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setError('')
      setOrders(await listMyOrders())
    } catch {
      setError('تعذّر تحميل الطلبات. حاول مرة أخرى.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function cancel(o: OrderWithPortfolio) {
    if (!window.confirm('هل تريد إلغاء هذا الطلب؟')) return
    setBusyId(o.id)
    setError('')
    try {
      await cancelOrder(o.id)
      await load()
    } catch (e) {
      setError(orderErrorAr(e))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <h1 className="text-3xl font-bold leading-snug text-navy">طلباتي</h1>

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {loading && <p className="text-navy/60">جارٍ التحميل…</p>}

      {!loading && orders.length === 0 && !error && (
        <div className="rounded-2xl bg-white p-6 text-center text-sm text-navy/60 shadow-sm">
          لا توجد طلبات.
        </div>
      )}

      {!loading &&
        orders.map((o) => {
          const needsReceipt =
            o.status === 'pending' && o.payment_method === 'ccp' && !o.receipt_path
          const canCancel = o.status === 'pending' && !o.receipt_path
          return (
            <article key={o.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-navy/60">
                    <bdi dir="ltr">{o.reference}</bdi>
                  </p>
                  <h3 className="font-bold text-navy">{o.portfolios?.name ?? 'حقيبة'}</h3>
                  <p className="mt-1 text-sm text-navy/70">
                    {DURATION_LABELS[o.months] ?? `${o.months} أشهر`} ·{' '}
                    <bdi>{fmtNumber(o.amount_da)}</bdi> دج ·{' '}
                    {o.payment_method === 'ccp' ? 'CCP' : 'نقداً'}
                  </p>
                </div>
                {o.status === 'pending' && (
                  <span className="shrink-0 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                    {needsReceipt ? 'بانتظار الإيصال' : 'قيد المراجعة'}
                  </span>
                )}
                {o.status === 'approved' && (
                  <span className="shrink-0 rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
                    مقبول
                  </span>
                )}
                {o.status === 'rejected' && (
                  <span className="shrink-0 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                    مرفوض
                  </span>
                )}
              </div>

              {o.status === 'rejected' && o.rejection_reason && (
                <p className="mt-2 text-sm text-red-700">السبب: {o.rejection_reason}</p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {needsReceipt && (
                  <Link
                    to={`/orders/${o.id}`}
                    className="flex-1 rounded-xl bg-brand px-4 py-3 text-center text-sm font-semibold text-white"
                  >
                    أكمل الدفع
                  </Link>
                )}
                {o.status === 'pending' && !needsReceipt && (
                  <Link
                    to={`/orders/${o.id}`}
                    className="flex-1 rounded-xl bg-soft px-4 py-3 text-center text-sm font-semibold text-navy"
                  >
                    عرض الطلب
                  </Link>
                )}
                {o.status === 'rejected' && (
                  <Link
                    to={`/portfolios/${o.portfolio_id}/order`}
                    className="flex-1 rounded-xl bg-navy px-4 py-3 text-center text-sm font-semibold text-white"
                  >
                    إعادة الطلب
                  </Link>
                )}
                {canCancel && (
                  <button
                    type="button"
                    disabled={busyId === o.id}
                    onClick={() => void cancel(o)}
                    className="rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 disabled:opacity-50"
                  >
                    {busyId === o.id ? 'جارٍ الإلغاء…' : 'إلغاء الطلب'}
                  </button>
                )}
              </div>
            </article>
          )
        })}
    </div>
  )
}