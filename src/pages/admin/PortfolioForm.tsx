import { FileSpreadsheet, Package, Plus, Rocket, Save, Store, Upload } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fmtNumber } from '../../lib/format'
import { DURATIONS, DURATION_LABELS } from '../../types/portfolio'
import type { Category } from '../../types/portfolio'
import { inputCls } from '../../ui/styles'
import BackLink from '../../components/BackLink'
import {
  createCategory,
  getPortfolio,
  getPortfolioContactCount,
  listCategories,
  savePortfolio,
} from '../../lib/portfolios'

const MAX_DESCRIPTION = 600

export default function PortfolioForm() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
const [categories, setCategories] = useState<Category[]>([])
const [addingCat, setAddingCat] = useState(false)
const [newCat, setNewCat] = useState('')
const [catBusy, setCatBusy] = useState(false)
const [catError, setCatError] = useState('')
  const [isActive, setIsActive] = useState(false)
  const [prices, setPrices] = useState<Record<number, string>>({})
  const [contactCount, setContactCount] = useState(0)
  const [loading, setLoading] = useState(Boolean(id))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    let cancelled = false
    Promise.all([getPortfolio(id), getPortfolioContactCount(id)])
      .then(([p, count]) => {
        if (cancelled) return
        setName(p.name)
        setDescription(p.description ?? '')
        setIsActive(p.is_active)
        setCategoryId(p.category_id ?? '')
        setContactCount(count)
        const map: Record<number, string> = {}
        for (const pr of p.portfolio_prices) map[pr.months] = String(pr.price_da)
        setPrices(map)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل الحقيبة.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
  let cancelled = false
  listCategories()
    .then((list) => {
      if (!cancelled) setCategories(list)
    })
    .catch(() => {
      if (!cancelled) setCatError('تعذّر تحميل التصنيفات.')
    })
  return () => {
    cancelled = true
  }
}, [])

  const canPublish = contactCount > 0

  async function save(publish: boolean) {
    setError('')

    const cleanName = name.trim()
    if (cleanName.length < 3) {
      setError('اسم الحقيبة قصير جدًا (3 أحرف على الأقل).')
      return
    }

    const parsed: Record<number, number | null> = {}
    let filled = 0
    for (const m of DURATIONS) {
      const raw = (prices[m] ?? '').trim()
      if (raw === '') {
        parsed[m] = null
        continue
      }
      const n = Number(raw)
      if (!Number.isInteger(n) || n <= 0) {
        setError(`السعر غير صالح لمدة: ${DURATION_LABELS[m]}`)
        return
      }
      parsed[m] = n
      filled++
    }

    if (publish && filled === 0) {
      setError('لا يمكن نشر حقيبة بدون سعر واحد على الأقل.')
      return
    }
    if (publish && !canPublish) {
      setError('لا يمكن نشر حقيبة بدون محلات.')
      return
    }

    setSaving(true)
    try {
      const savedId = await savePortfolio(
        id ?? null,
        {
          name: cleanName,
          description: description.trim() === '' ? null : description.trim(),
          is_active: publish,
          category_id: categoryId === '' ? null : categoryId,
        },
        parsed,
      )
      // a brand new portfolio: go straight to adding its shops
      navigate(id ? '/admin/portfolios' : `/admin/portfolios/${savedId}/contacts`)
    } catch {
      setError('تعذّر الحفظ. تحقق من الاتصال وحاول مرة أخرى.')
      setSaving(false)
    }
  }

  async function addCategory() {
  const name = newCat.trim()
  setCatError('')
  if (name.length < 2 || name.length > 40) {
    setCatError('اسم التصنيف من حرفين إلى 40 حرفاً.')
    return
  }
  setCatBusy(true)
  try {
    const created = await createCategory(name)
    setCategories((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    )
    setCategoryId(created.id)
    setNewCat('')
    setAddingCat(false)
  } catch (e) {
    const code =
      typeof e === 'object' && e !== null && 'code' in e
        ? String((e as { code: unknown }).code)
        : ''
    setCatError(
      code === '23505'
        ? 'هذا التصنيف موجود بالفعل. اختره من القائمة.'
        : 'تعذّر إضافة التصنيف. حاول مرة أخرى.',
    )
  } finally {
    setCatBusy(false)
  }
}

  if (loading) return <p className="p-4 text-navy/60">جارٍ التحميل…</p>

  const badge = (n: number) => (
    <span className="grid size-7 place-items-center rounded-full bg-navy text-sm font-bold text-white">
      {n}
    </span>
  )

  return (
    <div className="mx-auto max-w-3xl p-4">
      <BackLink to="/admin/portfolios" label="العودة إلى الحقائب" />

      <h1 className="mb-2 mt-3 text-3xl font-bold leading-snug text-navy">
        {id ? 'تعديل الحقيبة التجارية' : 'إضافة حقيبة تجارية'}
      </h1>
      <p className="mb-6 text-sm text-navy/70">
        أنشئ حقيبة، حدّد أسعار الاشتراك لكل مدة، ثم أضف المحلات التابعة لها.
      </p>

      {id && (
        <div className="mb-4 flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm">
          <div className="grid size-12 place-items-center rounded-xl bg-soft text-navy">
            <Store className="size-6" />
          </div>
          <div className="flex-1">
            <p className="text-xs text-navy/60">إجمالي المحلات في الحقيبة</p>
            <p className="text-2xl font-bold text-navy">
              <bdi>{fmtNumber(contactCount)}</bdi>{' '}
              <span className="text-sm font-normal text-navy/60">محل معتمد</span>
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              isActive ? 'bg-brand/10 text-brand' : 'bg-gray-100 text-gray-600'
            }`}
          >
            {isActive ? 'منشورة' : 'مسودة'}
          </span>
        </div>
      )}

      {/* Section 1 */}
      <section className="mb-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-start gap-3">
          {badge(1)}
          <div className="flex-1">
            <h2 className="font-bold text-navy">بيانات الحقيبة الأساسية</h2>
            <p className="text-xs text-navy/60">البيانات التعريفية التي ستظهر للتجار في الدليل.</p>
          </div>
          <Package className="size-6 text-navy/40" />
        </div>

        <div className="space-y-5">
          <div>
            <label className="mb-1 block text-sm font-semibold text-navy">
              اسم الحقيبة التجارية *
            </label>
            <input
              className={inputCls}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: حقيبة محلات الهواتف والصيانة"
            />
            <p className="mt-1 text-xs text-navy/50">اسم تسويقي دقيق يعكس طبيعة النشاط والمنطقة.</p>
          </div>

          <div>
  <label className="mb-1 block text-sm font-semibold text-navy">التصنيف</label>
  <select
    className={inputCls}
    value={categoryId}
    onChange={(e) => setCategoryId(e.target.value)}
  >
    <option value="">بدون تصنيف</option>
    {categories.map((c) => (
      <option key={c.id} value={c.id}>
        {c.name}
      </option>
    ))}
  </select>

  {!addingCat ? (
    <button
      type="button"
      onClick={() => {
        setAddingCat(true)
        setCatError('')
      }}
      className="mt-2 flex items-center gap-1 text-sm font-semibold text-brand"
    >
      <Plus className="size-4" />
      تصنيف جديد
    </button>
  ) : (
    <div className="mt-2 flex gap-2">
      <input
        className={`${inputCls} min-w-0`}
        value={newCat}
        maxLength={40}
        onChange={(e) => setNewCat(e.target.value)}
        placeholder="اسم التصنيف الجديد"
      />
      <button
        type="button"
        disabled={catBusy}
        onClick={() => void addCategory()}
        className="shrink-0 rounded-xl bg-navy px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {catBusy ? '…' : 'إضافة'}
      </button>
      <button
        type="button"
        onClick={() => {
          setAddingCat(false)
          setNewCat('')
          setCatError('')
        }}
        className="shrink-0 rounded-xl bg-soft px-4 text-sm font-semibold text-navy"
      >
        إلغاء
      </button>
    </div>
  )}
  {catError && <p className="mt-1 text-xs text-red-700">{catError}</p>}
</div>

          <div>
            <p className="mb-2 text-sm font-semibold text-navy">أسعار الاشتراك (دج) *</p>
            <div className="grid grid-cols-2 gap-3">
              {DURATIONS.map((m) => (
                <div key={m}>
                  <label className="mb-1 block text-xs text-navy/70">
                    {DURATION_LABELS[m]} (دج)
                  </label>
                  <input
                    className={inputCls}
                    dir="ltr"
                    inputMode="numeric"
                    placeholder="—"
                    value={prices[m] ?? ''}
                    onChange={(e) =>
                      setPrices((prev) => ({ ...prev, [m]: e.target.value.replace(/\D/g, '') }))
                    }
                  />
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-navy/50">
              اترك الخانة فارغة إذا لم تُعرض هذه المدة. سعر واحد على الأقل مطلوب للنشر.
            </p>
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-navy">
              وصف الحقيبة والمزايا التجارية
            </label>
            <textarea
              className={inputCls}
              rows={5}
              maxLength={MAX_DESCRIPTION}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ماذا تضم هذه الحقيبة؟ ولمن تناسب؟"
            />
            <p className="mt-1 text-end text-xs text-navy/50">
              <bdi>{description.length}</bdi> / <bdi>{MAX_DESCRIPTION}</bdi> حرف
            </p>
          </div>
        </div>
      </section>

      {/* Section 2 */}
      <section className="mb-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-start gap-3">
          {badge(2)}
          <div className="flex-1">
            <h2 className="font-bold text-navy">المحلات التابعة للحقيبة</h2>
            <p className="text-xs text-navy/60">إضافة المحلات يدويًا، أو عبر ملف Excel قريبًا.</p>
          </div>
          <FileSpreadsheet className="size-6 text-navy/40" />
        </div>

        {id ? (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-soft p-4">
            <span className="text-sm text-navy">
              <bdi className="font-bold">{fmtNumber(contactCount)}</bdi> محل في هذه الحقيبة
            </span>
            <Link
              to={`/admin/portfolios/${id}/contacts`}
              className="rounded-xl bg-navy px-4 py-2 text-sm font-semibold text-white"
            >
              إدارة المحلات
            </Link>
          </div>
        ) : (
          <p className="rounded-xl bg-soft p-4 text-sm text-navy/70">
            احفظ الحقيبة كمسودة أولًا، وستنتقل مباشرة إلى صفحة إضافة المحلات.
          </p>
        )}

        <div className="mt-4 rounded-xl border-2 border-dashed border-navy/20 p-6 text-center text-sm text-navy/50">
          <Upload className="mx-auto mb-2 size-6" />
          رفع ملف Excel — قريبًا
        </div>
      </section>

      {error && <div className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {/* Sticky action bar */}
      <div className="sticky bottom-0 -mx-4 border-t border-navy/10 bg-white p-4">
        <p className="mb-3 text-xs text-navy/60">
          {canPublish
            ? 'عند النشر ستصبح الحقيبة مرئية للتجار المسجلين.'
            : 'لنشر الحقيبة أضف محلًا واحدًا على الأقل: احفظها كمسودة ثم أضف المحلات.'}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => void save(false)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-navy/20 bg-white px-4 py-3 text-sm font-semibold text-navy disabled:opacity-50"
          >
            <Save className="size-4" />
            {isActive ? 'حفظ وإلغاء النشر' : 'حفظ كمسودة'}
          </button>
          <button
            type="button"
            disabled={saving || !canPublish}
            onClick={() => void save(true)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white disabled:opacity-40"
          >
            <Rocket className="size-4" />
            {saving ? 'جارٍ الحفظ…' : isActive ? 'حفظ التعديلات' : 'حفظ ونشر في السوق'}
          </button>
        </div>
      </div>
    </div>
  )
}