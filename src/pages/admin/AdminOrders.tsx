import { Check, ExternalLink, Phone, Receipt, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  approveOrder,
  getReceiptUrl,
  listOrdersForAdmin,
  rejectOrder,
} from '../../lib/adminOrders'
import { fmtDate, fmtNumber, timeAgoAr } from '../../lib/format'
import { orderErrorAr } from '../../lib/orders'
import { inputCls } from '../../ui/styles'
import { DURATION_LABELS } from '../../types/portfolio'
import type { AdminOrder, OrderStatus } from '../../types/order'

type Filter = OrderStatus | 'all'

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'pending', label: 'قيد المراجعة' },
  { value: 'approved', label: 'مقبولة' },
  { value: 'rejected', label: 'مرفوضة' },
  { value: 'all', label: 'الكل' },
]

const REJECT_REASONS = [
  'الإيصال غير واضح',
  'المبلغ غير مطابق',
  'رقم العملية غير صحيح',
  'لم يصل المبلغ',
]

function StatusBadge(props: { status: OrderStatus }) {
  if (props.status === 'approved') {
    return (
      <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
        مقبول
      </span>
    )
  }
  if (props.status === 'rejected') {
    return (
      <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
        مرفوض
      </span>
    )
  }
  return (
    <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
      قيد المراجعة
    </span>
  )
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

export default function AdminOrders() {
  const [filter, setFilter] = useState<Filter>('pending')
  const [items, setItems] = useState<AdminOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [notice, setNotice] = useState<{ ref: string; kind: 'approved' | 'rejected' } | null>(
    null,
  )
  const [receipts, setReceipts] = useState<Record<string, string>>({})
  const [receiptBusy, setReceiptBusy] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [rejectId, setRejectId] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [cardError, setCardError] = useState<{ id: string; text: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    listOrdersForAdmin(filter)
      .then((rows) => {
        if (!cancelled) setItems(rows)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل الطلبات. حاول مرة أخرى.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [filter, reloadKey])

  function changeFilter(f: Filter) {
    setFilter(f)
    setNotice(null)
    setConfirmId(null)
    setRejectId(null)
    setCardError(null)
  }

  function openApprove(id: string) {
    setConfirmId(id)
    setRejectId(null)
    setCardError(null)
  }

  function openReject(id: string) {
    setRejectId(id)
    setConfirmId(null)
    setReason('')
    setCardError(null)
  }

  function closePanels() {
    setConfirmId(null)
    setRejectId(null)
    setCardError(null)
  }

  async function toggleReceipt(o: AdminOrder) {
    if (!o.receipt_path) return
    if (receipts[o.id]) {
      setReceipts((prev) => {
        const next = { ...prev }
        delete next[o.id]
        return next
      })
      return
    }
    setReceiptBusy(o.id)
    setError('')
    try {
      const url = await getReceiptUrl(o.receipt_path)
      setReceipts((prev) => ({ ...prev, [o.id]: url }))
    } catch {
      setError('تعذّر فتح صورة الإيصال.')
    } finally {
      setReceiptBusy(null)
    }
  }

  async function approve(o: AdminOrder) {
    setBusyId(o.id)
    setCardError(null)
    setNotice(null)
    try {
      await approveOrder(o.id)
      setConfirmId(null)
      setNotice({ ref: o.reference, kind: 'approved' })
      setReloadKey((k) => k + 1)
    } catch (e) {
      setCardError({ id: o.id, text: orderErrorAr(e) })
    } finally {
      setBusyId(null)
    }
  }

  async function reject(o: AdminOrder) {
    const text = reason.trim()
    if (text.length < 3) {
      setCardError({ id: o.id, text: 'أدخل سبب الرفض (3 أحرف على الأقل).' })
      return
    }
    setBusyId(o.id)
    setCardError(null)
    setNotice(null)
    try {
      await rejectOrder(o.id, text)
      setRejectId(null)
      setReason('')
      setNotice({ ref: o.reference, kind: 'rejected' })
      setReloadKey((k) => k + 1)
    } catch (e) {
      setCardError({ id: o.id, text: orderErrorAr(e) })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <div>
        <h1 className="text-3xl font-bold leading-snug text-navy">طلبات الاشتراك</h1>
        <p className="mt-2 text-sm text-navy/70">
          راجع الإيصالات وتحقق من الدفع قبل تفعيل الاشتراك.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => changeFilter(f.value)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${
              filter === f.value ? 'bg-navy text-white' : 'bg-white text-navy shadow-sm'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="rounded-xl bg-brand/10 p-3 text-sm font-semibold text-brand">
          {notice.kind === 'approved' ? (
            <>
              تم قبول الطلب <bdi dir="ltr">{notice.ref}</bdi> وتفعيل الاشتراك.
            </>
          ) : (
            <>
              تم رفض الطلب <bdi dir="ltr">{notice.ref}</bdi>.
            </>
          )}
        </div>
      )}
      {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {loading && <p className="text-navy/60">جارٍ التحميل…</p>}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-2xl bg-white p-8 text-center text-navy/60 shadow-sm">
          لا توجد طلبات في هذه القائمة.
        </div>
      )}

      {!loading &&
        items.map((o) => {
          const canReview =
            o.status === 'pending' && (o.payment_method === 'cash' || !!o.receipt_path)
          const busy = busyId === o.id
          return (
            <article key={o.id} className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-navy">
                  <bdi dir="ltr">{o.reference}</bdi>
                </h2>
                <StatusBadge status={o.status} />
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
                {o.reviewed_at && <Row label="تاريخ المراجعة" value={fmtDate(o.reviewed_at)} />}
              </div>

              <div className="space-y-1.5 rounded-xl bg-surface p-3">
                <Row label="التاجر" value={o.profiles?.full_name ?? '—'} />
                <Row label="الولاية" value={o.profiles?.wilaya ?? '—'} />
                {o.profiles?.phone ? (
                  <a
                    href={`tel:${o.profiles.phone}`}
                    className="flex items-center gap-2 text-sm font-semibold text-brand"
                  >
                    <Phone className="size-4" />
                    <bdi dir="ltr">{o.profiles.phone}</bdi>
                  </a>
                ) : (
                  <Row label="الهاتف" value="—" />
                )}
              </div>

              {o.status === 'rejected' && o.rejection_reason && (
                <p className="text-sm text-red-700">سبب الرفض: {o.rejection_reason}</p>
              )}

              {o.status === 'pending' && o.payment_method === 'ccp' && !o.receipt_path && (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-700">
                  لم يرسل التاجر الإيصال بعد.
                </p>
              )}

              {o.payment_method === 'cash' && (
                <p className="rounded-xl bg-soft p-3 text-sm text-navy">
                  دفع نقدي: لا يوجد إيصال. تحقق من استلام المبلغ قبل القبول.
                </p>
              )}

              {o.receipt_path && (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={receiptBusy === o.id}
                    onClick={() => void toggleReceipt(o)}
                    className="flex items-center gap-2 rounded-xl bg-soft px-4 py-2.5 text-sm font-semibold text-navy disabled:opacity-60"
                  >
                    <Receipt className="size-4" />
                    {receiptBusy === o.id
                      ? 'جارٍ الفتح…'
                      : receipts[o.id]
                        ? 'إخفاء الإيصال'
                        : 'عرض الإيصال'}
                  </button>
                  {receipts[o.id] && (
                    <div className="space-y-2">
                      <img
                        src={receipts[o.id]}
                        alt={`إيصال الطلب ${o.reference}`}
                        className="max-h-[70vh] w-full rounded-xl bg-surface object-contain"
                      />
                      <a
                        href={receipts[o.id]}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center gap-1 text-sm font-semibold text-brand"
                      >
                        <ExternalLink className="size-4" />
                        فتح في نافذة جديدة
                      </a>
                    </div>
                  )}
                </div>
              )}

              {canReview && (
                <div className="space-y-3 border-t border-navy/10 pt-4">
                  {confirmId !== o.id && rejectId !== o.id && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => openApprove(o.id)}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand py-3 text-sm font-semibold text-white"
                      >
                        <Check className="size-4" />
                        قبول
                      </button>
                      <button
                        type="button"
                        onClick={() => openReject(o.id)}
                        className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 py-3 text-sm font-semibold text-red-700"
                      >
                        <X className="size-4" />
                        رفض
                      </button>
                    </div>
                  )}

                  {confirmId === o.id && (
                    <div className="space-y-3 rounded-xl bg-brand/5 p-3">
                      <p className="text-sm font-semibold text-navy">
                        {o.payment_method === 'cash' ? (
                          <>
                            هل استلمت مبلغ <bdi>{fmtNumber(o.amount_da)}</bdi> دج نقداً من هذا
                            التاجر؟
                          </>
                        ) : (
                          <>
                            تحقق أن المبلغ <bdi>{fmtNumber(o.amount_da)}</bdi> دج ورقم العملية
                            يطابقان ما في الإيصال.
                          </>
                        )}
                      </p>
                      <p className="text-xs text-navy/60">
                        القبول نهائي: يُفعَّل الاشتراك فوراً ولا يمكن التراجع عنه من هذه الشاشة.
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void approve(o)}
                          className="flex-1 rounded-xl bg-brand py-3 text-sm font-semibold text-white disabled:opacity-60"
                        >
                          {busy ? 'جارٍ القبول…' : 'تأكيد القبول'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={closePanels}
                          className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-navy shadow-sm disabled:opacity-60"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  )}

                  {rejectId === o.id && (
                    <div className="space-y-3 rounded-xl bg-red-50/60 p-3">
                      <p className="text-sm font-semibold text-navy">
                        سبب الرفض (يراه التاجر في صفحة طلبه)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {REJECT_REASONS.map((r) => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setReason(r)}
                            className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-navy shadow-sm"
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                      <textarea
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        rows={3}
                        maxLength={500}
                        placeholder="اكتب السبب…"
                        className={inputCls}
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void reject(o)}
                          className="flex-1 rounded-xl bg-red-600 py-3 text-sm font-semibold text-white disabled:opacity-60"
                        >
                          {busy ? 'جارٍ الرفض…' : 'تأكيد الرفض'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={closePanels}
                          className="rounded-xl bg-white px-4 py-3 text-sm font-semibold text-navy shadow-sm disabled:opacity-60"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {cardError?.id === o.id && (
                <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
                  {cardError.text}
                </div>
              )}
            </article>
          )
        })}
    </div>
  )
}