import {
  ArrowLeft,
  CalendarDays,
  CircleCheck,
  CircleX,
  Clock,
  Lock,
  Package,
  RefreshCw,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { fmtNumber, timeAgoAr } from '../lib/format'
import { cancelOrder, listMyOrders, orderErrorAr } from '../lib/orders'
import { DURATION_LABELS } from '../types/portfolio'
import type { OrderWithPortfolio } from '../types/order'

type OrderState = 'pending' | 'active' | 'expired' | 'rejected'
type Filter = 'all' | OrderState

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'active', label: 'المفعلة' },
  { key: 'pending', label: 'قيد المراجعة' },
  { key: 'expired', label: 'المنتهية' },
  { key: 'rejected', label: 'مرفوض' },
]

const TONES = {
  amber: 'bg-amber-50 text-amber-700',
  green: 'bg-brand/10 text-brand',
  red: 'bg-red-50 text-red-700',
} as const

function stateOf(o: OrderWithPortfolio): OrderState {
  if (o.status === 'pending') return 'pending'
  if (o.status === 'rejected') return 'rejected'
  if (o.access_ends_at && new Date(o.access_ends_at).getTime() <= Date.now()) return 'expired'
  return 'active'
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('ar-DZ-u-nu-latn', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function daysLeft(iso: string | null): number | null {
  if (!iso) return null
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
}

interface Box {
  label: string
  value: string
  danger?: boolean
}

/** Everything the card needs to display for one order. */
function describe(o: OrderWithPortfolio): {
  tone: keyof typeof TONES
  icon: ReactNode
  title: string
  note: string
  message: string
  boxes: [Box, Box]
} {
  const state = stateOf(o)
  const needsReceipt = o.status === 'pending' && o.payment_method === 'ccp' && !o.receipt_path
  const requested: Box = { label: 'تاريخ الطلب', value: fmtDate(o.created_at) }
  const amount: Box = { label: 'المبلغ', value: `${fmtNumber(o.amount_da)} دج` }

  if (state === 'pending') {
    if (needsReceipt) {
      return {
        tone: 'amber',
        icon: <Clock className="size-4" />,
        title: 'بانتظار الإيصال',
        note: 'أرسل الإيصال لإتمام الطلب',
        message: 'حوّل المبلغ ثم أرسل رقم العملية وصورة الإيصال.',
        boxes: [requested, amount],
      }
    }
    return {
      tone: 'amber',
      icon: <Clock className="size-4" />,
      title: o.payment_method === 'ccp' ? 'قيد المراجعة (CCP)' : 'قيد المراجعة (نقداً)',
      note: 'تتم المراجعة خلال ساعات',
      message:
        o.payment_method === 'ccp'
          ? 'تم استلام الإيصال. سيُفعَّل اشتراكك بعد قبول الدفع.'
          : 'سلّم المبلغ نقداً للإدارة مع ذكر رقم الطلب.',
      boxes: [requested, amount],
    }
  }

  if (state === 'rejected') {
    return {
      tone: 'red',
      icon: <CircleX className="size-4" />,
      title: 'مرفوض',
      note: '',
      message: o.rejection_reason ? `السبب: ${o.rejection_reason}` : '',
      boxes: [requested, amount],
    }
  }

  const bought: Box = { label: 'تاريخ الشراء', value: fmtDate(o.reviewed_at ?? o.created_at) }

  if (state === 'expired') {
    return {
      tone: 'red',
      icon: <Lock className="size-4" />,
      title: 'منتهي الصلاحية',
      note: o.access_ends_at ? `انتهى ${timeAgoAr(o.access_ends_at)}` : '',
      message: 'تم إيقاف الوصول إلى بيانات الاتصال. جدّد الاشتراك لإعادة فتحها.',
      boxes: [bought, { label: 'تاريخ الانتهاء', value: fmtDate(o.access_ends_at), danger: true }],
    }
  }

  const left = daysLeft(o.access_ends_at)
  return {
    tone: 'green',
    icon: <CircleCheck className="size-4" />,
    title: 'مفعل ومفتوح',
    note: left === null ? '' : left <= 1 ? 'ينتهي قريباً' : `ينتهي بعد ${left} يوم`,
    message: 'يمكنك تصفح جهات اتصال هذه الحقيبة وتصفيتها حسب الولاية والبلدية.',
    boxes: [bought, { label: 'تاريخ الانتهاء', value: fmtDate(o.access_ends_at) }],
  }
}

function InfoBox(props: Box) {
  return (
    <div className="rounded-xl bg-surface p-3">
      <p className="flex items-center gap-1.5 text-xs text-navy/60">
        <CalendarDays className="size-3.5" />
        {props.label}
      </p>
      <p className={`mt-1 text-sm font-bold ${props.danger ? 'text-red-700' : 'text-navy'}`}>
        <bdi>{props.value}</bdi>
      </p>
    </div>
  )
}

export default function MyOrders() {
  const [orders, setOrders] = useState<OrderWithPortfolio[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')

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

  const counts: Record<Filter, number> = {
    all: orders.length,
    active: 0,
    pending: 0,
    expired: 0,
    rejected: 0,
  }
  for (const o of orders) counts[stateOf(o)] += 1

  const visible = filter === 'all' ? orders : orders.filter((o) => stateOf(o) === filter)

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold leading-snug text-navy">
            <span className="h-7 w-1.5 rounded-full bg-brand" />
            طلباتي
          </h1>
          <p className="mt-1 text-sm text-navy/70">
            متابعة حالة الحقائب التي طلبتها وصلاحية الوصول إلى جهات الاتصال.
          </p>
        </div>
        {orders.length > 0 && (
          <span className="shrink-0 rounded-full bg-soft px-3 py-1 text-xs font-semibold text-navy">
            <bdi>{fmtNumber(orders.length)}</bdi> طلب مسجل
          </span>
        )}
      </div>

      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {loading && <p className="text-navy/60">جارٍ التحميل…</p>}

      {!loading && (
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold ${
                filter === f.key ? 'bg-navy text-white' : 'bg-soft text-navy'
              }`}
            >
              {f.label} <bdi>({fmtNumber(counts[f.key])})</bdi>
            </button>
          ))}
        </div>
      )}

      {!loading && orders.length === 0 && !error && (
        <div className="space-y-3 rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-navy/60">لا توجد طلبات بعد.</p>
          <Link
            to="/"
            className="inline-block rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white"
          >
            تصفّح الحقائب التجارية
          </Link>
        </div>
      )}

      {!loading && orders.length > 0 && visible.length === 0 && (
        <div className="rounded-2xl bg-white p-6 text-center text-sm text-navy/60 shadow-sm">
          لا توجد طلبات في هذا التصنيف.
        </div>
      )}

      {!loading &&
        visible.map((o) => {
          const state = stateOf(o)
          const d = describe(o)
          const needsReceipt =
            o.status === 'pending' && o.payment_method === 'ccp' && !o.receipt_path
          const canCancel = o.status === 'pending' && !o.receipt_path
          return (
            <article
              key={o.id}
              className={`rounded-2xl bg-white p-5 shadow-sm ${
                state === 'active' ? 'border-t-4 border-brand' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-navy">
                  <Package className="size-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-navy/60">
                    معرف الطلب: <bdi dir="ltr">#{o.reference}</bdi>
                  </p>
                  <h3 className="font-bold leading-snug text-navy">
                    {o.portfolios?.name ?? 'حقيبة'}
                  </h3>
                  <p className="mt-1 text-sm text-navy/70">
                    {DURATION_LABELS[o.months] ?? `${o.months} أشهر`} ·{' '}
                    {o.payment_method === 'ccp' ? 'CCP' : 'نقداً'}
                  </p>
                </div>
              </div>

              <div
                className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm ${TONES[d.tone]}`}
              >
                <span className="flex items-center gap-1.5 font-bold">
                  {d.icon}
                  {d.title}
                </span>
                {d.note && <span className="text-xs font-semibold opacity-80">{d.note}</span>}
              </div>

              {d.message && (
                <p
                  className={`mt-3 text-sm leading-relaxed ${
                    state === 'rejected' ? 'text-red-700' : 'text-navy/70'
                  }`}
                >
                  {d.message}
                </p>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2">
                <InfoBox {...d.boxes[0]} />
                <InfoBox {...d.boxes[1]} />
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {needsReceipt && (
                  <Link
                    to={`/orders/${o.id}`}
                    className="flex-1 rounded-xl bg-brand px-4 py-3 text-center text-sm font-semibold text-white"
                  >
                    أكمل الدفع
                  </Link>
                )}
                {state === 'pending' && !needsReceipt && (
                  <Link
                    to={`/orders/${o.id}`}
                    className="flex-1 rounded-xl bg-soft px-4 py-3 text-center text-sm font-semibold text-navy"
                  >
                    عرض الطلب
                  </Link>
                )}
                {state === 'active' && (
                  <Link
                    to="/my"
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white"
                  >
                    فتح وتصفح الحقيبة
                    <ArrowLeft className="size-4" />
                  </Link>
                )}
                {state === 'expired' && (
                  <Link
                    to={`/portfolios/${o.portfolio_id}/order`}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white"
                  >
                    <RefreshCw className="size-4" />
                    تجديد الاشتراك
                  </Link>
                )}
                {state === 'rejected' && (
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