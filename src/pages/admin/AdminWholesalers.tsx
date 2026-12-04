import { Check, ChevronLeft, Copy, MapPin, MessageCircle, Package, Phone, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listWholesalersForAdmin } from '../../lib/adminWholesalers'
import { fmtDate, timeAgoAr, whatsappNumber } from '../../lib/format'
import { inputCls } from '../../ui/styles'
import type { AdminWholesaler } from '../../types/wholesaler'

type Level = 'active' | 'expired' | 'none'
type Filter = Level | 'all'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'الكل' },
  { value: 'active', label: 'لديه اشتراك ساري' },
  { value: 'expired', label: 'اشتراكاته منتهية' },
  { value: 'none', label: 'بدون اشتراك' },
]

const LEVEL_UI: Record<Level, { label: string; badge: string }> = {
  active: { label: 'اشتراك ساري', badge: 'bg-brand/10 text-brand' },
  expired: { label: 'اشتراكات منتهية', badge: 'bg-red-50 text-red-700' },
  none: { label: 'بدون اشتراك', badge: 'bg-soft text-navy/70' },
}

function activeCountOf(subs: AdminWholesaler['subscriptions']): number {
  const now = Date.now()
  return subs.filter((s) => new Date(s.expires_at).getTime() > now).length
}

function levelOf(subs: AdminWholesaler['subscriptions']): Level {
  if (subs.length === 0) return 'none'
  return activeCountOf(subs) > 0 ? 'active' : 'expired'
}

export default function AdminWholesalers() {
  const [items, setItems] = useState<AdminWholesaler[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [filter, setFilter] = useState<Filter>('all')
  const [wilaya, setWilaya] = useState('')
  const [query, setQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    listWholesalersForAdmin()
      .then((rows) => {
        if (!cancelled) setItems(rows)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل التجار. حاول مرة أخرى.')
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

  const rows = items.map((w) => ({
    w,
    level: levelOf(w.subscriptions),
    active: activeCountOf(w.subscriptions),
  }))

  const counts: Record<Filter, number> = {
    all: rows.length,
    active: rows.filter((r) => r.level === 'active').length,
    expired: rows.filter((r) => r.level === 'expired').length,
    none: rows.filter((r) => r.level === 'none').length,
  }

  const wilayas = Array.from(
    new Set(items.map((w) => w.wilaya).filter((x): x is string => !!x)),
  ).sort((a, b) => a.localeCompare(b, 'ar'))

  const q = query.trim().toLowerCase()
  const qDigits = q.replace(/\D/g, '')

  const visible = rows
    .filter((r) => filter === 'all' || r.level === filter)
    .filter((r) => !wilaya || r.w.wilaya === wilaya)
    .filter((r) => {
      if (!q) return true
      const name = (r.w.full_name ?? '').toLowerCase()
      const phone = (r.w.phone ?? '').replace(/\D/g, '')
      return name.includes(q) || (qDigits.length > 0 && phone.includes(qDigits))
    })

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <div>
        <h1 className="text-3xl font-bold leading-snug text-navy">التجار</h1>
        <p className="mt-2 text-sm text-navy/70">
          جميع التجار المسجّلين في المنصة، سواء اشتركوا أو لم يشتركوا بعد.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-navy/60">إجمالي التجار</p>
          <p className="mt-2 text-3xl font-bold text-navy">
            <bdi>{counts.all}</bdi>
          </p>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold text-brand">لديهم اشتراك ساري</p>
          <p className="mt-2 text-3xl font-bold text-navy">
            <bdi>{counts.active}</bdi>
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-navy/40" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم أو رقم الهاتف…"
            className={`${inputCls} ps-10`}
          />
        </div>
        <select
          value={wilaya}
          onChange={(e) => setWilaya(e.target.value)}
          aria-label="تصفية حسب الولاية"
          className={inputCls}
        >
          <option value="">كل الولايات</option>
          {wilayas.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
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
          لا يوجد تجار مسجّلون بعد.
        </div>
      )}
      {!loading && !error && items.length > 0 && visible.length === 0 && (
        <div className="rounded-2xl bg-white p-8 text-center text-navy/60 shadow-sm">
          لا توجد نتائج مطابقة.
        </div>
      )}

      {!loading &&
        visible.map(({ w, level, active }) => {
          const ui = LEVEL_UI[level]
          const name = w.full_name ?? '—'
          const phone = w.phone ?? null

          return (
            <article key={w.id} className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold leading-snug text-navy">{name}</h2>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-navy/60">
                    <span className="flex items-center gap-1">
                      <MapPin className="size-3.5" />
                      {w.wilaya ?? '—'}
                    </span>
                    {phone && <bdi dir="ltr">{phone}</bdi>}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${ui.badge}`}
                >
                  {ui.label}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-soft p-3 text-sm font-semibold text-navy">
                <span className="flex items-center gap-2">
                  <Package className="size-4 shrink-0" />
                  اشتراكات سارية: <bdi>{active}</bdi>
                </span>
                <span className="text-xs text-navy/70">
                  سجّل في <bdi dir="ltr">{fmtDate(w.created_at)}</bdi> ({timeAgoAr(w.created_at)})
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
                    href={`https://wa.me/${whatsappNumber(phone)}`}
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
                    onClick={() => void copyPhone(w.id, phone)}
                    className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-navy"
                  >
                    {copiedId === w.id ? (
                      <Check className="size-4 text-brand" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                  </button>
                </div>
              )}
                            <Link
                to={`/admin/wholesalers/${w.id}`}
                className="flex items-center justify-center gap-1 rounded-xl bg-soft py-3 text-sm font-semibold text-navy"
              >
                عرض التفاصيل
                <ChevronLeft className="size-4" />
              </Link>
            </article>
            
          )
        })}
    </div>
  )
}