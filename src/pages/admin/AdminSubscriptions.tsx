import { Check, Copy, MessageCircle, Package, Phone, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { listSubscriptionsForAdmin } from '../../lib/adminSubscriptions'
import { daysLeft, fmtDate, timeAgoAr } from '../../lib/format'
import { inputCls } from '../../ui/styles'
import type { AdminSubscription } from '../../types/order'

type Status = 'active' | 'expiring' | 'expired'
type Filter = Status | 'all'

const EXPIRING_DAYS = 7

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'active', label: 'نشطة' },
  { value: 'expiring', label: 'تنتهي قريباً' },
  { value: 'expired', label: 'منتهية' },
]

const STATUS_UI: Record<Status, { label: string; badge: string; band: string }> = {
  active: {
    label: 'نشط وساري',
    badge: 'bg-brand/10 text-brand',
    band: 'bg-brand/5 text-brand',
  },
  expiring: {
    label: 'ينتهي قريباً',
    badge: 'bg-amber-50 text-amber-700',
    band: 'bg-amber-50 text-amber-700',
  },
  expired: {
    label: 'منتهي الصلاحية',
    badge: 'bg-red-50 text-red-700',
    band: 'bg-red-50 text-red-700',
  },
}

function statusOf(iso: string): Status {
  if (new Date(iso).getTime() <= Date.now()) return 'expired'
  return daysLeft(iso) <= EXPIRING_DAYS ? 'expiring' : 'active'
}

const RANK: Record<Status, number> = { expiring: 0, active: 1, expired: 2 }

/** WhatsApp wants the international format without + (Algeria: 0550... -> 213550...). */
function whatsappNumber(phone: string): string {
  const d = phone.replace(/\D/g, '')
  if (d.startsWith('213')) return d
  if (d.startsWith('0')) return `213${d.slice(1)}`
  return d
}

export default function AdminSubscriptions() {
  const [items, setItems] = useState<AdminSubscription[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    listSubscriptionsForAdmin()
      .then((rows) => {
        if (!cancelled) setItems(rows)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل الاشتراكات. حاول مرة أخرى.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  async function copyPhone(id: string, phone: string) {
    try {
      await navigator.clipboard.writeText(phone)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1500)
    } catch {
      // clipboard can be blocked by the browser: nothing to do
    }
  }

  const rows = items.map((s) => ({ s, status: statusOf(s.expires_at) }))

  const counts: Record<Filter, number> = {
    all: rows.length,
    active: rows.filter((r) => r.status === 'active').length,
    expiring: rows.filter((r) => r.status === 'expiring').length,
    expired: rows.filter((r) => r.status === 'expired').length,
  }

  const q = query.trim().toLowerCase()
  const qDigits = q.replace(/\D/g, '')

  const visible = rows
    .filter((r) => filter === 'all' || r.status === filter)
    .filter((r) => {
      if (!q) return true
      const name = (r.s.profiles?.full_name ?? '').toLowerCase()
      const portfolio = (r.s.portfolios?.name ?? '').toLowerCase()
      const phone = (r.s.profiles?.phone ?? '').replace(/\D/g, '')
      return (
        name.includes(q) ||
        portfolio.includes(q) ||
        (qDigits.length > 0 && phone.includes(qDigits))
      )
    })
    .sort((a, b) => {
      if (RANK[a.status] !== RANK[b.status]) return RANK[a.status] - RANK[b.status]
      const ta = new Date(a.s.expires_at).getTime()
      const tb = new Date(b.s.expires_at).getTime()
      return a.status === 'expired' ? tb - ta : ta - tb
    })

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <div>
        <h1 className="text-3xl font-bold leading-snug text-navy">الاشتراكات</h1>
        <p className="mt-2 text-sm text-navy/70">
          تابع الاشتراكات الجارية وذكّر التجار قبل انتهاء الاشتراك.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-navy/60">اشتراكات سارية</p>
          <p className="mt-2 text-3xl font-bold text-navy">
            <bdi>{counts.active + counts.expiring}</bdi>
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-amber-700">
            تنتهي خلال {EXPIRING_DAYS} أيام
          </p>
          <p className="mt-2 text-3xl font-bold text-navy">
            <bdi>{counts.expiring}</bdi>
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-navy/40" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ابحث بالاسم أو رقم الهاتف أو اسم الحقيبة…"
          className={`${inputCls} ps-10`}
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-sm font-semibold ${
              filter === f.value ? 'bg-navy text-white' : 'bg-white text-navy shadow-sm'
            }`}
          >
            {f.label} (<bdi>{counts[f.value]}</bdi>)
          </button>
        ))}
      </div>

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
      {loading && <p className="text-navy/60">جارٍ التحميل…</p>}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-2xl bg-white p-8 text-center text-navy/60 shadow-sm">
          لا توجد اشتراكات بعد.
        </div>
      )}
      {!loading && !error && items.length > 0 && visible.length === 0 && (
        <div className="rounded-2xl bg-white p-8 text-center text-navy/60 shadow-sm">
          لا توجد نتائج مطابقة.
        </div>
      )}

      {!loading &&
        visible.map(({ s, status }) => {
          const ui = STATUS_UI[status]
          const name = s.profiles?.full_name ?? '—'
          const portfolio = s.portfolios?.name ?? '—'
          const phone = s.profiles?.phone ?? null
          const reminder = `مرحباً ${name}، نذكّرك بأن اشتراكك في حقيبة «${portfolio}» ${
            status === 'expired' ? 'انتهى' : 'سينتهي'
          } بتاريخ ${fmtDate(s.expires_at)}. للتجديد افتح دليل جملة ثم تبويب «طلباتي».`

          return (
            <article key={s.id} className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold leading-snug text-navy">{name}</h2>
                  <p className="mt-1 text-sm text-navy/60">
                    {s.profiles?.wilaya ?? '—'}
                    {phone && (
                      <>
                        {' · '}
                        <bdi dir="ltr">{phone}</bdi>
                      </>
                    )}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${ui.badge}`}
                >
                  {ui.label}
                </span>
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-soft p-3 text-sm font-bold text-navy">
                <Package className="size-4 shrink-0" />
                <span className="min-w-0">{portfolio}</span>
              </div>

              <div
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl p-3 text-sm font-semibold ${ui.band}`}
              >
                <span>
                  {status === 'expired' ? 'انتهى في ' : 'ينتهي في '}
                  <bdi dir="ltr">{fmtDate(s.expires_at)}</bdi>
                </span>
                <span className="rounded-md bg-white px-2 py-0.5 text-xs">
                  {status === 'expired'
                    ? timeAgoAr(s.expires_at)
                    : `متبقي ${daysLeft(s.expires_at)} يوم`}
                </span>
              </div>

              {phone && (
                <div className="flex gap-2">
                  <a
                    href={`tel:${phone}`}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy py-3 text-sm font-semibold text-white"
                  >
                    <Phone className="size-4" />
                    اتصال
                  </a>
                  <a
                    href={`https://wa.me/${whatsappNumber(phone)}?text=${encodeURIComponent(reminder)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-brand py-3 text-sm font-semibold text-brand"
                  >
                    <MessageCircle className="size-4" />
                    تذكير واتساب
                  </a>
                  <button
                    type="button"
                    aria-label="نسخ رقم الهاتف"
                    onClick={() => void copyPhone(s.id, phone)}
                    className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-navy"
                  >
                    {copiedId === s.id ? (
                      <Check className="size-4 text-brand" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                  </button>
                </div>
              )}
            </article>
          )
        })}
    </div>
  )
}