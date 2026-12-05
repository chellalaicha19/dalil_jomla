import { Check, Copy, MapPin, MessageCircle, Package, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  getWholesalerForAdmin,
  listOrdersOfWholesaler,
  listSubscriptionsOfWholesaler,
} from '../../lib/adminWholesalers'
import { daysLeft, fmtDate, fmtNumber, timeAgoAr, whatsappNumber } from '../../lib/format'
import { DURATION_LABELS } from '../../types/portfolio'
import type { MySubscription, OrderStatus, OrderWithPortfolio } from '../../types/order'
import type { WholesalerProfile } from '../../types/wholesaler'
import BackLink from '../../components/BackLink'

type SubStatus = 'active' | 'expiring' | 'expired'

const EXPIRING_DAYS = 7

const SUB_UI: Record<SubStatus, { label: string; badge: string }> = {
  active: { label: 'نشط وساري', badge: 'bg-brand/10 text-brand' },
  expiring: { label: 'ينتهي قريباً', badge: 'bg-amber-50 text-amber-700' },
  expired: { label: 'منتهي الصلاحية', badge: 'bg-red-50 text-red-700' },
}

const ORDER_UI: Record<OrderStatus, { label: string; badge: string }> = {
  pending: { label: 'قيد المراجعة', badge: 'bg-amber-50 text-amber-700' },
  approved: { label: 'مقبول', badge: 'bg-brand/10 text-brand' },
  rejected: { label: 'مرفوض', badge: 'bg-red-50 text-red-700' },
}

function subStatusOf(iso: string): SubStatus {
  if (new Date(iso).getTime() <= Date.now()) return 'expired'
  return daysLeft(iso) <= EXPIRING_DAYS ? 'expiring' : 'active'
}

function Row(props: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-navy/60">{props.label}</span>
      <bdi dir={props.ltr ? 'ltr' : undefined} className="font-bold text-navy">
        {props.value}
      </bdi>
    </div>
  )
}

