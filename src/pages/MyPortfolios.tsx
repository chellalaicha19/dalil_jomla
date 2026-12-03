import { BadgeCheck, ChevronLeft, MapPin, Phone, Search, Store } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import GeoFilter from '../components/GeoFilter'
import ProtectedContent from '../components/ProtectedContent'
import { useWilayas } from '../hooks/useWilayas'
import { formatPhone, listContacts } from '../lib/contacts'
import { daysLeft, fmtDate, fmtNumber } from '../lib/format'
import { listMySubscriptions } from '../lib/orders'
import { getContactCounts } from '../lib/portfolios'
import { watermarkText } from '../lib/watermark'
import type { Contact } from '../types/contact'
import type { MySubscription } from '../types/order'

const PAGE = 20
const VIEW_KEY = 'my-portfolios-view'

interface SavedView {
  selectedId: string | null
  wilaya: string
  commune: string
  search: string
  page: number
}

function readView(): SavedView | null {
  try {
    const raw = sessionStorage.getItem(VIEW_KEY)
    return raw ? (JSON.parse(raw) as SavedView) : null
  } catch {
    return null
  }
}

const isActive = (s: MySubscription) => daysLeft(s.expires_at) > 0

export default function MyPortfolios() {
  const { profile, session } = useAuth()
  const wilayas = useWilayas()
  const [saved] = useState(readView)

  const [subs, setSubs] = useState<MySubscription[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [subsLoading, setSubsLoading] = useState(true)
  const [subsError, setSubsError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [wilaya, setWilaya] = useState(saved?.wilaya ?? '')
  const [commune, setCommune] = useState(saved?.commune ?? '')
  const [searchInput, setSearchInput] = useState(saved?.search ?? '')
  const [search, setSearch] = useState(saved?.search ?? '')
  const [page, setPage] = useState(saved?.page ?? 1)
  const [rows, setRows] = useState<Contact[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // subscriptions + counts
  useEffect(() => {
    let cancelled = false
    Promise.all([
      listMySubscriptions(),
      getContactCounts().catch(() => ({}) as Record<string, number>),
    ])
      .then(([s, c]) => {
        if (cancelled) return
        const sorted = [...s].sort((a, b) => Number(isActive(b)) - Number(isActive(a)))
        setSubs(sorted)
        setCounts(c)
        const keep = sorted.find((x) => x.portfolio_id === saved?.selectedId && isActive(x))
        const chosen = keep ?? sorted.find(isActive)
        setSelectedId(chosen ? chosen.portfolio_id : null)
        if (!keep) setPage(1)
      })
      .catch(() => {
        if (!cancelled) setSubsError('تعذّر تحميل اشتراكاتك. حاول مرة أخرى.')
      })
      .finally(() => {
        if (!cancelled) setSubsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [saved])

  // debounce the search box (does not reset the restored page on first load)
  useEffect(() => {
    const t = setTimeout(() => {
      if (searchInput !== search) {
        setSearch(searchInput)
        setPage(1)
      }
    }, 400)
    return () => clearTimeout(t)
  }, [searchInput, search])

  // load the current page of contacts
  useEffect(() => {
    if (!selectedId) return
    let cancelled = false
    setLoading(true)
    listContacts({
      portfolioId: selectedId,
      wilaya,
      commune,
      search,
      page,
      completeOnly: true,
      pageSize: PAGE,
    })
      .then(({ rows: r, total: t }) => {
        if (cancelled) return
        setRows(r)
        setTotal(t)
        setError('')
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل المحلات.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [selectedId, wilaya, commune, search, page])

  // remember the view so the back button of the details page restores it
  useEffect(() => {
    if (!selectedId) return
    try {
      sessionStorage.setItem(
        VIEW_KEY,
        JSON.stringify({ selectedId, wilaya, commune, search, page }),
      )
    } catch {
      /* storage unavailable */
    }
  }, [selectedId, wilaya, commune, search, page])

  function selectPortfolio(id: string) {
    if (id === selectedId) return
    setSelectedId(id)
    setPage(1)
    setRows([])
    setTotal(0)
  }

  function goToPage(p: number) {
    setPage(p)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const activeCount = subs.filter(isActive).length
  const selected = subs.find((s) => s.portfolio_id === selectedId)
  const selectedLeft = selected ? daysLeft(selected.expires_at) : 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE))
  const watermark = watermarkText(profile?.phone, session?.user.id)

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-bold leading-snug text-navy">حقائبي</h1>
        {activeCount > 0 && (
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-brand">
            <bdi>{activeCount}</bdi> مفعّلة
          </span>
        )}
      </div>

      {subsError && (
        <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{subsError}</div>
      )}
      {subsLoading && <p className="text-navy/60">جارٍ التحميل…</p>}

      {!subsLoading && !subsError && subs.length === 0 && (
        <div className="space-y-3 rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-navy/60">لا توجد اشتراكات بعد.</p>
          <Link
            to="/"
            className="inline-block rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white"
          >
            تصفّح الحقائب التجارية
          </Link>
        </div>
      )}

      {subs.length > 0 && (
        <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
          {subs.map((s) => {
            const active = isActive(s)
            const isSelected = s.portfolio_id === selectedId
            const count = counts[s.portfolio_id]
            const name = s.portfolios?.name ?? 'حقيبة'

            if (!active) {
              return (
                <div key={s.id} className="w-56 shrink-0 space-y-2 rounded-2xl bg-gray-100 p-4">
                  <span className="rounded-full bg-gray-200 px-3 py-1 text-xs font-semibold text-gray-600">
                    منتهي
                  </span>
                  <h2 className="line-clamp-2 font-bold text-navy/70">{name}</h2>
                  <p className="text-xs text-navy/60">
                    انتهى في <bdi>{fmtDate(s.expires_at)}</bdi>
                  </p>
                  <Link
                    to={`/portfolios/${s.portfolio_id}/order`}
                    className="flex items-center justify-center rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white"
                  >
                    تجديد
                  </Link>
                </div>
              )
            }

            return (
              <button
                key={s.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => selectPortfolio(s.portfolio_id)}
                className={`w-56 shrink-0 space-y-2 rounded-2xl p-4 text-start ${
                  isSelected ? 'bg-navy text-white' : 'bg-white text-navy shadow-sm'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-200 px-3 py-1 text-xs font-bold text-brand">
                  <span className="size-1.5 rounded-full bg-brand" />
                  نشطة
                </span>
                <h2 className="line-clamp-2 font-bold">{name}</h2>
                {count !== undefined && (
                  <p className={`text-xs ${isSelected ? 'text-white/70' : 'text-navy/60'}`}>
                    <bdi>{fmtNumber(count)}</bdi> محل معتمد
                  </p>
                )}
                <p className={`text-xs ${isSelected ? 'text-white/70' : 'text-navy/60'}`}>
                  ساري حتى <bdi>{fmtDate(s.expires_at)}</bdi>
                </p>
              </button>
            )
          })}
        </div>
      )}

      {selected && selectedLeft <= 7 && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
          <span>
            ينتهي اشتراكك قريباً (متبقي <bdi>{fmtNumber(selectedLeft)}</bdi> يوم).
          </span>
          <Link
            to={`/portfolios/${selected.portfolio_id}/order`}
            className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-navy"
          >
            تجديد
          </Link>
        </div>
      )}

      {!subsLoading && subs.length > 0 && activeCount === 0 && (
        <div className="rounded-2xl bg-white p-6 text-center text-sm text-navy/60 shadow-sm">
          لا يوجد اشتراك ساري. جدّد اشتراكك لعرض المحلات.
        </div>
      )}

      {selectedId && (
        <>
          <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-navy/40" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="ابحث باسم المحل أو اسم المسؤول…"
                className="w-full rounded-xl bg-surface py-3 pe-3 ps-10 text-sm text-navy outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <GeoFilter
                wilaya={wilaya}
                commune={commune}
                placeholder="الكل"
                onChange={(w, c) => {
                  setWilaya(w)
                  setCommune(c)
                  setPage(1)
                }}
              />
            </div>
          </div>

          <p className="text-sm text-navy/60">
            <bdi className="font-bold text-navy">{fmtNumber(total)}</bdi> محل
          </p>

          {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
          {loading && <p className="text-navy/60">جارٍ التحميل…</p>}

          {!loading && !error && rows.length === 0 && (
            <div className="rounded-2xl bg-white p-8 text-center text-navy/60 shadow-sm">
              لا توجد محلات مطابقة.
            </div>
          )}

          {!loading && rows.length > 0 && (
            <ProtectedContent watermark={watermark}>
              <div className="space-y-4">
                {rows.map((c) => {
                  const code = wilayas.find((w) => w.name_ar === c.wilaya)?.code
                  return (
                    <article key={c.id} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
                      <div className="flex items-start gap-3">
                        <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-soft text-navy">
                          <Store className="size-7" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h3 className="flex items-center gap-1.5 text-lg font-bold leading-snug text-navy">
                            <span className="min-w-0 wrap-break-word">{c.shop_name}</span>
                            {c.last_verified_at && (
                              <BadgeCheck
                                aria-label="تم التحقق"
                                className="size-5 shrink-0 text-brand"
                              />
                            )}
                          </h3>
                          {c.owner_name && (
                            <p className="mt-0.5 text-sm text-navy/60">المسؤول: {c.owner_name}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 text-xs font-semibold text-navy">
                        <span className="flex items-center gap-1 rounded-lg bg-soft px-3 py-1.5">
                          <MapPin className="size-3.5 text-navy/50" />
                          {c.wilaya}
                          {code !== undefined && (
                            <>
                              {' '}
                              (<bdi>{code}</bdi>)
                            </>
                          )}
                          {c.commune ? ` - ${c.commune}` : ''}
                        </span>
                        {c.last_verified_at && (
                          <span className="rounded-lg bg-soft px-3 py-1.5">
                            آخر تحقق: <bdi>{fmtDate(c.last_verified_at)}</bdi>
                          </span>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <a
                          href={`tel:${c.phone}`}
                          className="flex flex-[3] items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-bold text-white"
                        >
                          <Phone className="size-4" />
                          <bdi dir="ltr">{formatPhone(c.phone)}</bdi>
                        </a>
                        <Link
                          to={`/my/contacts/${c.id}`}
                          className="flex flex-[2] items-center justify-center gap-1 rounded-xl bg-soft py-3 text-sm font-bold text-navy"
                        >
                          التفاصيل الكاملة
                          <ChevronLeft className="size-4" />
                        </Link>
                      </div>
                    </article>
                  )
                })}
              </div>
            </ProtectedContent>
          )}

          {total > PAGE && (
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => goToPage(page - 1)}
                className="rounded-lg border border-navy/20 px-4 py-2 text-sm disabled:opacity-40"
              >
                السابق
              </button>
              <span className="text-sm text-navy/70">
                صفحة <bdi>{page}</bdi> من <bdi>{totalPages}</bdi>
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => goToPage(page + 1)}
                className="rounded-lg border border-navy/20 px-4 py-2 text-sm disabled:opacity-40"
              >
                التالي
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}