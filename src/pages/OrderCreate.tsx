import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import BackLink from '../components/BackLink'
import { fmtNumber } from '../lib/format'
import { createOrder, orderErrorAr } from '../lib/orders'
import { getPortfolio } from '../lib/portfolios'
import { btnPrimary } from '../ui/styles'
import { DURATION_LABELS } from '../types/portfolio'
import type { PortfolioWithPrices } from '../types/portfolio'
import type { PaymentMethod } from '../types/order'

export default function OrderCreate() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [portfolio, setPortfolio] = useState<PortfolioWithPrices | null>(null)
  const [months, setMonths] = useState<number | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('ccp')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!id) {
      setError('الحقيبة غير متاحة.')
      setLoading(false)
      return
    }
    try {
      setError('')
      const p = await getPortfolio(id)
      setPortfolio(p)
      const first = [...p.portfolio_prices].sort((a, b) => a.months - b.months)[0]
      setMonths(first ? first.months : null)
    } catch {
      setError('الحقيبة غير متاحة أو تعذّر تحميلها.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const prices = portfolio
    ? [...portfolio.portfolio_prices].sort((a, b) => a.months - b.months)
    : []
  const selected = prices.find((p) => p.months === months)

  async function submit() {
    if (!portfolio || months === null) return
    setBusy(true)
    setError('')
    try {
      const created = await createOrder(portfolio.id, months, method)
      navigate(`/orders/${created.order_id}`, { replace: true })
    } catch (e) {
      setError(orderErrorAr(e))
      setBusy(false)
    }
  }

  const methodBtn = (value: PaymentMethod, label: string) => (
    <button
      type="button"
      onClick={() => setMethod(value)}
      className={`flex-1 rounded-xl px-4 py-3 text-sm font-semibold ${
        method === value ? 'bg-navy text-white' : 'bg-soft text-navy'
      }`}
    >
      {label}
    </button>
  )

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <BackLink to={id ? `/portfolios/${id}` : '/'} label="العودة إلى الحقيبة" />

      {loading && <p className="text-navy/60">جارٍ التحميل…</p>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {portfolio && (
        <section className="space-y-5 rounded-2xl bg-white p-5 shadow-sm">
          <h1 className="text-2xl font-bold leading-snug text-navy">
            الاشتراك في: {portfolio.name}
          </h1>

          <div>
            <p className="mb-2 text-sm font-semibold text-navy">اختر مدة الاشتراك</p>
            <div className="flex flex-wrap gap-2">
              {prices.map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  onClick={() => setMonths(pr.months)}
                  className={`rounded-xl px-4 py-3 text-sm font-semibold ${
                    months === pr.months ? 'bg-brand text-white' : 'bg-soft text-navy'
                  }`}
                >
                  {DURATION_LABELS[pr.months] ?? `${pr.months} أشهر`}
                  <span className="mx-1">·</span>
                  <bdi>{fmtNumber(pr.price_da)}</bdi> دج
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-navy">طريقة الدفع</p>
            <div className="flex gap-2">
              {methodBtn('ccp', 'تحويل CCP / بريدي موب')}
              {methodBtn('cash', 'نقداً')}
            </div>
          </div>

          {selected && (
            <div className="rounded-xl bg-surface p-4 text-sm text-navy">
              المبلغ المطلوب:{' '}
              <bdi className="text-lg font-bold">{fmtNumber(selected.price_da)}</bdi> دج
              <p className="mt-1 text-xs text-navy/60">
                بعد إرسال الطلب تظهر لك تعليمات الدفع، ثم تتم مراجعة الدفع خلال ساعات.
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={busy || months === null}
            onClick={() => void submit()}
            className={btnPrimary}
          >
            {busy ? 'جارٍ إنشاء الطلب…' : 'إنشاء الطلب'}
          </button>
        </section>
      )}
    </div>
  )
}