export default function AdminWholesalerDetail() {
  const { id } = useParams<{ id: string }>()
  const [profile, setProfile] = useState<WholesalerProfile | null>(null)
  const [subs, setSubs] = useState<MySubscription[]>([])
  const [orders, setOrders] = useState<OrderWithPortfolio[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!id) {
      setNotFound(true)
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setError('')
    setNotFound(false)
    Promise.all([
      getWholesalerForAdmin(id),
      listSubscriptionsOfWholesaler(id),
      listOrdersOfWholesaler(id),
    ])
      .then(([p, s, o]) => {
        if (cancelled) return
        if (!p) {
          setNotFound(true)
          return
        }
        setProfile(p)
        setSubs(s)
        setOrders(o)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل بيانات التاجر. حاول مرة أخرى.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, reloadKey])

  async function copyPhone(phone: string) {
    try {
      await navigator.clipboard.writeText(phone)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard can be blocked by the browser: nothing to do
    }
  }

  const now = Date.now()
  const activeSubs = subs.filter((s) => new Date(s.expires_at).getTime() > now).length
  const totalPaid = orders
    .filter((o) => o.status === 'approved')
    .reduce((sum, o) => sum + o.amount_da, 0)

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <BackLink to="/admin/wholesalers" label="العودة إلى التجار" />

      {loading && <p className="text-navy/60">جارٍ التحميل…</p>}

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="font-bold underline"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {!loading && notFound && (
        <div className="rounded-2xl bg-white p-8 text-center text-navy/60 shadow-sm">
          لم يتم العثور على هذا التاجر.
        </div>
      )}

      {!loading && !error && profile && (
        <>
          <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
            <div>
              <h1 className="text-2xl font-bold leading-snug text-navy">
                {profile.full_name ?? '—'}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-navy/60">
                <span className="flex items-center gap-1">
                  <MapPin className="size-3.5" />
                  {profile.wilaya ?? '—'}
                </span>
                {profile.phone && <bdi dir="ltr">{profile.phone}</bdi>}
              </p>
              <p className="mt-1 text-xs text-navy/60">
                سجّل في <bdi dir="ltr">{fmtDate(profile.created_at)}</bdi> (
                {timeAgoAr(profile.created_at)})
              </p>
            </div>

            {profile.phone && (
              <div className="flex gap-2">
                <a
                  href={`tel:${profile.phone}`}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy py-3 text-sm font-semibold text-white"
                >
                  <Phone className="size-4" />
                  اتصال
                </a>
                <a
                  href={`https://wa.me/${whatsappNumber(profile.phone)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-brand py-3 text-sm font-semibold text-brand"
                >
                  <MessageCircle className="size-4" />
                  واتساب
                </a>
                <button
                  type="button"
                  aria-label="نسخ رقم الهاتف"
                  onClick={() => void copyPhone(profile.phone as string)}
                  className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-navy"
                >
                  {copied ? (
                    <Check className="size-4 text-brand" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                </button>
              </div>
            )}
          </section>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-white p-3 shadow-sm">
              <p className="text-xs font-semibold text-brand">اشتراكات سارية</p>
              <p className="mt-2 text-2xl font-bold text-navy">
                <bdi>{activeSubs}</bdi>
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3 shadow-sm">
              <p className="text-xs font-semibold text-navy/60">الطلبات</p>
              <p className="mt-2 text-2xl font-bold text-navy">
                <bdi>{orders.length}</bdi>
              </p>
            </div>
            <div className="rounded-2xl bg-white p-3 shadow-sm">
              <p className="text-xs font-semibold text-navy/60">إجمالي المدفوع</p>
              <p className="mt-2 text-lg font-bold leading-8 text-navy">
                <bdi>{fmtNumber(totalPaid)}</bdi> دج
              </p>
            </div>
          </div>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-navy">الاشتراكات</h2>
            {subs.length === 0 && (
              <div className="rounded-2xl bg-white p-6 text-center text-sm text-navy/60 shadow-sm">
                لا توجد اشتراكات لهذا التاجر.
              </div>
            )}
            {subs.map((s) => {
              const status = subStatusOf(s.expires_at)
              const ui = SUB_UI[status]
              return (
                <article key={s.id} className="space-y-2 rounded-2xl bg-white p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2 font-bold text-navy">
                      <Package className="size-4 shrink-0" />
                      <span className="min-w-0">{s.portfolios?.name ?? '—'}</span>
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${ui.badge}`}
                    >
                      {ui.label}
                    </span>
                  </div>
                  <p className="text-sm text-navy/70">
                    {status === 'expired' ? 'انتهى في ' : 'ينتهي في '}
                    <bdi dir="ltr">{fmtDate(s.expires_at)}</bdi>
                    {' · '}
                    {status === 'expired'
                      ? timeAgoAr(s.expires_at)
                      : `متبقي ${daysLeft(s.expires_at)} يوم`}
                  </p>
                </article>
              )
            })}
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold text-navy">الطلبات</h2>
            {orders.length === 0 && (
              <div className="rounded-2xl bg-white p-6 text-center text-sm text-navy/60 shadow-sm">
                لا توجد طلبات لهذا التاجر.
              </div>
            )}
            {orders.map((o) => {
              const ui = ORDER_UI[o.status]
              return (
                <article key={o.id} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-bold text-navy">
                      <bdi dir="ltr">{o.reference}</bdi>
                    </h3>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${ui.badge}`}
                    >
                      {ui.label}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <Row label="الحقيبة" value={o.portfolios?.name ?? '—'} />
                    <Row label="المدة" value={DURATION_LABELS[o.months] ?? `${o.months} أشهر`} />
                    <Row label="المبلغ" value={`${fmtNumber(o.amount_da)} دج`} />
                    <Row
                      label="طريقة الدفع"
                      value={o.payment_method === 'ccp' ? 'CCP / بريدي موب' : 'نقداً'}
                    />
                    {o.payment_method === 'ccp' && (
                      <Row label="رقم العملية" value={o.transaction_number ?? '—'} ltr />
                    )}
                    <Row
                      label="تاريخ الطلب"
                      value={`${fmtDate(o.created_at)} (${timeAgoAr(o.created_at)})`}
                    />
                    {o.status === 'approved' && o.access_ends_at && (
                      <Row label="ينتهي الوصول في" value={fmtDate(o.access_ends_at)} />
                    )}
                  </div>
                  {o.status === 'rejected' && o.rejection_reason && (
                    <p className="text-sm text-red-700">سبب الرفض: {o.rejection_reason}</p>
                  )}
                </article>
              )
            })}
          </section>
        </>
      )}
    </div>
  )
}