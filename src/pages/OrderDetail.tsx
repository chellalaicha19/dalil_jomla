import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import BackLink from '../components/BackLink'
import { fmtNumber } from '../lib/format'
import { getOrder, getPaymentSettings, orderErrorAr, sendReceipt } from '../lib/orders'
import { btnPrimary, inputCls } from '../ui/styles'
import { DURATION_LABELS } from '../types/portfolio'
import type { OrderWithPortfolio, PaymentSettings } from '../types/order'

const MAX_INPUT_BYTES = 15 * 1024 * 1024

function Row(props: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      <span className="text-navy/60">{props.label}</span>
      <bdi dir="ltr" className="font-bold text-navy">
        {props.value}
      </bdi>
    </div>
  )
}

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>()
  const [order, setOrder] = useState<OrderWithPortfolio | null>(null)
  const [settings, setSettings] = useState<PaymentSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [txn, setTxn] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    if (!id) {
      setError('الطلب غير موجود.')
      setLoading(false)
      return
    }
    try {
      setError('')
      const [o, s] = await Promise.all([getOrder(id), getPaymentSettings().catch(() => null)])
      setOrder(o)
      setSettings(s)
    } catch {
      setError('تعذّر تحميل الطلب.')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  async function send() {
    if (!order) return
    setFormError('')
    if (txn.trim().length < 4) {
      setFormError('أدخل رقم العملية كما يظهر في الإيصال.')
      return
    }
    if (!file) {
      setFormError('اختر صورة الإيصال.')
      return
    }
    if (file.type !== 'image/jpeg' && file.type !== 'image/png') {
      setFormError('صيغة الصورة غير مدعومة. استعمل JPG أو PNG.')
      return
    }
    if (file.size > MAX_INPUT_BYTES) {
      setFormError('الصورة كبيرة جداً. اختر صورة أصغر.')
      return
    }
    setBusy(true)
    try {
      await sendReceipt(order.id, txn, file)
      await load()
    } catch (e) {
      setFormError(orderErrorAr(e))
    } finally {
      setBusy(false)
    }
  }

  const needsReceipt =
    order?.status === 'pending' && order.payment_method === 'ccp' && !order.receipt_path
  const waitingCcp =
    order?.status === 'pending' && order.payment_method === 'ccp' && !!order.receipt_path
  const waitingCash = order?.status === 'pending' && order.payment_method === 'cash'

  const hasCcpDetails =
    !!settings && (settings.ccp_account || settings.rip || settings.ccp_holder)

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <BackLink to="/" label="العودة إلى الحقائب" />

      {loading && <p className="text-navy/60">جارٍ التحميل…</p>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      {order && (
        <>
          <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
            <h1 className="text-2xl font-bold text-navy">
              الطلب <bdi dir="ltr">{order.reference}</bdi>
            </h1>
            <Row label="الحقيبة" value={order.portfolios?.name ?? '—'} />
            <Row label="المدة" value={DURATION_LABELS[order.months] ?? `${order.months} أشهر`} />
            <Row label="المبلغ" value={`${fmtNumber(order.amount_da)} دج`} />
            <Row label="طريقة الدفع" value={order.payment_method === 'ccp' ? 'CCP / بريدي موب' : 'نقداً'} />
            <div className="pt-1">
              {order.status === 'pending' && (
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                  قيد المراجعة
                </span>
              )}
              {order.status === 'approved' && (
                <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
                  تم قبول الطلب
                </span>
              )}
              {order.status === 'rejected' && (
                <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                  تم رفض الطلب
                </span>
              )}
            </div>
            {order.status === 'rejected' && order.rejection_reason && (
              <p className="text-sm text-red-700">السبب: {order.rejection_reason}</p>
            )}
          </section>

          {needsReceipt && (
            <>
              <section className="space-y-2 rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="text-lg font-bold text-navy">1. حوّل المبلغ</h2>
                {!hasCcpDetails && (
                  <p className="text-sm text-navy/60">
                    بيانات الدفع غير متوفرة حالياً. تواصل مع الإدارة.
                  </p>
                )}
                {settings?.ccp_holder && <Row label="صاحب الحساب" value={settings.ccp_holder} />}
                {settings?.ccp_account && (
                  <Row
                    label="رقم الحساب CCP"
                    value={`${settings.ccp_account}${settings.ccp_key ? ` (${settings.ccp_key})` : ''}`}
                  />
                )}
                {settings?.rip && <Row label="RIP" value={settings.rip} />}
                {settings?.ccp_note && (
                  <p className="text-sm text-navy/70">{settings.ccp_note}</p>
                )}
                <p className="text-xs text-navy/60">
                  المبلغ: <bdi>{fmtNumber(order.amount_da)}</bdi> دج. احتفظ برقم الطلب{' '}
                  <bdi dir="ltr">{order.reference}</bdi>.
                </p>
              </section>

              <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="text-lg font-bold text-navy">2. أرسل الإيصال</h2>
                <input
                  value={txn}
                  onChange={(e) => setTxn(e.target.value)}
                  placeholder="رقم العملية"
                  dir="ltr"
                  className={inputCls}
                />
                <div>
                  <input
                    type="file"
                    accept="image/jpeg,image/png"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className={inputCls}
                  />
                  <p className="mt-1 text-xs text-navy/60">JPG أو PNG</p>
                </div>
                {formError && (
                  <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{formError}</div>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void send()}
                  className={btnPrimary}
                >
                  {busy ? 'جارٍ الإرسال…' : 'إرسال الإيصال'}
                </button>
              </section>
            </>
          )}

          {waitingCcp && (
            <section className="rounded-2xl bg-white p-5 text-sm text-navy shadow-sm">
              تم استلام الإيصال. تتم مراجعة الدفع خلال ساعات، وسيُفعَّل اشتراكك بعد القبول.
            </section>
          )}

          {waitingCash && (
            <section className="space-y-2 rounded-2xl bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-navy">الدفع نقداً</h2>
              <p className="text-sm text-navy/80">
                {settings?.cash_note ??
                  'سلّم المبلغ نقداً للإدارة مع ذكر رقم الطلب. يُفعَّل الاشتراك بعد التحقق من الدفع.'}
              </p>
              <p className="text-xs text-navy/60">
                رقم الطلب: <bdi dir="ltr">{order.reference}</bdi>
              </p>
            </section>
          )}
        </>
      )}
    </div>
  )
}