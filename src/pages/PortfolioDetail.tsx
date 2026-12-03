import { MapPin, Package, Store } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import BackLink from '../components/BackLink'
import { fmtNumber } from '../lib/format'
import { getCatalogDetail } from '../lib/portfolios'
import { DURATION_LABELS } from '../types/portfolio'
import type { CatalogDetail } from '../lib/portfolios'
import { Link } from 'react-router-dom'

const INITIAL_WILAYAS = 8

export default function PortfolioDetail() {
  const { id } = useParams<{ id: string }>()
  const [detail, setDetail] = useState<CatalogDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showAll, setShowAll] = useState(false)

  const load = useCallback(async () => {
    if (!id) {
      setError('الحقيبة غير متاحة.')
      setLoading(false)
      return
    }
    try {
      setError('')
      setDetail(await getCatalogDetail(id))
    } catch {
      setError('الحقيبة غير متاحة أو تعذّر تحميلها.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const portfolio = detail?.portfolio
  const prices = portfolio
    ? [...portfolio.portfolio_prices].sort((a, b) => a.months - b.months)
    : []
  const wilayas = detail?.wilayas ?? []
  const visibleWilayas = showAll ? wilayas : wilayas.slice(0, INITIAL_WILAYAS)
  const maxCount = wilayas[0]?.contact_count ?? 1

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <BackLink to="/" label="العودة إلى الحقائب" />

      {loading && <p className="text-navy/60">جارٍ التحميل…</p>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {detail && portfolio && (
        <>
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-navy">
                <Package className="size-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold leading-snug text-navy">{portfolio.name}</h1>
                <p className="mt-1 flex items-center gap-2 text-sm text-navy/80">
                  <Store className="size-4 text-navy/50" />
                  <bdi className="font-bold">{fmtNumber(detail.total)}</bdi> محل
                </p>
              </div>
            </div>

            {portfolio.description && (
              <p className="mt-3 text-sm leading-relaxed text-navy/70">
                {portfolio.description}
              </p>
            )}

            <div className="mt-4 border-t border-navy/10 pt-4">
              <p className="mb-2 text-xs text-navy/60">مدد الاشتراك والأسعار</p>
              <div className="flex flex-wrap gap-2">
                {prices.map((pr) => (
                  <span key={pr.id} className="rounded-lg bg-soft px-3 py-1.5 text-sm text-navy">
                    {DURATION_LABELS[pr.months] ?? `${pr.months} أشهر`}:{' '}
                    <bdi className="font-bold">{fmtNumber(pr.price_da)}</bdi> دج
                  </span>
                ))}
              </div>
            </div>
            <Link
  to={`/portfolios/${portfolio.id}/order`}
  className="mt-4 flex items-center justify-center rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white"
>
  اشترك في هذه الحقيبة
</Link>
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-bold text-navy">
              <MapPin className="size-5 text-brand" />
              التوزيع حسب الولاية
            </h2>

            {wilayas.length === 0 && (
              <p className="text-sm text-navy/60">لا توجد بيانات متاحة حالياً.</p>
            )}

            <ul className="space-y-3">
              {visibleWilayas.map((w) => (
                <li key={w.wilaya}>
                  <div className="mb-1 flex items-center justify-between text-sm text-navy">
                    <span className="font-semibold">{w.wilaya}</span>
                    <bdi className="font-bold">{fmtNumber(w.contact_count)}</bdi>
                  </div>
                  <div className="h-2 rounded-full bg-soft">
                    <div
                      className="h-2 rounded-full bg-brand"
                      style={{ width: `${Math.max(3, Math.round((w.contact_count / maxCount) * 100))}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>

            {wilayas.length > INITIAL_WILAYAS && (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="mt-4 text-sm font-bold text-brand"
              >
                {showAll ? 'عرض أقل' : `عرض كل الولايات (${wilayas.length})`}
              </button>
            )}
          </section>

          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-navy">نماذج من المحلات</h2>
            <p className="mb-4 mt-1 text-xs text-navy/60">
              البيانات مخفية جزئياً، وتظهر كاملة بعد الاشتراك.
            </p>

            {detail.examples.length === 0 && (
              <p className="text-sm text-navy/60">لا توجد نماذج متاحة حالياً.</p>
            )}

            <div className="space-y-3">
              {detail.examples.map((ex, i) => (
                <div key={i} className="rounded-xl bg-surface p-4">
                  <p className="font-bold text-navy">{ex.shop_name_masked}</p>
                  <p className="mt-1 text-sm text-navy/70">
                    {[ex.wilaya, ex.commune].filter(Boolean).join(' · ')}
                  </p>
                  <p className="mt-1 text-sm text-navy/70">
                    <bdi dir="ltr">{ex.phone_masked}</bdi>
                  </p>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}