import { Package, Store } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { fmtNumber } from '../lib/format'
import { listCatalog, listCategories } from '../lib/portfolios'
import { DURATION_LABELS } from '../types/portfolio'
import type { CatalogPortfolio, Category } from '../types/portfolio'
import { ErrorState } from '../components/ErrorState'
import { LoadingScreen } from '../components/LoadingScreen'

export default function Catalog() {
  const { profile } = useAuth()
  const [items, setItems] = useState<CatalogPortfolio[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setError('')
      const [portfolios, cats] = await Promise.all([
        listCatalog(),
        // If categories fail to load, the catalog still works (no chips).
        listCategories().catch((): Category[] => []),
      ])
      setItems(portfolios)
      setCategories(cats)
    } catch {
      setError('تعذّر تحميل الحقائب. حاول مرة أخرى.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Only categories that have at least one active portfolio
  const chips = categories.filter((c) => items.some((p) => p.category_id === c.id))

  const visible = activeCategory
    ? items.filter((p) => p.category_id === activeCategory)
    : items

  const chipCls = (active: boolean) =>
    `shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ${
      active ? 'bg-navy text-white' : 'bg-soft text-navy'
    }`

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16">
      <div className="mb-6">
        <h1 className="text-3xl font-bold leading-snug text-navy">الحقائب التجارية</h1>
        <p className="mt-2 text-sm text-navy/70">
          مرحباً {profile?.full_name}، اختر الحقيبة التي تناسب نشاطك.
        </p>
      </div>

      {chips.length > 0 && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            aria-pressed={activeCategory === null}
            onClick={() => setActiveCategory(null)}
            className={chipCls(activeCategory === null)}
          >
            الكل
          </button>
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={activeCategory === c.id}
              onClick={() => setActiveCategory(c.id)}
              className={chipCls(activeCategory === c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

            {error && (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true)
            void load()
          }}
        />
      )}
      {loading && <LoadingScreen />}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-2xl bg-white p-8 text-center text-navy/60 shadow-sm">
          لا توجد حقائب متاحة حالياً.
        </div>
      )}

      {!loading && !error && items.length > 0 && visible.length === 0 && (
        <div className="rounded-2xl bg-white p-8 text-center text-navy/60 shadow-sm">
          لا توجد حقائب في هذا التصنيف.
        </div>
      )}

      <div className="space-y-4">
        {visible.map((p) => {
          const prices = [...p.portfolio_prices].sort((a, b) => a.months - b.months)
          return (
            <article key={p.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-navy">
                  <Package className="size-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold leading-snug text-navy">{p.name}</h2>
                  <p className="mt-1 flex items-center gap-2 text-sm text-navy/80">
                    <Store className="size-4 text-navy/50" />
                    <bdi className="font-bold">{fmtNumber(p.contact_count)}</bdi> محل
                  </p>
                </div>
              </div>

              {p.description && (
                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-navy/70">
                  {p.description}
                </p>
              )}

              <div className="mt-4 border-t border-navy/10 pt-4">
                <p className="mb-2 text-xs text-navy/60">مدد الاشتراك والأسعار</p>
                <div className="flex flex-wrap gap-2">
                  {prices.map((pr) => (
                    <span
                      key={pr.id}
                      className="rounded-lg bg-soft px-3 py-1.5 text-sm text-navy"
                    >
                      {DURATION_LABELS[pr.months] ?? `${pr.months} أشهر`}:{' '}
                      <bdi className="font-bold">{fmtNumber(pr.price_da)}</bdi> دج
                    </span>
                  ))}
                </div>
              </div>

              <Link
                to={`/portfolios/${p.id}`}
                className="mt-4 flex items-center justify-center rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white"
              >
                عرض التفاصيل
              </Link>
            </article>
          )
        })}
      </div>
    </div>
  )
}