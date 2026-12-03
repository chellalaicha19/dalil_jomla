import { useEffect, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { useWilayas } from '../hooks/useWilayas'
import { normalizePhone } from '../lib/contacts'
import { updateMyProfile } from '../lib/profile'
import { btnPrimary, inputCls } from '../ui/styles'

const FLASH_KEY = 'profile-saved'

export default function Profile() {
  const { profile, session } = useAuth()
  const wilayas = useWilayas()

  const [fullName, setFullName] = useState(profile?.full_name ?? '')
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [wilaya, setWilaya] = useState(profile?.wilaya ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [justSaved] = useState(() => {
    try {
      return sessionStorage.getItem(FLASH_KEY) === '1'
    } catch {
      return false
    }
  })

  useEffect(() => {
    try {
      sessionStorage.removeItem(FLASH_KEY)
    } catch {
      /* storage unavailable */
    }
  }, [])

  async function save() {
    setError('')
    const name = fullName.trim()
    const normalized = normalizePhone(phone)
    if (name.length < 3) {
      setError('أدخل اسمك الكامل (3 أحرف على الأقل).')
      return
    }
    if (!normalized) {
      setError('رقم الهاتف غير صالح. مثال: 0550 44 12 33')
      return
    }
    if (!wilaya) {
      setError('اختر الولاية.')
      return
    }
    setBusy(true)
    try {
      await updateMyProfile({ full_name: name, phone: normalized, wilaya })
      try {
        sessionStorage.setItem(FLASH_KEY, '1')
      } catch {
        /* storage unavailable */
      }
      // Reload so the header and the watermark pick up the new values.
      window.location.reload()
    } catch (e) {
      setError(
        e instanceof Error && e.message === 'PHONE_USED'
          ? 'رقم الهاتف مستعمل في حساب آخر.'
          : 'تعذّر حفظ التعديلات. حاول مرة أخرى.',
      )
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-16">
      <h1 className="text-3xl font-bold leading-snug text-navy">ملفي الشخصي</h1>

      {justSaved && (
        <div className="rounded-xl bg-brand/10 p-3 text-sm font-semibold text-brand">
          تم حفظ التعديلات.
        </div>
      )}

      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-navy">البريد الإلكتروني</label>
          <input
            value={session?.user.email ?? ''}
            disabled
            dir="ltr"
            className={`${inputCls} opacity-70`}
          />
          <p className="text-xs text-navy/60">لا يمكن تغيير البريد الإلكتروني من هنا.</p>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-navy">الاسم الكامل</label>
          <input
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            maxLength={80}
            className={inputCls}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-navy">رقم الهاتف</label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            dir="ltr"
            placeholder="0550 44 12 33"
            className={inputCls}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-navy">الولاية</label>
          <select
            value={wilaya}
            onChange={(e) => setWilaya(e.target.value)}
            className={inputCls}
          >
            <option value="">اختر الولاية</option>
            {wilayas.map((w) => (
              <option key={w.code} value={w.name_ar}>
                {w.code} - {w.name_ar}
              </option>
            ))}
          </select>
        </div>

        {error && <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <button type="button" disabled={busy} onClick={() => void save()} className={btnPrimary}>
          {busy ? 'جارٍ الحفظ…' : 'حفظ التعديلات'}
        </button>
      </section>
    </div>
  )
}