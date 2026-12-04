import {
  Clock,
  EllipsisVertical,
  Package,
  Pencil,
  Plus,
  Search,
  Store,
  Tag,
  Users,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { fmtNumber, timeAgoAr } from '../../lib/format'
import {
  getActiveSubscriberCounts,
  getAdminContactCounts,
  listCategories,
  listPortfolios,
  setPortfolioActive,
} from '../../lib/portfolios'
import { DURATION_LABELS } from '../../types/portfolio'
import type { Category, ContactCounts, PortfolioWithMeta } from '../../types/portfolio'

type Filter = 'all' | 'published' | 'draft'
type Sort = 'newest' | 'shops' | 'subs'

function StatCard(props: { icon: ReactNode; label: string; value: number; hint: string }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm">
      <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-navy">
        {props.icon}
      </div>
      <div>
        <p className="text-xs text-navy/60">{props.label}</p>
        <p className="text-3xl font-bold leading-tight text-navy">
          <bdi>{fmtNumber(props.value)}</bdi>
        </p>
        <p className="text-xs text-navy/50">{props.hint}</p>
      </div>
    </div>
  )
}

export default function AdminPortfolios() {
  const [items, setItems] = useState<PortfolioWithMeta[]>([])
  const [subs, setSubs] = useState<Record<string, number>>({})
  const [counts, setCounts] = useState<Record<string, ContactCounts>>({})
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [menuId, setMenuId] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<Sort>('newest')

  const load = useCallback(async () => {
    try {
      setError('')
      const [list, subCounts, contactCounts, cats] = await Promise.all([
        listPortfolios(),
        getActiveSubscriberCounts().catch(() => ({}) as Record<string, number>),
        getAdminContactCounts(),
        listCategories().catch(() => [] as Category[]),
      ])
      setItems(list)
      setSubs(subCounts)
      setCounts(contactCounts)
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

  const completeOf = (id: string) => counts[id]?.complete ?? 0
  const incompleteOf = (id: string) => counts[id]?.incomplete ?? 0

  const categoryNames = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  )

  async function toggleActive(p: PortfolioWithMeta) {
    setMenuId(null)
    if (!p.is_active) {
      if (p.portfolio_prices.length === 0) {
        setError('لا يمكن نشر حقيبة بدون سعر واحد على الأقل.')
        return
      }
      if (completeOf(p.id) === 0) {
        setError('لا يمكن نشر حقيبة بدون محلات مكتملة.')
        return
      }
    }
    setBusyId(p.id)
    try {
      await setPortfolioActive(p.id, !p.is_active)
      await load()
    } catch {
      setError('تعذّر تغيير حالة الحقيبة.')
    } finally {
      setBusyId(null)
    }
  }

  const publishedCount = items.filter((p) => p.is_active).length
  const draftCount = items.length - publishedCount
  const totalComplete = items.reduce((sum, p) => sum + completeOf(p.id), 0)
  const totalIncomplete = items.reduce((sum, p) => sum + incompleteOf(p.id), 0)
  const totalSubs = Object.values(subs).reduce((a, b) => a + b, 0)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = items.filter((p) => {
      if (filter === 'published' && !p.is_active) return false
      if (filter === 'draft' && p.is_active) return false
      if (q === '') return true
      return (
        p.name.toLowerCase().includes(q) || (p.description ?? '').toLowerCase().includes(q)
      )
    })
    if (sort === 'shops') {
      return [...list].sort(
        (a, b) => (counts[b.id]?.complete ?? 0) - (counts[a.id]?.complete ?? 0),
      )
    }
    if (sort === 'subs') return [...list].sort((a, b) => (subs[b.id] ?? 0) - (subs[a.id] ?? 0))
    return list
  }, [items, subs, counts, filter, query, sort])

  const chip = (value: Filter, label: string, n: number) => (
    <button
      type="button"
      onClick={() => setFilter(value)}
      className={`rounded-xl px-4 py-2 text-sm font-semibold ${
        filter === value ? 'bg-navy text-white' : 'bg-white text-navy shadow-sm'
      }`}
    >
      {label} (<bdi>{n}</bdi>)
    </button>
  )

  return (
    <div className="mx-auto max-w-3xl p-4 pb-16">
      <div className="mb-6">
        <h1 className="text-3xl font-bold leading-snug text-navy">الحقائب التجارية المنشأة</h1>
        <p className="mt-2 text-sm text-navy/70">
          استعراض وتعديل حقائب التجار، وإدارة محلات كل حقيبة وأسعارها.
        </p>
        <Link
          to="/admin/portfolios/new"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-navy px-5 py-3 text-sm font-semibold text-white"
        >
          <Plus className="size-4" />
          إنشاء حقيبة تجارية جديدة
        </Link>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard
          icon={<Package className="size-6" />}
          label="الحقائب المنشورة"
          value={publishedCount}
          hint={`من أصل ${items.length} حقيبة`}
        />
        <StatCard
          icon={<Store className="size-6" />}
          label="إجمالي المحلات المكتملة"
          value={totalComplete}
          hint={
            totalIncomplete > 0
              ? `و ${fmtNumber(totalIncomplete)} غير مكتملة`
              : 'في جميع الحقائب'
          }
        />
        <StatCard
          icon={<Tag className="size-6" />}
          label="الاشتراكات النشطة"
          value={totalSubs}
          hint="اشتراكات سارية حاليًا"
        />
      </div>

      <div className="mb-4 space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <div className="relative">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-navy/40" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم الحقيبة…"
            className="w-full rounded-xl bg-surface py-3 pe-3 ps-10 text-sm text-navy outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {chip('all', 'الكل', items.length)}
          {chip('published', 'منشورة', publishedCount)}
          {chip('draft', 'مسودة', draftCount)}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="ms-auto rounded-xl bg-surface px-3 py-2 text-sm text-navy"
          >
            <option value="newest">الترتيب: الأحدث</option>
            <option value="shops">الترتيب: الأكثر محلات</option>
            <option value="subs">الترتيب: الأكثر مشتركين</option>
          </select>
        </div>
      </div>

      {error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {loading && <p className="text-navy/60">جارٍ التحميل…</p>}

      {!loading && visible.length === 0 && !error && (
        <div className="rounded-2xl bg-white p-8 text-center text-navy/60 shadow-sm">
          لا توجد حقائب مطابقة.
        </div>
      )}

      <div className="space-y-4">
        {visible.map((p) => {
          const prices = [...p.portfolio_prices].sort((a, b) => a.months - b.months)
          const categoryName = p.category_id ? categoryNames.get(p.category_id) : undefined
          const incomplete = incompleteOf(p.id)
          return (
            <article key={p.id} className="rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-soft text-navy">
                  <Package className="size-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-bold leading-snug text-navy">{p.name}</h2>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
                    <span
                      className={`flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                        p.is_active ? 'bg-brand/10 text-brand' : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      <span
                        className={`size-1.5 rounded-full ${p.is_active ? 'bg-brand' : 'bg-gray-400'}`}
                      />
                      {p.is_active ? 'منشورة في السوق' : 'مسودة'}
                    </span>
                    {categoryName && (
                      <span className="flex items-center gap-1 rounded-full bg-soft px-3 py-1 font-semibold text-navy">
                        <Tag className="size-3.5" />
                        {categoryName}
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-navy/60">
                      <Clock className="size-3.5" />
                      أُنشئت {timeAgoAr(p.created_at)}
                    </span>
                  </div>
                </div>
              </div>

              {p.description && (
                <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-navy/70">
                  {p.description}
                </p>
              )}

              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-navy/80">
                <span className="flex items-center gap-2">
                  <Store className="size-4 text-navy/50" />
                  <bdi className="font-bold">{fmtNumber(completeOf(p.id))}</bdi> محل مكتمل
                </span>
                {incomplete > 0 && (
                  <span className="flex items-center gap-2 text-amber-600">
                    <bdi className="font-bold">{fmtNumber(incomplete)}</bdi> غير مكتمل
                  </span>
                )}
                <span className="flex items-center gap-2">
                  <Users className="size-4 text-brand" />
                  <bdi className="font-bold">{fmtNumber(subs[p.id] ?? 0)}</bdi> مشترك حالي
                </span>
              </div>

              <div className="mt-4 border-t border-navy/10 pt-4">
                <p className="mb-2 text-xs text-navy/60">الأسعار المعتمدة</p>
                <div className="flex flex-wrap gap-2">
                  {prices.length === 0 && (
                    <span className="text-sm text-amber-600">لم تُحدَّد أسعار بعد</span>
                  )}
                  {prices.map((pr) => (
                    <span key={pr.id} className="rounded-lg bg-soft px-3 py-1.5 text-sm text-navy">
                      {DURATION_LABELS[pr.months] ?? `${pr.months} أشهر`}:{' '}
                      <bdi className="font-bold">{fmtNumber(pr.price_da)}</bdi> دج
                    </span>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <Link
                  to={`/admin/portfolios/${p.id}`}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white"
                >
                  <Pencil className="size-4" />
                  تعديل الحقيبة
                </Link>
                <Link
                  to={`/admin/portfolios/${p.id}/contacts`}
                  className="flex items-center justify-center gap-2 rounded-xl bg-soft px-4 py-3 text-sm font-semibold text-navy"
                >
                  <Store className="size-4" />
                  المحلات
                </Link>

                <div className="relative">
                  <button
                    type="button"
                    aria-label="المزيد"
                    disabled={busyId === p.id}
                    onClick={() => setMenuId(menuId === p.id ? null : p.id)}
                    className="grid size-11 place-items-center rounded-xl border border-navy/15 text-navy disabled:opacity-50"
                  >
                    <EllipsisVertical className="size-5" />
                  </button>
                  {menuId === p.id && (
                    <>
                      <button
                        type="button"
                        aria-label="إغلاق"
                        className="fixed inset-0 z-10 cursor-default"
                        onClick={() => setMenuId(null)}
                      />
                      <div className="absolute bottom-full end-0 z-20 mb-2 w-44 rounded-xl bg-white p-1 shadow-lg ring-1 ring-navy/10">
                        <button
                          type="button"
                          onClick={() => void toggleActive(p)}
                          className="w-full rounded-lg px-3 py-2 text-start text-sm font-semibold text-navy hover:bg-soft"
                        >
                          {p.is_active ? 'إيقاف النشر' : 'نشر في السوق'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </article>
          )
        })}

        <Link
          to="/admin/portfolios/new"
          className="block rounded-2xl border-2 border-dashed border-navy/20 p-8 text-center"
        >
          <span className="mx-auto mb-3 grid size-12 place-items-center rounded-xl bg-soft text-navy">
            <Plus className="size-6" />
          </span>
          <span className="block text-lg font-bold text-navy">إضافة حقيبة تجارية جديدة</span>
          <span className="mt-1 block text-sm text-navy/60">
            أنشئ حقيبة قطاعية جديدة، حدّد أسعارها، ثم أضف محلاتها.
          </span>
        </Link>
      </div>
    </div>
  )
}