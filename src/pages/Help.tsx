import { Check, ChevronDown, Copy, MessageCircle, Phone } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { getPaymentSettings } from '../lib/orders'
import { btnSecondary } from '../ui/styles'
import type { PaymentSettings } from '../types/order'

// Fill in when your client gives you a number, format 0XXXXXXXXX.
// While it is empty, the contact section is hidden.
const SUPPORT_PHONE = '0555149230'

const FAQ: { q: string; a: string }[] = [
  {
    q: 'كيف أشتري حقيبة؟',
    a: 'اختر حقيبة من السوق، ثم اختر المدة وطريقة الدفع وأنشئ الطلب. بعد ذلك أكمل الدفع من صفحة «طلباتي».',
  },
  {
    q: 'كيف أدفع عبر CCP / بريدي موب؟',
    a: 'حوّل المبلغ المطلوب إلى الحساب الموضّح في هذه الصفحة، ثم افتح طلبك من «طلباتي» وأدخل رقم العملية وأرسل صورة الإيصال.',
  },
  {
    q: 'كيف أدفع نقداً؟',
    a: 'اختر الدفع نقداً عند إنشاء الطلب، ثم سلّم المبلغ للإدارة مع ذكر رقم الطلب.',
  },
  {
    q: 'متى يُفعَّل اشتراكي؟',
    a: 'تتم مراجعة الدفع خلال ساعات. بعد قبول الطلب تظهر الحقيبة في «حقائبي».',
  },
  {
    q: 'هل يمكنني إلغاء طلب؟',
    a: 'نعم، ما دام الطلب قيد المراجعة ولم ترسل الإيصال بعد. بعد إرسال الإيصال لا يمكن الإلغاء.',
  },
  {
    q: 'ماذا لو رُفض طلبي؟',
    a: 'يظهر سبب الرفض في صفحة «طلباتي»، ويمكنك إعادة الطلب بعد تصحيح المشكلة.',
  },
]

function CopyRow(props: { label: string; value: string; copyValue?: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle')

  async function copy() {
    try {
      await navigator.clipboard.writeText(props.copyValue ?? props.value)
      setState('ok')
    } catch {
      setState('fail')
    }
    setTimeout(() => setState('idle'), 2000)
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-soft px-4 py-3">
      <div className="min-w-0">
        <p className="text-xs text-navy/60">{props.label}</p>
        <bdi dir="ltr" className="block break-all font-bold text-navy">
          {props.value}
        </bdi>
      </div>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label={`نسخ ${props.label}`}
        className="flex shrink-0 items-center gap-1 rounded-lg bg-white px-3 py-2 text-xs font-semibold text-navy"
      >
        {state === 'ok' ? <Check className="size-4 text-brand" /> : <Copy className="size-4" />}
        {state === 'ok' ? 'تم النسخ' : state === 'fail' ? 'تعذّر النسخ' : 'نسخ'}
      </button>
    </div>
  )
}

export default function Help() {
  const [settings, setSettings] = useState<PaymentSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      setSettings(await getPaymentSettings())
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const hasCcp = !!settings && !!(settings.ccp_account || settings.rip || settings.ccp_holder)
  const phone = SUPPORT_PHONE.trim()
  const waLink = `https://wa.me/213${phone.replace(/^0/, '')}`

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <h1 className="text-3xl font-bold leading-snug text-navy">المساعدة والدفع</h1>

      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-navy">الدفع عبر CCP / بريدي موب</h2>

        {loading && <p className="text-sm text-navy/60">جارٍ التحميل…</p>}

        {error && (
          <div className="space-y-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            <p>تعذّر تحميل بيانات الدفع.</p>
            <button type="button" onClick={() => void load()} className={btnSecondary}>
              إعادة المحاولة
            </button>
          </div>
        )}

        {!loading && !error && !hasCcp && (
          <p className="text-sm text-navy/60">بيانات الدفع غير متوفرة حالياً. تواصل مع الإدارة.</p>
        )}

        {!loading && !error && hasCcp && settings && (
          <div className="space-y-2">
            {settings.ccp_holder && <CopyRow label="صاحب الحساب" value={settings.ccp_holder} />}
            {settings.ccp_account && (
              <CopyRow
                label="رقم الحساب CCP"
                value={`${settings.ccp_account}${settings.ccp_key ? ` (${settings.ccp_key})` : ''}`}
                copyValue={settings.ccp_account}
              />
            )}
            {settings.rip && <CopyRow label="RIP" value={settings.rip} />}
            {settings.ccp_note && <p className="text-sm text-navy/70">{settings.ccp_note}</p>}
            <p className="text-xs text-navy/60">
              بعد التحويل، أرسل رقم العملية وصورة الإيصال من صفحة «طلباتي».
            </p>
          </div>
        )}
      </section>

      <section className="space-y-2 rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-navy">الدفع نقداً</h2>
        <p className="text-sm text-navy/80">
          {settings?.cash_note ??
            'سلّم المبلغ نقداً للإدارة مع ذكر رقم الطلب. يُفعَّل الاشتراك بعد التحقق من الدفع.'}
        </p>
      </section>

      <section className="space-y-2 rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold text-navy">أسئلة شائعة</h2>
        <div className="divide-y divide-navy/10">
          {FAQ.map((item) => (
            <details key={item.q} className="group py-3">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold text-navy">
                {item.q}
                <ChevronDown className="size-5 shrink-0 text-navy/60 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-navy/80">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {phone && (
        <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-lg font-bold text-navy">تواصل معنا</h2>
          <div className="flex flex-wrap gap-2">
            <a
              href={`tel:${phone}`}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white"
            >
              <Phone className="size-4" />
              اتصال
            </a>
            <a
              href={waLink}
              target="_blank"
              rel="noreferrer"
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white"
            >
              <MessageCircle className="size-4" />
              واتساب
            </a>
          </div>
        </section>
      )}
    </div>
  )
}